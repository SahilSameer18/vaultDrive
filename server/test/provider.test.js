import { test, mock } from "node:test";
import assert from "node:assert/strict";
let calls = [];
let resource;
mock.module(new URL("../src/config/cloudinary.js", import.meta.url).href, { defaultExport: {
  api: { resource: async (id, options) => { calls.push(options); return resource(id, options); } },
} });
const { getCloudinaryResource } = await import("../src/utils/cloudinary.upload.js");

test("provider throttling/unavailability fails closed without metadata fallback", async () => {
  calls = [];
  resource = async () => { throw { http_code: 429 }; };
  await assert.rejects(getCloudinaryResource("asset"), { statusCode: 503 });
  assert.equal(calls.length, 1);
});

test("type fallback stays within authenticated delivery and only follows 404 responses", async () => {
  calls = [];
  resource = async (id, options) => {
    if (options.resource_type !== "raw") throw { http_code: 404 };
    return { public_id: id, type: options.type };
  };
  const asset = await getCloudinaryResource("asset", "image");
  assert.equal(asset.type, "authenticated");
  assert.ok(calls.every((call) => call.type === "authenticated"));
  resource = async () => { throw { http_code: 404 }; };
  await assert.rejects(getCloudinaryResource("missing"), { statusCode: 404 });
});


test("SDK nested errors use the same authenticated-only fallback policy", async () => {
  calls = [];
  resource = async (_id, options) => {
    if (options.resource_type !== "raw") throw { error: { http_code: 404 } };
    return { public_id: "asset", type: options.type };
  };
  assert.equal((await getCloudinaryResource("asset", "image")).type, "authenticated");
  resource = async () => { throw { error: { http_code: 429 } }; };
  await assert.rejects(getCloudinaryResource("asset"), { statusCode: 503 });
});
