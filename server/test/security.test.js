import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import protectMutations from "../src/middlewares/csrf.middleware.js";
import { serializeFiles, protectFileResponses } from "../src/utils/fileDelivery.js";
import { setFileHeaders } from "../src/utils/streamFile.js";
import { generateUploadSignature, storageDeliveryUrl } from "../src/utils/cloudinary.upload.js";

process.env.CLIENT_URL = "http://localhost:5173";
process.env.PUBLIC_API_URL = "http://localhost:3000";
process.env.SHARE_ACCESS_TOKEN_SECRET = "test-only-content-secret";
process.env.CLOUDINARY_API_SECRET = "test-only-storage-secret";

function originCheck(headers = {}, method = "POST") {
  let error;
  protectMutations({ method, get: (key) => headers[key] }, {}, (value) => { error = value; });
  return error;
}

test("cross-site and missing/null origins cannot mutate browser sessions", () => {
  assert.equal(originCheck({ Origin: "https://attacker.example" }).statusCode, 403);
  assert.equal(originCheck({ Origin: "null" }).statusCode, 403);
  assert.equal(originCheck({ Cookie: "accessToken=x" }).statusCode, 403);
  assert.equal(originCheck({ Origin: "http://localhost:5173" }), undefined);
  assert.equal(originCheck({}, "GET"), undefined);
  assert.equal(originCheck({ Authorization: "Bearer test" }), undefined);
  assert.equal(originCheck({ Authorization: "Bearer test", Cookie: "accessToken=x" }).statusCode, 403);
});

test("nested API responses never reveal storage URLs or public IDs", () => {
  const file = { id: "file-1", userId: "owner", publicId: "vaultDrive/owner/x", url: "https://res.cloudinary.com/private", deliveryType: "authenticated", name: "photo.png" };
  const result = serializeFiles({ data: { folder: { files: [file] } } }, "viewer").data.folder.files[0];
  assert.equal(result.publicId, undefined);
  assert.equal(result.deliveryType, undefined);
  assert.ok(result.url.startsWith("http://localhost:3000/api/v1/files/file-1/content?access="));
  const ticket = jwt.verify(new URL(result.url).searchParams.get("access"), process.env.SHARE_ACCESS_TOKEN_SECRET);
  assert.equal(ticket.viewerId, "viewer");
  assert.equal(ticket.fileId, file.id);
  assert.equal(ticket.exp - ticket.iat, 900);
});

test("response middleware preserves public auth responses", () => {
  let body;
  const req = {};
  const res = { json(value) { body = value; } };
  protectFileResponses(req, res, () => {});
  res.json({ success: true, data: null });
  assert.deepEqual(body, { success: true, data: null });
});

test("HTML, SVG, JavaScript, and unknown MIME types are attachments with sandbox isolation", () => {
  for (const type of ["text/html", "image/svg+xml", "application/javascript", "unknown/type"]) {
    const headers = {};
    setFileHeaders({ query: {} }, { setHeader: (k, v) => { headers[k] = v; }, removeHeader() {} }, { name: 'unsafe\r\n".html', mimeType: type });
    assert.equal(headers["Content-Type"], "application/octet-stream");
    assert.match(headers["Content-Disposition"], /^attachment;/);
    assert.ok(!headers["Content-Disposition"].includes("\r\n"));
    assert.equal(headers["X-Content-Type-Options"], "nosniff");
    assert.match(headers["Content-Security-Policy"], /^sandbox;/);
  }
});

test("safe media may preview; explicit downloads always attach", () => {
  for (const action of [undefined, "download"]) {
    const headers = {};
    setFileHeaders({ query: { action } }, { setHeader: (k, v) => { headers[k] = v; }, removeHeader() {} }, { name: "photo.png", mimeType: "image/png" });
    assert.equal(headers["Content-Type"], "image/png");
    assert.match(headers["Content-Disposition"], action ? /^attachment;/ : /^inline;/);
  }
});

test("upload signatures bind protected delivery and disable overwrites", () => {
  const params = generateUploadSignature("owner", "id", "photo.png", "image/png");
  assert.equal(params.deliveryType, "authenticated");
  assert.equal(params.overwrite, false);
  assert.equal(params.signature.length, 64);
  const avatar = generateUploadSignature("owner", "avatar", "photo.png", "image/png", "avatar");
  assert.equal(avatar.folder, "vaultAvatars/owner");
  assert.equal(avatar.deliveryType, "upload");
  assert.throws(() => storageDeliveryUrl({ deliveryType: "upload" }), { statusCode: 503 });
});

test("CSRF middleware rejects an actual cross-origin HTTP form before route side effects", async () => {
  const app = express();
  let mutations = 0;
  app.use(protectMutations);
  app.post("/mutation", (req, res) => { mutations++; res.sendStatus(204); });
  app.use((error, req, res, next) => res.status(error.statusCode).json({ message: error.message }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}/mutation`;
  try {
    const rejected = await fetch(url, { method: "POST", headers: { Origin: "https://attacker.example", "Content-Type": "application/x-www-form-urlencoded" }, body: "name=folder" });
    assert.equal(rejected.status, 403);
    assert.equal(mutations, 0);
    const accepted = await fetch(url, { method: "POST", headers: { Origin: process.env.CLIENT_URL } });
    assert.equal(accepted.status, 204);
    assert.equal(mutations, 1);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
