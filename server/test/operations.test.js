import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
const db = { file: {}, pendingUpload: {}, assetDeletion: {}, $disconnect: async () => {} };
const provider = { api: {}, uploader: {} };
let deleted;
let imported = 0;
mock.module(new URL("../src/lib/prisma.js", import.meta.url).href, { defaultExport: db });
mock.module(new URL("../src/config/cloudinary.js", import.meta.url).href, { defaultExport: provider });
mock.module(new URL("../src/utils/cloudinary.upload.js", import.meta.url).href, { namedExports: {
  deleteFromCloudinary: async () => { deleted++; },
} });
beforeEach(() => {
  deleted = 0;
  db.$transaction = async (callback) => callback(db);
  db.$queryRaw = async () => [];
  db.assetDeletion.findMany = async () => [];
});
async function run(name, apply = false) {
  const args = process.argv;
  const exitCode = process.exitCode;
  process.argv = [process.execPath, name, ...(apply ? ["--apply"] : [])];
  try {
    await import(`../scripts/${name}.js?test=${++imported}`);
    assert.equal(process.exitCode, exitCode);
  } finally { process.argv = args; process.exitCode = exitCode; }
}

test("storage protection is a dry-run unless --apply is explicitly supplied", async () => {
  db.file.findMany = async () => [{ id: "legacy", publicId: "asset", resourceType: "raw" }];
  db.file.update = async () => assert.fail("Dry-run changed the database");
  provider.api.resource = async () => assert.fail("Dry-run contacted storage");
  provider.uploader.rename = async () => assert.fail("Dry-run moved an asset");
  await run("protect-storage");
});

test("protection resumes a successful provider conversion without renaming again", async () => {
  db.file.findMany = async () => [{ id: "legacy", publicId: "asset", resourceType: "raw" }];
  provider.api.resource = async () => ({ public_id: "asset", type: "authenticated", secure_url: "https://res.cloudinary.com/protected" });
  provider.uploader.rename = async () => assert.fail("Already protected asset was renamed");
  let updated;
  db.file.update = async (query) => { updated = query.data; };
  await run("protect-storage", true);
  assert.equal(updated.deliveryType, "authenticated");
});

test("protection requests the correct source/destination delivery types and CDN invalidation", async () => {
  db.file.findMany = async () => [{ id: "legacy", publicId: "asset", resourceType: "raw" }];
  provider.api.resource = async () => { throw { error: { http_code: 404, message: "Resource not found" } }; };
  provider.uploader.rename = async (from, to, options) => {
    assert.equal(from, to);
    assert.equal(options.type, "upload");
    assert.equal(options.to_type, "authenticated");
    assert.equal(options.overwrite, false);
    assert.equal(options.invalidate, true);
    return { public_id: "asset", type: "authenticated", secure_url: "https://res.cloudinary.com/protected" };
  };
  db.file.update = async () => {};
  await run("protect-storage", true);
});

test("upload reconciliation never deletes assets during dry-run or when a file references them", async () => {
  const upload = { id: "pending", publicId: "asset", consumedAt: null, expiresAt: new Date(0) };
  db.pendingUpload.findMany = async () => [upload];
  db.pendingUpload.findUnique = async () => upload;
  db.pendingUpload.delete = async () => assert.fail("Referenced asset was removed");
  await run("reconcile-uploads");
  assert.equal(deleted, 0);
  db.file.findUnique = async () => ({ id: "registered" });
  await run("reconcile-uploads", true);
  assert.equal(deleted, 0);
});
