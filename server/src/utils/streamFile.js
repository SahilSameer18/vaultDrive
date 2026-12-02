import { Readable } from "node:stream";
import { Transform } from "node:stream";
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

export async function streamFile(req, res, file, { timeoutMs = 30_000 } = {}) {
  const url = storageDeliveryUrl(file);
  setFileHeaders(req, res, file);
  if (req.method === "HEAD") {
    res.setHeader("Content-Length", file.size);
    return res.status(200).end();
  }
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d{0,16})-(\d{0,16})$/.exec(range);
    if (!match || (!match[1] && !match[2]) ||
        (match[1] && Number(match[1]) >= file.size) ||
        (match[1] && match[2] && Number(match[2]) < Number(match[1])) ||
        (!match[1] && Number(match[2]) === 0)) {
      res.setHeader("Content-Range", `bytes */${file.size}`);
      return res.status(416).end();
    }
  }
  const controller = new AbortController();
  const onClose = () => { if (!res.writableFinished) controller.abort(); };
  res.on("close", onClose);
  let timeout;
  let timedOut = false;
  const resetTimeout = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  };
  resetTimeout();
  try {
    const response = await fetch(url, {
      headers: { "accept-encoding": "identity", ...(range ? { range } : {}) },
      signal: controller.signal,
      redirect: "error",
    });
    if (response.status === 416) {
      const range = response.headers.get("content-range");
      if (range) res.setHeader("Content-Range", range);
      return res.status(416).end();
    }
    if (!response.ok || !response.body) throw new ApiError(502, "Unable to retrieve file from storage");
    if ((response.headers.get("content-encoding") || "identity") !== "identity") throw new ApiError(502, "Unexpected encoded storage response");
    if (response.status === 206 && (!range || !/^bytes \d+-\d+\/\d+$/.test(response.headers.get("content-range") || ""))) {
      throw new ApiError(502, "Invalid partial storage response");
    }
    res.status(response.status === 206 ? 206 : 200);
    for (const name of ["content-length", "content-range", "accept-ranges"]) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    const activity = new Transform({ transform(chunk, encoding, callback) { resetTimeout(); callback(null, chunk); } });
    await pipeline(Readable.fromWeb(response.body), activity, res, { signal: controller.signal });
  } catch (error) {
    if (res.destroyed) return;
    if (res.headersSent) return res.destroy();
    for (const header of ["Content-Type", "Content-Disposition", "Content-Length", "Content-Range"]) {
      res.removeHeader(header);
    }
    throw error instanceof ApiError ? error : new ApiError(timedOut ? 504 : 502, "File delivery interrupted. Please retry.");
  } finally {
    clearTimeout(timeout);
    res.off("close", onClose);
    controller.abort();
  }
}
