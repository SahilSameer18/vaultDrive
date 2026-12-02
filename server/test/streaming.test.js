import { test, mock } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
mock.module(new URL("../src/utils/cloudinary.upload.js", import.meta.url).href, { namedExports: {
  storageDeliveryUrl: () => "https://res.cloudinary.com/test/image/authenticated/signed-file",
} });
const { streamFile } = await import("../src/utils/streamFile.js");

async function withServer(file, callback) {
  const app = express();
  app.get("/content", (req, res, next) => streamFile(req, res, file).catch(next));
  app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try { await callback(`http://127.0.0.1:${server.address().port}/content`); }
  finally { await new Promise((resolve) => server.close(resolve)); }
}

function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, options, (res) => {
      const chunks = [];
      res.on("data", (data) => chunks.push(data));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("real HTTP delivery preserves bytes, ranges, and attachment safety", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.match(url, /authenticated/);
    assert.equal(options.headers.range, "bytes=0-3");
    return new Response("safe", { status: 206, headers: { "Content-Length": "4", "Content-Range": "bytes 0-3/4", "Accept-Ranges": "bytes" } });
  };
  try {
    await withServer({ name: "unsafe.svg", mimeType: "image/svg+xml", size: 4 }, async (url) => {
      const response = await request(url, { headers: { Range: "bytes=0-3" } });
      assert.equal(response.status, 206);
      assert.equal(response.body, "safe");
      assert.equal(response.headers["content-range"], "bytes 0-3/4");
      assert.equal(response.headers["content-type"], "application/octet-stream");
      assert.match(response.headers["content-disposition"], /^attachment;/);
    });
  } finally { globalThis.fetch = original; }
});

test("HEAD authorizes metadata without downloading upstream bytes; failed GET returns a JSON error", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response("failure", { status: 503 }); };
  try {
    await withServer({ name: "photo.png", mimeType: "image/png", size: 4 }, async (url) => {
      const head = await request(url, { method: "HEAD" });
      assert.equal(head.status, 200);
      assert.equal(head.headers["content-length"], "4");
      assert.equal(calls, 0);
      const failure = await request(url);
      assert.equal(failure.status, 502);
      assert.match(failure.headers["content-type"], /application\/json/);
      assert.equal(failure.headers["content-disposition"], undefined);
      assert.equal(calls, 1);
    });
  } finally { globalThis.fetch = original; }
});

test("a disconnected HTTP client aborts the upstream fetch", async () => {
  const original = globalThis.fetch;
  let started;
  const start = new Promise((resolve) => { started = resolve; });
  let aborted;
  const abort = new Promise((resolve) => { aborted = resolve; });
  globalThis.fetch = async (url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => { aborted(); reject(new Error("aborted")); }, { once: true });
    started();
  });
  try {
    await withServer({ name: "video.mp4", mimeType: "video/mp4", size: 4 }, async (url) => {
      const req = http.get(url);
      req.on("error", () => {});
      await start;
      req.destroy();
      await Promise.race([abort, new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Upstream was not cancelled")), 1000);
        timer.unref();
      })]);
    });
  } finally { globalThis.fetch = original; }
});
