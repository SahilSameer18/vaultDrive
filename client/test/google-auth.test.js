import test from "node:test";
import assert from "node:assert/strict";
import { configuredGoogleClientId } from "../src/utils/googleAuth.js";
test("missing, placeholder and secret-shaped values never initialize Google sign-in",()=>{
  for(const value of [undefined,"","your-google-client-id.apps.googleusercontent.com","client-secret","123.invalid"]) assert.equal(configuredGoogleClientId(value),"");
  assert.equal(configuredGoogleClientId(" 123-valid_public_id.apps.googleusercontent.com "),"123-valid_public_id.apps.googleusercontent.com");
});
