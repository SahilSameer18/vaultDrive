import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import express from "express";
import { memoryDatabase } from "./helpers/memoryDatabase.js";
import { generateAccessToken } from "../src/utils/jwt.js";
import jwt from "jsonwebtoken";
import { sessionTokens, matchesRefreshToken } from "../src/utils/sessions.js";
import { storageUsage, STORAGE_QUOTA, FILE_SIZE_LIMIT } from "../src/utils/storage.js";
import validate from "../src/middlewares/validate.middleware.js";
import { listFilesSchema, batchTrashSchema } from "../src/validators/file.validator.js";
import { updateAvatarSchema } from "../src/validators/auth.validator.js";
import errorMiddleware from "../src/middlewares/error.middleware.js";

process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
process.env.SHARE_ACCESS_TOKEN_SECRET = "test-content-secret";
const db = memoryDatabase();
mock.module(new URL("../src/lib/prisma.js", import.meta.url).href, { defaultExport: db });
let asset, failedAssets, calls, deletionHook;
mock.module(new URL("../src/utils/cloudinary.upload.js", import.meta.url).href, { namedExports: {
  generateUploadSignature: (userId, id, filename, type, purpose) => ({ folder: `${purpose === "avatar" ? "vaultAvatars" : "vaultDrive"}/${userId}`, publicId: id }),
  getCloudinaryResource: async () => asset,
  storageDeliveryUrl: () => "https://res.cloudinary.com/protected",
  deleteFromCloudinary: async (publicId) => { calls.push(publicId); if (deletionHook) await deletionHook(); if (failedAssets.has(publicId)) throw new Error("provider unavailable"); },
} });
const { getSignUpload, confirmUpload, updateFile, getStorageStats } = await import("../src/controllers/file.controller.js");
const { changePassword, refresh, updateAvatar } = await import("../src/controllers/auth.controller.js");
const { authenticate } = await import("../src/middlewares/auth.middleware.js");
const { trashItems, restoreTrashedItem, purgeTrashedItems, drainAvatarDeletions } = await import("../src/utils/trash.js");
const { createFolder, updateFolder } = await import("../src/controllers/folder.controller.js");
const { default: fileRouter } = await import("../src/routes/file.routes.js");
const { streamOwnedOrSharedFile } = await import("../src/controllers/content.controller.js");

const file = (id, extra = {}) => ({ id, userId: "owner", name: `${id}.png`, publicId: `vaultDrive/owner/${id}`, size: 200, deletedAt: null, purgeRequestedAt: null, deletionBatchId: null, folderId: null, resourceType: "image", deliveryType: "authenticated", ...extra });
const folder = (id, extra = {}) => ({ id, userId: "owner", name: id, parentId: null, deletedAt: null, purgeRequestedAt: null, deletionBatchId: null, ...extra });
const request = (body = {}, params = {}) => ({ user: { id: "owner" }, body, params, sessionId: "current" });
async function invoke(handler, req) {
  const res = { code: 200, cookies: {}, status(code) { this.code = code; return this; }, cookie(key, value) { this.cookies[key] = value; return this; }, json(body) { this.body = body; return this; } };
  let error; await handler(req, res, (value) => { error = value; }); return { res, error };
}
beforeEach(() => {
  for (const name of Object.keys(db.rows)) db.rows[name] = [];
  db.rows.user.push({ id: "owner", avatarSize: 0, avatarPublicId: null, passwordHash: bcrypt.hashSync("old-password", 4) });
  const session = sessionTokens("owner", "current");
  db.rows.refreshToken.push({ id: "current", userId: "owner", tokenHash: session.tokenHash, expiresAt: session.expiresAt });
  db.currentTokens = session;
  calls = []; failedAssets = new Set(); deletionHook = null;
  asset = { bytes: 200, format: "png", type: "authenticated", resource_type: "image", public_id: "vaultDrive/owner/upload", secure_url: "https://res.cloudinary.com/protected.png" };
});

test("retained usage includes trash, avatar assets, cleanup records, and pending reservations", async () => {
  db.rows.file.push(file("active", { size: 100 }), file("trash", { size: 200, deletedAt: new Date() }));
  db.rows.pendingUpload.push({ id: "p", userId: "owner", size: 300, consumedAt: null });
  db.rows.assetDeletion.push({ userId: "owner", size: 400 }); db.rows.user[0].avatarSize = 500;
  const usage = await storageUsage(db, "owner");
  assert.equal(usage.totalBytes, 1500); assert.equal(usage.trashBytes, 200); assert.equal(usage.activeBytes, 100);
});

test("storage stats categories include trash, avatars, and pending bytes in one locked snapshot", async () => {
  db.rows.file.push(file("active", { size: 100 }), file("trash", { size: 200, deletedAt: new Date() }));
  db.rows.pendingUpload.push({ id: "p", userId: "owner", size: 300, consumedAt: null });
  db.rows.assetDeletion.push({ userId: "owner", size: 400 }); db.rows.user[0].avatarSize = 500;
  const original = db.$queryRaw;
  db.$queryRaw = async (strings, ...values) => strings.join("").includes('FROM "File"')
    ? [{ category: "image", bytes: 300n, count: 2n }] : original(strings, ...values);
  try {
    const result = await invoke(getStorageStats, request()); assert.equal(result.error, undefined);
    const stats = result.res.body.data;
    assert.equal(stats.totalBytes, 1500); assert.equal(stats.trashBytes, 200);
    assert.equal(stats.categories.image.bytes, 1200); assert.equal(stats.categories.archive.bytes, 300);
    assert.doesNotThrow(() => JSON.stringify(stats));
  } finally { db.$queryRaw = original; }
});

test("concurrent signature requests cannot both spend the same available quota in the transaction harness", async () => {
  db.rows.file.push(file("full", { size: STORAGE_QUOTA - 30 * 1024 ** 2, deletedAt: new Date() }));
  const body = { filename: "file.png", mimeType: "image/png", size: 20 * 1024 ** 2, purpose: "file" };
  const results = await Promise.all([invoke(getSignUpload, request(body)), invoke(getSignUpload, request(body))]);
  assert.equal(results.filter((result) => !result.error).length, 1);
  assert.equal(results.find((result) => result.error).error.statusCode, 409);
  assert.equal(db.rows.pendingUpload.length, 1);
});

test("verified bytes above reservation or 100 MB cannot become a file", async () => {
  db.rows.pendingUpload.push({ id: "p", userId: "owner", publicId: asset.public_id, size: 100, purpose: "file", consumedAt: null, expiresAt: new Date(Date.now() + 60000) });
  let result = await invoke(confirmUpload, request({ name: "file.png", publicId: asset.public_id }));
  assert.equal(result.error.statusCode, 400);
  db.rows.pendingUpload[0].size = FILE_SIZE_LIMIT + 1; asset.bytes = FILE_SIZE_LIMIT + 1;
  result = await invoke(confirmUpload, request({ name: "file.png", publicId: asset.public_id }));
  assert.equal(result.error.statusCode, 400); assert.equal(db.rows.file.length, 0);
});

test("successful confirmation atomically converts reserved bytes into retained bytes", async () => {
  db.rows.pendingUpload.push({ id: "p", userId: "owner", publicId: asset.public_id, size: 300, purpose: "file", consumedAt: null, expiresAt: new Date(Date.now() + 60000) });
  const result = await invoke(confirmUpload, request({ name: "file.png", publicId: asset.public_id }));
  assert.equal(result.error, undefined); assert.equal(db.rows.file[0].size, 200);
  assert.ok(db.rows.pendingUpload[0].consumedAt); assert.equal((await storageUsage(db, "owner")).totalBytes, 200);
});

test("uploading, moving files, and creating folders inside trash are rejected", async () => {
  db.rows.folder.push(folder("trashed", { deletedAt: new Date() })); db.rows.file.push(file("active"));
  for (const [handler, req] of [
    [getSignUpload, request({ filename: "test.png", size: 200, mimeType: "image/png", folderId: "trashed" })],
    [updateFile, request({ folderId: "trashed" }, { id: "active" })],
    [createFolder, request({ name: "new", parentId: "trashed" })],
  ]) assert.equal((await invoke(handler, req)).error.statusCode, 404);
});

test("restoring a folder preserves independently deleted files and their original timestamps", async () => {
  const earlier = new Date(1000);
  db.rows.folder.push(folder("parent"));
  db.rows.file.push(file("independent", { folderId: "parent", deletedAt: earlier, deletionBatchId: "earlier" }), file("together", { folderId: "parent" }));
  await trashItems("owner", [], ["parent"]);
  assert.equal(db.rows.file[0].deletedAt.getTime(), 1000);
  await restoreTrashedItem("owner", "parent", "folder");
  assert.equal(db.rows.folder[0].deletedAt, null); assert.equal(db.rows.file[1].deletedAt, null);
  assert.equal(db.rows.file[0].deletedAt.getTime(), 1000);
  assert.equal((await storageUsage(db, "owner")).totalBytes, 400);
});

test("individual restore falls back to root and repeated trash does not rewrite deletion identity", async () => {
  db.rows.folder.push(folder("parent", { deletedAt: new Date() }));
  db.rows.file.push(file("child", { folderId: "parent", deletedAt: new Date(1000), deletionBatchId: "original" }));
  assert.deepEqual(await trashItems("owner", ["child"], []), { trashedFiles: 0, trashedFolders: 0 });
  assert.equal(db.rows.file[0].deletionBatchId, "original");
  await restoreTrashedItem("owner", "child", "file"); assert.equal(db.rows.file[0].folderId, null);
});

test("partial purge retains failed files and blocks restore; retry completes deletion", async () => {
  db.rows.folder.push(folder("parent", { deletedAt: new Date(), deletionBatchId: "b" }));
  db.rows.file.push(file("good", { folderId: "parent", deletedAt: new Date() }), file("bad", { folderId: "parent", deletedAt: new Date() }));
  failedAssets.add("vaultDrive/owner/bad");
  let result = await purgeTrashedItems("owner", "parent", "folder");
  assert.equal(result.purgedFiles, 1); assert.equal(result.failedFiles, 1); assert.equal(db.rows.folder.length, 1);
  assert.equal(db.rows.file[0].id, "bad"); assert.ok(db.rows.file[0].purgeRequestedAt);
  await assert.rejects(restoreTrashedItem("owner", "bad", "file"), { statusCode: 409 });
  failedAssets.clear(); result = await purgeTrashedItems("owner", "parent", "folder");
  assert.equal(result.failedFiles, 0); assert.equal(db.rows.file.length, 0); assert.equal(db.rows.folder.length, 0);
});

test("purge refuses legacy active contents and cross-account item IDs", async () => {
  db.rows.folder.push(folder("parent", { deletedAt: new Date() })); db.rows.file.push(file("active", { folderId: "parent" }));
  await assert.rejects(purgeTrashedItems("owner", "parent", "folder"), { statusCode: 409 });
  db.rows.file.push(file("other", { userId: "other", deletedAt: new Date() }));
  await assert.rejects(purgeTrashedItems("owner", "other", "file"), { statusCode: 404 }); assert.equal(calls.length, 0);
});

test("a password change keeps the current session and immediately invalidates other access tokens", async () => {
  const other = sessionTokens("owner", "other");
  db.rows.refreshToken.push({ id: "other", userId: "owner", tokenHash: other.tokenHash, expiresAt: other.expiresAt });
  const changed = await invoke(changePassword, request({ currentPassword: "old-password", newPassword: "new-password" }));
  assert.equal(changed.error, undefined); assert.ok(changed.res.cookies.refreshToken);
  assert.equal(db.rows.refreshToken.length, 1); assert.equal(db.rows.refreshToken[0].id, "current");
  const revoked = await invoke(authenticate, { cookies: { accessToken: other.accessToken } });
  assert.equal(revoked.error.statusCode, 401);
  let passed = false;
  await authenticate({ cookies: { accessToken: changed.res.cookies.accessToken } }, {}, (error) => { assert.equal(error, undefined); passed = true; });
  assert.equal(passed, true);
});

test("incorrect current passwords do not revoke sessions", async () => {
  const originalHash = db.rows.user[0].passwordHash;
  const result = await invoke(changePassword, request({ currentPassword: "wrong", newPassword: "new-password" }));
  assert.equal(result.error.statusCode, 401); assert.equal(db.rows.user[0].passwordHash, originalHash);
  assert.equal(db.rows.refreshToken.length, 1);
});

test("OAuth users can set a password while retaining their current session", async () => {
  db.rows.user[0].passwordHash = null;
  const result = await invoke(changePassword, request({ newPassword: "new-password" }));
  assert.equal(result.error, undefined);
  assert.equal(await bcrypt.compare("new-password", db.rows.user[0].passwordHash), true);
  assert.equal(db.rows.refreshToken[0].id, "current");
});

test("revoked sessions cannot reuse previously issued media tickets", async () => {
  db.rows.file.push(file("media", { mimeType: "image/png" }));
  const ticket = jwt.sign({ type: "file_access", fileId: "media", viewerId: "owner", sessionId: "current" },
    process.env.SHARE_ACCESS_TOKEN_SECRET, { expiresIn: "15m" });
  db.rows.refreshToken = [];
  const result = await invoke(streamOwnedOrSharedFile, { method: "HEAD", params: { id: "media" }, query: { access: ticket } });
  assert.equal(result.error.statusCode, 401);
});

test("permanent deletion workers use bounded concurrency", async () => {
  for (let index = 0; index < 10; index++) db.rows.file.push(file(`purge-${index}`, { deletedAt: new Date() }));
  let active = 0, maximum = 0;
  deletionHook = async () => {
    active++; maximum = Math.max(maximum, active);
    await new Promise((resolve) => setImmediate(resolve)); active--;
  };
  const result = await purgeTrashedItems("owner");
  assert.equal(result.purgedFiles, 10); assert.equal(maximum, 3);
});

test("refresh rotates the entire token atomically and detects cross-tab replay without returning token JSON", async () => {
  const old = db.currentTokens.refreshToken;
  const first = await invoke(refresh, { cookies: { refreshToken: old } });
  assert.equal(first.error, undefined); assert.equal(first.res.body.data, null);
  assert.notEqual(first.res.cookies.refreshToken, old);
  assert.equal(await matchesRefreshToken(old, db.rows.refreshToken[0].tokenHash), false);
  assert.equal(await matchesRefreshToken(first.res.cookies.refreshToken, db.rows.refreshToken[0].tokenHash), true);
  const replay = await invoke(refresh, { cookies: { refreshToken: old } }); assert.equal(replay.error.statusCode, 409);
});

test("simultaneous refreshes yield one rotation and a retryable conflict", async () => {
  const incoming = db.currentTokens.refreshToken;
  const results = await Promise.all([invoke(refresh, { cookies: { refreshToken: incoming } }), invoke(refresh, { cookies: { refreshToken: incoming } })]);
  assert.equal(results.filter((result) => !result.error).length, 1);
  assert.equal(results.find((result) => result.error).error.statusCode, 409);
  assert.equal(db.rows.refreshToken.length, 1);
});

test("failed refresh replacement rolls back instead of consuming the session", async () => {
  const original = db.refreshToken.update;
  db.refreshToken.update = async () => { throw new Error("database write failed"); };
  try {
    const result = await invoke(refresh, { cookies: { refreshToken: db.currentTokens.refreshToken } });
    assert.ok(result.error); assert.equal(db.rows.refreshToken[0].tokenHash, db.currentTokens.tokenHash);
  } finally { db.refreshToken.update = original; }
});

test("avatar confirmation verifies ownership, actual image format, and reserved bytes", async () => {
  const publicId = "vaultAvatars/owner/new";
  db.rows.pendingUpload.push({ id: "avatar", userId: "owner", publicId, purpose: "avatar", size: 300, consumedAt: null, expiresAt: new Date(Date.now() + 60000) });
  asset = { ...asset, type: "upload", public_id: publicId, format: "svg" };
  let result = await invoke(updateAvatar, request({ publicId })); assert.equal(result.error.statusCode, 400);
  asset.format = "png";
  result = await invoke(updateAvatar, request({ publicId })); assert.equal(result.error, undefined);
  assert.equal(db.rows.user[0].avatarSize, 200); assert.ok(db.rows.pendingUpload[0].consumedAt);
  result = await invoke(updateAvatar, request({ publicId: "vaultAvatars/other/asset" })); assert.equal(result.error.statusCode, 403);
  assert.equal(updateAvatarSchema.safeParse({ body: { avatarUrl: "https://attacker.example" } }).success, false);
});

test("failed avatar cleanup remains durable and charged to quota until retry", async () => {
  Object.assign(db.rows.user[0], { avatarPublicId: "vaultAvatars/owner/old", avatarSize: 200 });
  failedAssets.add("vaultAvatars/owner/old");
  const result = await invoke(updateAvatar, request({ avatarUrl: null })); assert.equal(result.error, undefined);
  assert.equal(db.rows.user[0].avatarSize, 0); assert.equal(db.rows.assetDeletion.length, 1);
  assert.equal((await storageUsage(db, "owner")).totalBytes, 200);
  failedAssets.clear(); await drainAvatarDeletions("owner"); assert.equal(db.rows.assetDeletion.length, 0);
});

test("folder moves cannot introduce a cycle or target trash", async () => {
  db.rows.folder.push(folder("parent"), folder("child", { parentId: "parent" }));
  const result = await invoke(updateFolder, request({ parentId: "child" }, { id: "parent" }));
  assert.equal(result.error.statusCode, 400); assert.equal(db.rows.folder[0].parentId, null);
});

test("Express 5 validation stores parsed query without assigning the getter", () => {
  const req = Object.create(express.request); req.app = express(); req.url = "/?page=2&limit=10";
  let error; validate(listFilesSchema)(req, {}, (value) => { error = value; });
  assert.equal(error, undefined); assert.equal(req.validated.query.limit, 10); assert.equal(req.query.limit, "10");
  for (const query of [{ limit: "99999999" }, { sortBy: "passwordHash" }, { sortOrder: "whatever" }, { page: "-1" }, { limit: ["20", "20"] }]) {
    assert.equal(listFilesSchema.safeParse({ query }).success, false);
  }
  assert.equal(batchTrashSchema.safeParse({ body: { fileIds: [42] } }).success, false);
  assert.equal(batchTrashSchema.safeParse({ body: { fileIds: Array(101).fill("id") } }).success, false);
});

test("actual file-list HTTP requests validate query and unexpected errors do not expose internals", async () => {
  const app = express(); app.use(express.json()); app.use("/files", fileRouter);
  app.get("/error", () => { throw new Error("private-database-secret"); }); app.use(errorMiddleware);
  const server = app.listen(0, "127.0.0.1"); await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const headers = { Authorization: `Bearer ${generateAccessToken("owner", "current")}` };
  try {
    let response = await fetch(`${origin}/files?limit=9999999`, { headers }); assert.equal(response.status, 400);
    response = await fetch(`${origin}/files?limit=10&page=1`, { headers }); assert.equal(response.status, 200);
    assert.equal((await response.json()).data.pagination.limit, 10);
    response = await fetch(`${origin}/error`); assert.equal(response.status, 500);
    assert.equal((await response.json()).message, "Internal Server Error");
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
