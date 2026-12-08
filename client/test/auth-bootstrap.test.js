import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { setImmediate } from "node:timers";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true });
let vite, createRoot, root, auth, api, state, http;
const flush = () => act(async () => new Promise((resolve) => setImmediate(resolve)));
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const response = (id) => ({ data: { data: { user: { id } } } });
before(async () => {
  ({ createRoot } = await import("react-dom/client"));
  vite = await createServer({ root: fileURLToPath(new URL("../", import.meta.url)), configFile: false, cacheDir: fileURLToPath(new URL("../node_modules/.vite-tests/auth-bootstrap.test", import.meta.url)), plugins: [react()], server: { middlewareMode: true, hmr: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
  auth = await vite.ssrLoadModule("/src/context/AuthContext.jsx"); api = (await vite.ssrLoadModule("/src/api/auth.api.js")).authApi;
  http = (await vite.ssrLoadModule("/src/api/axios.js")).default;
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = ""; });
after(async () => { await vite?.close(); dom.window.close(); });
function Probe() { state = auth.useAuth(); return null; }
async function mount() { const host = document.createElement("div"); document.body.append(host); root = createRoot(host); await act(async () => root.render(React.createElement(React.StrictMode, null, React.createElement(auth.AuthProvider, null, React.createElement(Probe))))); }

test("StrictMode shares one bootstrap request and settles a signed-out response", async () => {
  const original = api.getMe, read = deferred(); let calls = 0;
  api.getMe = () => { calls++; return read.promise; };
  try { await mount(); assert.equal(calls, 1); await act(async () => read.reject(new Error("Signed out"))); await flush(); assert.equal(state.user, null); assert.equal(state.isLoading, false); }
  finally { api.getMe = original; }
});

test("late bootstrap cannot overwrite an explicit sign-in", async () => {
  const originals = [api.getMe, api.login], read = deferred();
  api.getMe = () => read.promise; api.login = async () => response("new-user");
  try { await mount(); await act(async () => state.login({})); assert.equal(state.user.id, "new-user"); await act(async () => read.resolve(response("old-user"))); await flush(); assert.equal(state.user.id, "new-user"); assert.equal(state.isLoading, false); }
  finally { [api.getMe, api.login] = originals; }
});

test("late bootstrap cannot restore a signed-out user", async () => {
  const originals = [api.getMe, api.logout], read = deferred();
  api.getMe = () => read.promise; api.logout = async () => ({});
  try { await mount(); await act(async () => state.logout()); await act(async () => read.resolve(response("old-user"))); await flush(); assert.equal(state.user, null); assert.equal(state.isLoading, false); }
  finally { [api.getMe, api.logout] = originals; }
});

for (const timing of ["during", "after"]) {
  test(`an old refresh failure ${timing} login cannot discard the authenticated user`, async () => {
    const original = http.defaults.adapter;
    const refreshStarted = deferred(), oldRefresh = deferred(), loginStarted = deferred(), signIn = deferred();
    const unauthorized = config => Object.assign(new Error("Old session expired"), { config, response: { status: 401 } });
    http.defaults.adapter = async config => {
      if (config.url === "/auth/me") throw unauthorized(config);
      if (config.url === "/auth/refresh") { refreshStarted.resolve(); await oldRefresh.promise; throw unauthorized(config); }
      if (config.url === "/auth/login") { loginStarted.resolve(); await signIn.promise; return { config, status: 200, headers: {}, ...response("new-user") }; }
      throw new Error(`Unexpected request: ${config.url}`);
    };
    try {
      await mount(); await refreshStarted.promise;
      let pending;
      await act(async () => { pending = state.login({}); await loginStarted.promise; });
      if (timing === "during") await act(async () => { oldRefresh.resolve(); await flush(); });
      await act(async () => { signIn.resolve(); await pending; });
      if (timing === "after") await act(async () => { oldRefresh.resolve(); await flush(); });
      assert.equal(state.user?.id, "new-user");
      assert.equal(state.isLoading, false);
      // A genuine expiration still clears the currently authenticated session.
      await act(async () => window.dispatchEvent(new Event("vault:session-expired")));
      assert.equal(state.user, null);
    } finally { http.defaults.adapter = original; }
  });
}
