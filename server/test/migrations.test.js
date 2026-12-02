import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const directory = new URL("../prisma/migrations/", import.meta.url);
const migrations = (await readdir(directory)).filter((name) => /^\d/.test(name)).sort();
const phaseOne = "20261202000100_phase_one_security";

async function apply(db, names) {
  for (const name of names) {
    const sql = await readFile(new URL(`${name}/migration.sql`, directory), "utf8");
    await db.transaction((tx) => tx.exec(sql));
  }
}

test("the full committed migration chain applies to an empty PostgreSQL database", async () => {
  const db = new PGlite();
  try {
    await apply(db, migrations);
    const columns = await db.query(`SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name IN ('deletedAt', 'deliveryType', 'consumedAt')
      ORDER BY table_name, column_name`);
    assert.deepEqual(columns.rows, [
      { table_name: "AssetDeletion", column_name: "deliveryType" },
      { table_name: "File", column_name: "deletedAt" },
      { table_name: "File", column_name: "deliveryType" },
      { table_name: "Folder", column_name: "deletedAt" },
      { table_name: "PendingUpload", column_name: "consumedAt" },
    ]);
    const indexes = await db.query(`SELECT indexname FROM pg_indexes WHERE schemaname='public'
      AND indexname IN ('File_publicId_key', 'File_userId_deletedAt_idx', 'Folder_userId_deletedAt_idx', 'PendingUpload_publicId_key')`);
    assert.equal(indexes.rows.length, 4);
    await db.exec(`INSERT INTO "User" (id,email,username,"updatedAt") VALUES ('owner','owner@example.com','owner',now());
      INSERT INTO "PendingUpload" (id,"publicId","userId","expiresAt") VALUES ('pending','vaultDrive/owner/asset','owner',now());`);
    await assert.rejects(db.exec(`INSERT INTO "PendingUpload" (id,"publicId","userId","expiresAt") VALUES ('duplicate','vaultDrive/owner/asset','owner',now());`), /unique/i);
  } finally { await db.close(); }
});

test("migration preserves db-push trash columns and rejects duplicate assets without deleting user data", async () => {
  const db = new PGlite();
  try {
    await apply(db, migrations.filter((name) => name < phaseOne));
    await db.exec(`ALTER TABLE "File" ADD COLUMN "deletedAt" TIMESTAMP(3);
      ALTER TABLE "Folder" ADD COLUMN "deletedAt" TIMESTAMP(3);
      INSERT INTO "User" (id,email,username,"updatedAt") VALUES ('owner','owner@example.com','owner',now());
      INSERT INTO "File" (id,name,size,"mimeType",url,"publicId","userId","updatedAt") VALUES
      ('one','one',1,'text/plain','https://example.com','same-asset','owner',now()),
      ('two','two',1,'text/plain','https://example.com','same-asset','owner',now());`);
    await assert.rejects(apply(db, [phaseOne]), /Duplicate File.publicId/);
    assert.equal((await db.query('SELECT COUNT(*)::int AS count FROM "File"')).rows[0].count, 2);
    // Resolve only the synthetic duplicate identity, then retry the migration.
    await db.exec(`UPDATE "File" SET "publicId"='different-asset' WHERE id='two'`);
    await apply(db, [phaseOne]);
    assert.equal((await db.query('SELECT COUNT(*)::int AS count FROM "File"')).rows[0].count, 2);
  } finally { await db.close(); }
});

test("storage migration preserves legacy deletion groups and reserves outstanding upload bytes", async () => {
  const db = new PGlite();
  const phaseTwo = "20261202000200_storage_and_sessions";
  try {
    await apply(db, migrations.filter((name) => name < phaseTwo));
    await db.exec(`INSERT INTO "User" (id,email,username,"updatedAt") VALUES ('owner','owner@example.com','owner',now());
      INSERT INTO "Folder" (id,name,"userId","deletedAt","updatedAt") VALUES ('folder','Folder','owner','2026-12-01 10:00:00',now());
      INSERT INTO "File" (id,name,size,"mimeType",url,"publicId","userId","folderId","deletedAt","updatedAt")
      VALUES ('file','file',1,'text/plain','https://example.com','asset','owner','folder','2026-12-01 10:00:00',now());
      INSERT INTO "PendingUpload" (id,"publicId","userId","expiresAt") VALUES ('pending','pending-asset','owner',now());`);
    await apply(db, [phaseTwo]);
    const batch = await db.query('SELECT "deletionBatchId" FROM "Folder" WHERE id=\'folder\'');
    const file = await db.query('SELECT "deletionBatchId" FROM "File" WHERE id=\'file\'');
    assert.equal(batch.rows[0].deletionBatchId, file.rows[0].deletionBatchId);
    assert.match(batch.rows[0].deletionBatchId, /^legacy:/);
    assert.equal((await db.query('SELECT size FROM "PendingUpload"')).rows[0].size, 100 * 1024 ** 2);
    assert.equal((await db.query('SELECT "avatarSize" FROM "User"')).rows[0].avatarSize, 0);
  } finally { await db.close(); }
});
