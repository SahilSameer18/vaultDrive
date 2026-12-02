import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

process.env.SHARE_ACCESS_TOKEN_SECRET = "test-only-content-secret";
process.env.ACCESS_TOKEN_SECRET = "test-only-access-secret";
process.env.REFRESH_TOKEN_SECRET = "test-only-refresh-secret";
process.env.CLIENT_URL = "http://localhost:5173";
const db = { file: {}, folder: {}, user: {}, pendingUpload: {}, assetDeletion: {}, notification: {}, oAuthAccount: {}, refreshToken: {} };
let providerAsset;
let providerCalls;
mock.module(new URL("../src/lib/prisma.js", import.meta.url).href, { defaultExport: db });
mock.module(new URL("../src/utils/cloudinary.upload.js", import.meta.url).href, { namedExports: {
  generateUploadSignature: () => ({ folder: "vaultDrive/owner", publicId: "new-asset", deliveryType: "authenticated" }),
  getCloudinaryResource: async () => { providerCalls++; return providerAsset; },
  deleteFromCloudinary: async () => { throw new Error("Confirmation must never delete an existing asset"); },
  storageDeliveryUrl: () => "https://res.cloudinary.com/test/authenticated/file",
} });
mock.module(new URL("../src/utils/googleAuth.js", import.meta.url).href, { namedExports: {
  verifyGoogleIdToken: async () => ({ googleId: "google-user", email: "person@example.com", emailVerified: true }),
} });
const { confirmUpload, getSignUpload, getByShareToken, streamSharedFileContent } = await import("../src/controllers/file.controller.js");
const { googleLogin } = await import("../src/controllers/auth.controller.js");
const { streamOwnedOrSharedFile } = await import("../src/controllers/content.controller.js");
const publicId = "vaultDrive/owner/new-asset";
const request = () => ({ user: { id: "owner" }, body: { publicId, name: "photo.png", mimeType: "image/png", size: 1, resourceType: "image", url: "https://res.cloudinary.com/forged" } });
const response = () => ({ code: 200, headers: {}, cookies: {}, cookie(k, value) { this.cookies[k] = value; return this; }, setHeader(k, v) { this.headers[k] = v; }, removeHeader(k) { delete this.headers[k]; }, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; }, end() { this.ended = true; return this; } });
async function invoke(handler, req) {
  const res = response();
  let error;
  await handler(req, res, (value) => { error = value; });
  return { res, error };
}
beforeEach(() => {
  providerCalls = 0;
  providerAsset = { format: "png", bytes: 200, secure_url: "https://res.cloudinary.com/test/image/authenticated/photo.png", resource_type: "image", public_id: publicId, type: "authenticated" };
  db.file.findUnique = async () => null;
  db.file.aggregate = async () => ({ _sum: { size: 0 }, _count: { id: 0 } });
  db.pendingUpload.aggregate = async () => ({ _sum: { size: 200 }, _count: { id: 1 } });
  db.assetDeletion.aggregate = async () => ({ _sum: { size: 0 } });
  db.user.findUnique = async () => ({ avatarSize: 0 });
  db.$queryRaw = async () => [{ id: "owner" }];
  db.pendingUpload.findUnique = async () => ({ id: "pending", userId: "owner", size: 200, purpose: "file", publicId, expiresAt: new Date(Date.now() + 60_000), consumedAt: null });
  db.pendingUpload.update = async () => ({});
  db.file.create = async ({ data }) => ({ id: "file-1", ...data });
  db.$transaction = async (callback) => callback(db);
  db.refreshToken.deleteMany = async () => ({ count: 0 });
  db.refreshToken.create = async () => ({});
  db.refreshToken.findUnique = async () => ({ id: "session", userId: "recipient", expiresAt: new Date(Date.now() + 60_000) });
});

test("verification failure never trusts client metadata or creates a file", async () => {
  providerAsset = null;
  db.file.create = async () => assert.fail("Unverified data reached persistence");
  const { error } = await invoke(confirmUpload, request());
  assert.equal(error.statusCode, 503);
});

test("confirmation rejects mismatched, public, or malformed provider metadata", async () => {
  for (const patch of [{ public_id: "other" }, { type: "upload" }, { bytes: NaN }, { bytes: 0 }, { secure_url: "https://attacker.example" }]) {
    const original = providerAsset;
    providerAsset = { ...original, ...patch };
    const { error } = await invoke(confirmUpload, request());
    assert.ok([400, 503].includes(error?.statusCode));
    providerAsset = original;
  }
});

test("confirmation persists provider metrics, never the client's bytes or URL", async () => {
  const { res, error } = await invoke(confirmUpload, request());
  assert.equal(error, undefined);
  assert.equal(res.code, 201);
  assert.equal(res.body.data.file.size, 200);
  assert.equal(res.body.data.file.url, providerAsset.secure_url);
  assert.equal(res.body.data.file.deliveryType, "authenticated");
});

test("duplicate confirmation returns the same file without verification or deletion", async () => {
  db.file.findUnique = async () => ({ id: "existing", userId: "owner", publicId });
  db.file.aggregate = async () => assert.fail("Retry must not reach quota cleanup");
  const { res, error } = await invoke(confirmUpload, request());
  assert.equal(error, undefined);
  assert.equal(res.code, 200);
  assert.equal(res.body.data.file.id, "existing");
  assert.equal(providerCalls, 0);
});

test("cross-tenant and expired/missing pending uploads are rejected", async () => {
  let result = await invoke(confirmUpload, { ...request(), body: { ...request().body, publicId: "vaultDrive/other/asset" } });
  assert.equal(result.error.statusCode, 403);
  for (const pending of [null, { userId: "other" }, { userId: "owner", consumedAt: new Date() }, { userId: "owner", expiresAt: new Date(0) }]) {
    db.pendingUpload.findUnique = async () => pending;
    result = await invoke(confirmUpload, request());
    assert.equal(result.error.statusCode, 409);
  }
});

test("a competing confirmation cannot create a second file after the pending row is consumed", async () => {
  let reads = 0;
  db.file.findUnique = async () => ++reads === 1 ? null : { id: "winner", userId: "owner" };
  db.file.create = async () => assert.fail("Duplicate create attempted");
  const { res, error } = await invoke(confirmUpload, request());
  assert.equal(error, undefined);
  assert.equal(res.body.data.file.id, "winner");
});

test("signing a vault upload records its exact asset namespace", async () => {
  let pending;
  db.pendingUpload.create = async ({ data }) => { pending = data; };
  const { error } = await invoke(getSignUpload, { user: { id: "owner" }, body: { filename: "photo.png", mimeType: "image/png", size: 200, purpose: "file" } });
  assert.equal(error, undefined);
  assert.equal(pending.publicId, publicId);
  assert.equal(pending.userId, "owner");
  assert.ok(pending.expiresAt > new Date());
});

test("Google login cannot merge into an existing email/password account", async () => {
  db.oAuthAccount.findUnique = async () => null;
  db.user.findUnique = async () => ({ id: "preregistered", passwordHash: "attacker-password" });
  db.oAuthAccount.create = async () => assert.fail("Unsafe linking attempted");
  const { error } = await invoke(googleLogin, { body: { idToken: "verified-provider-token" } });
  assert.equal(error.statusCode, 409);
});

test("already linked Google users and brand-new Google users can still sign in", async () => {
  const user = { id: "google-owner", username: "person", email: "person@example.com", avatarUrl: "https://example.com/photo.png", passwordHash: null };
  db.oAuthAccount.findUnique = async () => ({ user });
  let result = await invoke(googleLogin, { body: { idToken: "verified-provider-token" } });
  assert.equal(result.error, undefined);
  assert.equal(result.res.body.data.user.id, user.id);
  assert.ok(result.res.cookies.accessToken);
  db.oAuthAccount.findUnique = async () => null;
  db.user.findUnique = async () => null;
  db.user.create = async ({ data }) => {
    assert.equal(data.oauthAccounts.create.providerUserId, "google-user");
    return user;
  };
  result = await invoke(googleLogin, { body: { idToken: "verified-provider-token" } });
  assert.equal(result.error, undefined);
  assert.equal(result.res.body.data.user.hasPassword, false);
  assert.ok(result.res.cookies.refreshToken);
});

function contentRequest(viewerId = "recipient", fileId = "file-1") {
  return { method: "HEAD", headers: {}, params: { id: "file-1" }, query: {
    access: jwt.sign({ type: "file_access", viewerId, fileId, sessionId: "session" }, process.env.SHARE_ACCESS_TOKEN_SECRET, { expiresIn: "15m" }),
  } };
}
test("content access rechecks recipient permission and blocks revoked/trashed files", async () => {
  db.user.findUnique = async () => ({ id: "recipient" });
  const file = { id: "file-1", userId: "owner", sharedWith: [{ id: "share" }], name: "photo.png", mimeType: "image/png", size: 200 };
  db.file.findUnique = async () => file;
  let result = await invoke(streamOwnedOrSharedFile, contentRequest());
  assert.equal(result.error, undefined);
  assert.equal(result.res.code, 200);
  file.sharedWith = [];
  result = await invoke(streamOwnedOrSharedFile, contentRequest());
  assert.equal(result.error.statusCode, 404);
  file.isPublic = true; file.deletedAt = new Date();
  result = await invoke(streamOwnedOrSharedFile, contentRequest());
  assert.equal(result.error.statusCode, 404);
});

test("content tickets cannot be replayed against another file or after expiration", async () => {
  let result = await invoke(streamOwnedOrSharedFile, contentRequest("recipient", "different-file"));
  assert.equal(result.error.statusCode, 403);
  const req = contentRequest();
  req.query.access = jwt.sign({ type: "file_access" }, process.env.SHARE_ACCESS_TOKEN_SECRET, { expiresIn: -1 });
  result = await invoke(streamOwnedOrSharedFile, req);
  assert.equal(result.error.statusCode, 401);
});

test("public metadata omits storage details and revoked share tickets stop working", async () => {
  const file = { id: "file-1", shareToken: "share-token", isPublic: true, url: "https://res.cloudinary.com/secret", publicId, deliveryType: "authenticated" };
  db.file.findUnique = async () => file;
  const result = await invoke(getByShareToken, { params: { shareToken: "share-token" } });
  assert.equal(result.res.body.data.file.url, undefined);
  assert.equal(result.res.body.data.file.publicId, undefined);
  assert.equal(result.res.body.data.file.deliveryType, undefined);
  const access = new URL(result.res.body.data.contentUrl, "http://localhost").searchParams.get("access");
  file.isPublic = false;
  const revoked = await invoke(streamSharedFileContent, { params: { shareToken: "share-token" }, query: { access } });
  assert.equal(revoked.error.statusCode, 404);
});
