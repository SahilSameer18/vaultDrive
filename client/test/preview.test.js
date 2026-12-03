import { test } from "node:test";
import assert from "node:assert/strict";
import { previewCategory } from "../src/utils/preview.js";

test("preview routes supported media and bounded text, leaving unknown files as downloads", () => {
  assert.equal(previewCategory("Holiday.JPG"), "image");
  assert.equal(previewCategory("recording", "video/webm"), "video");
  assert.equal(previewCategory("interview.mp3"), "audio");
  assert.equal(previewCategory("architecture.pdf"), "pdf");
  assert.equal(previewCategory("notes.md"), "text");
  assert.equal(previewCategory("response", "application/json"), "text");
  assert.equal(previewCategory("proposal.docx"), "unsupported");
  assert.equal(previewCategory("assets.zip"), "unsupported");
  assert.equal(previewCategory("unknown"), "unsupported");
});
