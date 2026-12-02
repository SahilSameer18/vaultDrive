import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import ApiError from "./ApiError.js";
import { storageDeliveryUrl } from "./cloudinary.upload.js";

const INLINE_TYPES = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif",
  "video/mp4", "video/webm", "audio/mpeg", "audio/ogg", "audio/wav",
  "application/pdf", "text/plain",
]);

export function setFileHeaders(req, res, file) {
  const mime = (file.mimeType || "").toLowerCase();
  const safeInline = INLINE_TYPES.has(mime);
  const attachment = !safeInline || req.query.action === "download" || req.query.download === "true";
  const name = String(file.name || "download").toWellFormed();
  const ascii = name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  res.setHeader("Content-Type", safeInline ? mime : "application/octet-stream");
  res.setHeader("Content-Disposition", `${attachment ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  const clientOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
  // Content has no script capabilities. Allow the actual application to embed safe previews.
  res.setHeader("Content-Security-Policy", `sandbox; default-src 'none'; frame-ancestors ${clientOrigin}`);
  res.removeHeader("X-Frame-Options");
}

export async function streamFile(req, res, file) {
  const url = storageDeliveryUrl(file);
  setFileHeaders(req, res, file);
  if (req.method === "HEAD") {
    res.setHeader("Content-Length", file.size);
    return res.status(200).end();
  }
  const controller = new AbortController();
  const onClose = () => { if (!res.writableFinished) controller.abort(); };
  res.on("close", onClose);
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    const response = await fetch(url, {
      headers: req.headers.range ? { range: req.headers.range } : {},
      signal: controller.signal,
      redirect: "error",
    });
    if (response.status === 416) {
      const range = response.headers.get("content-range");
      if (range) res.setHeader("Content-Range", range);
      return res.status(416).end();
    }
    if (!response.ok || !response.body) throw new ApiError(502, "Unable to retrieve file from storage");
    res.status(response.status === 206 ? 206 : 200);
    for (const name of ["content-length", "content-range", "accept-ranges"]) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    await pipeline(Readable.fromWeb(response.body), res);
  } catch (error) {
    if (res.destroyed) return;
    if (res.headersSent) return res.destroy();
    for (const header of ["Content-Type", "Content-Disposition", "Content-Length", "Content-Range"]) {
      res.removeHeader(header);
    }
    throw error instanceof ApiError ? error : new ApiError(502, "File delivery interrupted. Please retry.");
  } finally {
    clearTimeout(timeout);
    res.off("close", onClose);
    controller.abort();
  }
}
