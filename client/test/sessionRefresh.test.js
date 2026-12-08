import { test } from "node:test";
import assert from "node:assert/strict";
import axios, { AxiosError } from "axios";
import { installSessionRefresh } from "../src/api/sessionRefresh.js";

function setup({ failure, alreadyRefreshed = false, conflict = false, persistentConflict = false, conflictAlreadyRotated = false, wrongPassword = true } = {}) {
  let signedIn = alreadyRefreshed, refreshed = 0, expired = 0, exclusive = 0;
  const api = axios.create({ adapter: async (config) => {
    const success = () => ({ config, status: 200, statusText: "OK", data: { success: true }, headers: {} });
    const reject = (status) => { throw new AxiosError("Request failed", "ERR_BAD_REQUEST", config, null,
      { config, status, statusText: "Error", data: {}, headers: {} }); };
    if (config.url === "/auth/refresh") {
      refreshed++;
      if (failure === "network") throw new AxiosError("Network unavailable", "ERR_NETWORK", config);
      if (failure === "unauthorized") return reject(401);
      if (persistentConflict) return reject(409);
      if (conflict && refreshed === 1) { if (conflictAlreadyRotated) signedIn = true; return reject(409); }
      signedIn = true; return success();
    }
    if (config.url === "/auth/change-password") return !wrongPassword && signedIn ? success() : reject(401);
    if (config.url === "/auth/me") return signedIn ? success() : reject(401);
    // Each original request expires once, even if another tab has already refreshed.
    return config._retry && signedIn ? success() : reject(401);
  } });
  installSessionRefresh(api, { onExpired: () => expired++, runExclusive: async (work) => { exclusive++; return work(); } });
  return { api, counts: () => ({ refreshed, expired, exclusive }) };
}

test("concurrent expired requests share one refresh and all retry", async () => {
  const { api, counts } = setup();
  const results = await Promise.all([api.get("/files"), api.get("/folders"), api.get("/notifications")]);
  assert.ok(results.every((result) => result.status === 200));
  assert.deepEqual(counts(), { refreshed: 1, expired: 0, exclusive: 1 });
});
test("definitively invalid refresh clears auth once and rejects every queued request", async () => {
  const { api, counts } = setup({ failure: "unauthorized" });
  const results = await Promise.allSettled([api.get("/files"), api.get("/folders")]);
  assert.ok(results.every((result) => result.status === "rejected"));
  assert.equal(counts().expired, 1);
});
test("network failures and incorrect current passwords never clear the session", async () => {
  const { api, counts } = setup({ failure: "network" });
  await assert.rejects(api.get("/files")); assert.equal(counts().expired, 0);
  const other = setup({ alreadyRefreshed: true });
  await assert.rejects(other.api.patch("/auth/change-password", {}));
  assert.equal(other.counts().refreshed, 0); assert.equal(other.counts().expired, 0);
});

test("password changes recover from an expired access cookie before retrying", async () => {
  const { api, counts } = setup({ wrongPassword: false });
  assert.equal((await api.patch("/auth/change-password", {})).status, 200);
  assert.equal(counts().refreshed, 1); assert.equal(counts().expired, 0);
});
test("a tab that already refreshed prevents redundant token rotation", async () => {
  const { api, counts } = setup({ alreadyRefreshed: true });
  assert.equal((await api.get("/files")).status, 200); assert.equal(counts().refreshed, 0);
});
test("a competing refresh conflict is retried once with the latest cookie", async () => {
  const { api, counts } = setup({ conflict: true });
  assert.equal((await api.get("/files")).status, 200);
  assert.equal(counts().refreshed, 2); assert.equal(counts().expired, 0);
});


test("a conflict with an already-rotated access cookie does not rotate again", async () => {
  const { api, counts } = setup({ conflict: true, conflictAlreadyRotated: true });
  assert.equal((await api.get("/files")).status, 200);
  assert.equal(counts().refreshed, 1); assert.equal(counts().expired, 0);
});

test("persistent conflict stops after one retry and clears local auth once", async () => {
  const { api, counts } = setup({ persistentConflict: true });
  const results = await Promise.allSettled([api.get("/files"), api.get("/folders")]);
  assert.ok(results.every((result) => result.status === "rejected" && result.reason.response.status === 409));
  assert.deepEqual(counts(), { refreshed: 2, expired: 1, exclusive: 1 });
});

test("a delayed pre-login 401 never refreshes or expires the new session", async () => {
  let release, started, expired = 0, refreshed = 0;
  const sent = new Promise(resolve => { started = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  const api = axios.create({ adapter: async config => {
    if (config.url === "/files") { started(); await gate; }
    else refreshed++;
    throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, { status: 401 });
  } });
  const beginSessionChange = installSessionRefresh(api, { onExpired: () => expired++ });
  const pending = assert.rejects(api.get("/files"));
  await sent;
  beginSessionChange();
  release(); await pending;
  assert.equal(refreshed, 0); assert.equal(expired, 0);
});

test("new-session requests do not join an old session's pending refresh", async () => {
  let release, started, refreshed = 0, expired = 0;
  const sent = new Promise(resolve => { started = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  const api = axios.create({ adapter: async config => {
    const reject = () => { throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, { status: 401 }); };
    const success = () => ({ config, status: 200, headers: {}, data: {} });
    if (config.url === "/auth/me") return reject();
    if (config.url === "/auth/refresh") {
      refreshed++;
      if (refreshed === 1) { started(); await gate; return reject(); }
      return success();
    }
    return config._retry ? success() : reject();
  } });
  const beginSessionChange = installSessionRefresh(api, { onExpired: () => expired++ });
  const old = assert.rejects(api.get("/old-account-files"));
  await sent; beginSessionChange();
  assert.equal((await api.get("/new-account-files")).status, 200);
  release(); await old;
  assert.equal(refreshed, 2); assert.equal(expired, 0);
});
