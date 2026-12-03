import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_FILE_FILTERS, fileFilterQuery } from "../src/components/explorer/fileFilterQuery.js";

test("empty filters omit API limits and independent filters combine before paging", () => {
  assert.deepEqual(fileFilterQuery(EMPTY_FILE_FILTERS), {});
  assert.deepEqual(fileFilterQuery({ ...EMPTY_FILE_FILTERS, type: "pdf", sharing: "private" }), { type: "pdf", sharing: "private" });
});
test("size presets do not overlap or leave boundary bytes unaccounted for", () => {
  const small = fileFilterQuery({ size: "small" }), medium = fileFilterQuery({ size: "medium" }), large = fileFilterQuery({ size: "large" });
  assert.equal(small.maxSize + 1, medium.minSize);
  assert.equal(medium.maxSize + 1, large.minSize);
  assert.equal(medium.maxSize, 10485760);
});
test("calendar dates include today and use an exclusive next-midnight end", () => {
  const now = new Date(2026, 11, 4, 15, 30);
  const result = fileFilterQuery({ date: "7" }, now);
  assert.equal(result.dateFrom, new Date(2026, 10, 28).toISOString());
  assert.equal(result.dateTo, new Date(2026, 11, 5).toISOString());
  assert.equal(now.getHours(), 15);
});
