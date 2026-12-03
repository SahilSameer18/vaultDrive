import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { createTestDatabase } from "./helpers/postgres.js";
import { listFilesSchema } from "../src/validators/file.validator.js";
import { favouriteSchema, folderListSchema } from "../src/validators/common.validator.js";
import { serializeFiles } from "../src/utils/fileDelivery.js";

process.env.SHARE_ACCESS_TOKEN_SECRET = "isolated-favourites-test-secret";
const parsed = (query) => listFilesSchema.parse({ query }).query;
async function invoke(handler, req) {
  const res = { status() { return this; }, json(value) { this.body = value; return this; } };
  let error; await handler(req, res, (value) => { error = value; });
  return { res, error };
}

test("filters reject malformed, contradictory and unbounded input", () => {
  for (const query of [{ favourite: "yes" }, { type: "ai" }, { type: "pdf,pdf" }, { minSize: "-1" }, { maxSize: "2147483648" }, { minSize: "9", maxSize: "1" }, { dateFrom: "yesterday" }, { dateFrom: "2026-12-05T00:00:00Z", dateTo: "2026-12-04T00:00:00Z" }, { unexpected: "value" }]) assert.equal(listFilesSchema.safeParse({ query }).success, false);
  assert.equal(favouriteSchema.safeParse({ body: { isFavourite: true, userId: "other" } }).success, false);
  assert.equal(favouriteSchema.safeParse({ body: { isFavourite: "true" } }).success, false);
  assert.deepEqual(parsed({ type: "pdf,archive", favourite: "true" }).type, ["pdf", "archive"]);
});

test("borrowed metadata does not reveal its owner's favourite preference", () => {
  const file = { id: "file", userId: "owner", name: "file.pdf", publicId: "vaultDrive/owner/file", url: "https://example.test/file", isFavourite: true };
  assert.equal(serializeFiles(file, "recipient").isFavourite, undefined);
  assert.equal(serializeFiles(file, "owner").isFavourite, true);
});

test("disposable PostgreSQL verifies migration, filter counts, ownership and favourite lifecycle", { timeout: 60_000 }, async () => {
  const fixture = await createTestDatabase();
  const db = fixture.prisma;
  mock.module(new URL("../src/lib/prisma.js", import.meta.url).href, { defaultExport: db });
  mock.module(new URL("../src/utils/cloudinary.upload.js", import.meta.url).href, { namedExports: {
    generateUploadSignature() {}, getCloudinaryResource() {}, deleteFromCloudinary: async () => {}, storageDeliveryUrl: () => "https://example.test/file",
  } });
  try {
    const { setFileFavourite, getFiles, updateFile } = await import("../src/controllers/file.controller.js");
    const { setFolderFavourite, getFolders } = await import("../src/controllers/folder.controller.js");
    const { trashItems, restoreTrashedItem, purgeTrashedItems } = await import("../src/utils/trash.js");
    await db.user.createMany({ data: [{ id: "owner", username: "owner", email: "owner@example.test" }, { id: "other", username: "other", email: "other@example.test" }] });
    await db.folder.createMany({ data: [{ id: "folder", userId: "owner", name: "Work" }, { id: "other-folder", userId: "other", name: "Other" }] });
    const file = (id, extra = {}) => ({ id, userId: "owner", name: `${id}.pdf`, size: 1048576, mimeType: "application/pdf", url: "https://example.test/file", publicId: id, createdAt: new Date("2026-12-04T12:00:00Z"), ...extra });
    await db.file.createMany({ data: [file("a", { isPublic: true }), file("b", { size: 1048577, mimeType: "image/png" }), file("c", { size: 10485761, mimeType: "application/zip", isFavourite: true }), file("end", { createdAt: new Date("2026-12-05T00:00:00Z") }), file("foreign", { userId: "other", isFavourite: true })] });
    assert.equal((await db.file.findUnique({ where: { id: "a" } })).isFavourite, false);
    await db.sharedFile.create({ data: { fileId: "a", userId: "other" } });
    const req = (id, body = { isFavourite: true }) => ({ params: { id }, body, user: { id: "owner" } });
    assert.equal((await invoke(setFileFavourite, req("foreign"))).error.statusCode, 404);
    assert.equal((await invoke(setFolderFavourite, req("other-folder"))).error.statusCode, 404);
    assert.equal((await invoke(setFileFavourite, req("a"))).res.body.data.file.isFavourite, true);
    assert.equal((await invoke(setFolderFavourite, req("folder"))).res.body.data.folder.isFavourite, true);
    const query = parsed({ favourite: "true", type: "pdf,archive", minSize: "1048576", maxSize: "10485760", dateFrom: "2026-12-04T00:00:00Z", dateTo: "2026-12-05T00:00:00Z", sharing: "shared", limit: "1" });
    const listed = await invoke(getFiles, { user: { id: "owner" }, validated: { query } });
    assert.equal(listed.error, undefined);
    assert.equal(listed.res.body.data.pagination.totalCount, 1);
    assert.deepEqual(listed.res.body.data.files.map((row) => row.id), ["a"]);
    assert.equal(listed.res.body.data.files[0].accountShared, true);
    const dates = await invoke(getFiles, { user: { id: "owner" }, validated: { query: parsed({ dateTo: "2026-12-05T00:00:00Z" }) } });
    assert.equal(dates.res.body.data.files.some((row) => row.id === "end"), false);
    const folderList = await invoke(getFolders, { user: { id: "owner" }, validated: folderListSchema.parse({ query: { favourite: "true", search: "work", limit: "1" } }) });
    assert.equal(folderList.res.body.data.pagination.totalCount, 1);
    assert.deepEqual(folderList.res.body.data.folders.map((row) => row.id), ["folder"]);
    await invoke(updateFile, req("a", { name: "Renamed.pdf", folderId: "folder" }));
    assert.equal((await db.file.findUnique({ where: { id: "a" } })).isFavourite, true);
    await trashItems("owner", ["a"], []);
    assert.equal((await invoke(setFileFavourite, req("a"))).error.statusCode, 404);
    const hidden = await invoke(getFiles, { user: { id: "owner" }, validated: { query: parsed({ favourite: "true" }) } });
    assert.equal(hidden.res.body.data.files.some((row) => row.id === "a"), false);
    await restoreTrashedItem("owner", "a", "file");
    assert.equal((await db.file.findUnique({ where: { id: "a" } })).isFavourite, true);
    await trashItems("owner", ["a"], []); await purgeTrashedItems("owner", "a", "file");
    assert.equal(await db.file.findUnique({ where: { id: "a" } }), null);
  } finally { await fixture.close(); }
});
