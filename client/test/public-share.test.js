import test from "node:test";
import assert from "node:assert/strict";
import { publicShareContentUrl, publicShareFailure } from "../src/utils/publicShare.js";

const base = "https://api.example.test/api/v1";
test("public delivery accepts only the current token on the configured API", () => {
  assert.equal(publicShareContentUrl("/api/v1/files/share/token/content?access=ticket", "token", base), "https://api.example.test/api/v1/files/share/token/content?access=ticket");
  for (const value of ["javascript:alert(1)", "https://other.example/api/v1/files/share/token/content", "/api/v1/files/share/other/content", "/api/v1/auth/me", "", undefined]) assert.throws(() => publicShareContentUrl(value, "token", base));
});
test("a revoked link and a service failure offer different explanations", () => {
  assert.match(publicShareFailure(404).title, /unavailable/);
  assert.match(publicShareFailure(503).title, /couldn't load/);
  assert.match(publicShareFailure(0).description, /connection/);
  assert.doesNotMatch(publicShareFailure(404).description, /expired/);
});
