// Only this test entry point installs provider/database substitutes; production never imports it.
import { mock } from "node:test";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep, extname } from "node:path";
import { createTestDatabase } from "../helpers/postgres.js";
import { securityHeaders } from "../../../client/scripts/security-headers.js";
if (process.env.VAULTDRIVE_E2E !== "1" || process.env.NODE_ENV === "production") throw new Error("E2E fixture requires explicit test mode");
Object.assign(process.env, { NODE_ENV: "test", CLIENT_URL: "http://localhost:4173", PUBLIC_API_URL: "http://localhost:3001",
  ACCESS_TOKEN_SECRET: "test-access-secret-for-disposable-fixture", REFRESH_TOKEN_SECRET: "test-refresh-secret-for-disposable-fixture",
  SHARE_ACCESS_TOKEN_SECRET: "test-content-secret-for-disposable-fixture" });
const database = await createTestDatabase();
mock.module(new URL("../../src/lib/prisma.js", import.meta.url).href, { defaultExport: database.prisma });
const assets = new Map();
mock.module(new URL("../../src/utils/cloudinary.upload.js", import.meta.url).href, { namedExports: {
  generateUploadSignature: (userId, id, filename, mimeType, purpose) => ({ signature: "fixture-signature", timestamp: 1, apiKey: "fixture", cloudName: "fixture", folder: `${purpose === "avatar" ? "vaultAvatars" : "vaultDrive"}/${userId}`, publicId: `${id}-${filename}`, deliveryType: purpose === "avatar" ? "upload" : "authenticated", overwrite: false }),
  getCloudinaryResource: async (publicId) => { const asset = assets.get(publicId); if (!asset) throw new Error("Test asset is missing"); return asset.metadata; },
  deleteFromCloudinary: async (publicId) => {
    const asset = assets.get(publicId);
    if (asset?.failDeleteOnce) { asset.failDeleteOnce = false; throw new Error("Fixture storage cleanup interrupted"); }
    assets.delete(publicId);
  },
  storageDeliveryUrl: (file) => `http://localhost:3001/__fixture/content/${encodeURIComponent(file.publicId)}`,
} });
const { default: app } = await import("../../src/app.js");
app.post("/__fixture/assets", (req, res) => {
  const { publicId, content, resourceType = "raw", deliveryType = "authenticated", format, encoding, failDeleteOnce = false } = req.body;
  if (typeof publicId !== "string" || typeof content !== "string" || content.length > 100000) return res.sendStatus(400);
  const bytes = Buffer.from(content, encoding === "base64" ? "base64" : "utf8");
  const metadata = { public_id: publicId, bytes: bytes.length, resource_type: resourceType, type: deliveryType, ...(format ? { format } : {}), secure_url: "https://res.cloudinary.com/fixture/test.txt" };
  assets.set(publicId, { bytes, metadata, failDeleteOnce }); res.json(metadata);
});
app.get("/__fixture/content/:publicId", (req, res) => {
  const asset = assets.get(req.params.publicId); if (!asset) return res.sendStatus(404);
  const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
  const start = match ? Number(match[1]) : 0, end = match?.[2] ? Math.min(Number(match[2]), asset.bytes.length - 1) : asset.bytes.length - 1;
  const bytes = asset.bytes.subarray(start, end + 1);
  if (match) { res.status(206); res.setHeader("Content-Range", `bytes ${start}-${end}/${asset.bytes.length}`); }
  res.setHeader("Content-Length", bytes.length); res.end(bytes);
});
const api = app.listen(3001, "localhost");
const staticRoot = resolve(import.meta.dirname, "../../../client/dist");
const headers = securityHeaders("http://localhost:3001/api/v1");
const frontend = http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const candidate = resolve(staticRoot, `.${path}`);
    if (candidate !== staticRoot && !candidate.startsWith(staticRoot + sep)) { res.writeHead(403); res.end(); return; }
    let bytes, extension = extname(candidate);
    try { bytes = await readFile(candidate); }
    catch { if (path.startsWith("/assets/")) { res.writeHead(404); res.end(); return; } bytes = await readFile(resolve(staticRoot, "index.html")); extension = ".html"; }
    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
    res.writeHead(200, { ...headers, "Content-Type": types[extension] || "application/octet-stream" }); res.end(bytes);
  } catch { res.writeHead(500); res.end(); }
}).listen(4173, "localhost");
let stopping;
const stop = () => stopping ||= (async () => {
  await Promise.all([api, frontend].map((server) => new Promise((done) => { server.close(done); server.closeAllConnections(); })));
  await database.close();
})();
app.post("/__fixture/shutdown", (req, res) => { res.sendStatus(202); setImmediate(() => stop().catch(() => { process.exitCode = 1; })); });
process.on("SIGTERM", () => stop()); process.on("SIGINT", () => stop());
console.log("Disposable browser fixture ready on localhost:4173 (real PostgreSQL, test storage)");
