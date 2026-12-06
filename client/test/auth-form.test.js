import test from "node:test";
import assert from "node:assert/strict";
import { authRequestError, validateAuthForm } from "../src/utils/authForm.js";

const registration = { username: "aanya_shah", email: "aanya@example.com", password: "sample-password" };
test("registration checks match username and UTF-8 password boundaries", () => {
  assert.deepEqual(validateAuthForm("register", registration), {});
  for (const username of ["aa", "a".repeat(31), "aanya shah", " aanya"]) assert.ok(validateAuthForm("register", { ...registration, username }).username);
  assert.equal(validateAuthForm("register", { ...registration, password: "a".repeat(72) }).password, undefined);
  assert.ok(validateAuthForm("register", { ...registration, password: "a".repeat(73) }).password);
  assert.equal(validateAuthForm("register", { ...registration, password: "é".repeat(36) }).password, undefined);
  assert.ok(validateAuthForm("register", { ...registration, password: "é".repeat(37) }).password);
  assert.ok(validateAuthForm("register", { ...registration, password: "short" }).password);
});
test("login permits existing short passwords and rejects empty or oversized fields", () => {
  assert.deepEqual(validateAuthForm("login", { identifier: " aanya ", password: "x" }), {});
  assert.ok(validateAuthForm("login", { identifier: "  ", password: "" }).identifier);
  assert.ok(validateAuthForm("login", { identifier: "aanya", password: "x".repeat(1025) }).password);
});
test("network, credentials, duplicate fields and server validation stay distinct", () => {
  assert.match(authRequestError(new Error("offline"), "login").message, /connection/);
  assert.match(authRequestError({ response: { status: 401, data: {} } }, "login").message, /incorrect/);
  assert.match(authRequestError({ response: { status: 409, data: { message: "Username is already taken" } } }, "register").fields.username, /already taken/);
  assert.equal(authRequestError({ response: { status: 400, data: { errors: ["password: Too long"] } } }, "register").fields.password, "Too long");
  assert.match(authRequestError({ response: { status: 503, data: {} } }, "login").message, /temporarily unavailable/);
  assert.match(authRequestError({ response: { status: 401, data: {} } }, "google").message, /Google sign-in/);
  assert.match(authRequestError({ response: { status: 400, data: { errors: {}, message: {} } } }, "register").message, /Unable to continue/);
  assert.match(authRequestError({ response: { status: 400, data: { errors: [{ message: {} }] } } }, "register").message, /Unable to continue/);
});
