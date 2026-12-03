import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { setImmediate } from "node:timers";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, getComputedStyle: dom.window.getComputedStyle, CustomEvent: dom.window.CustomEvent, IS_REACT_ACT_ENVIRONMENT: true });
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
let vite, createRoot, root, modules = {};
const flush = () => act(async () => new Promise((resolve) => setImmediate(resolve)));
before(async () => {
  ({ createRoot } = await import("react-dom/client"));
  vite = await createServer({ root: fileURLToPath(new URL("../", import.meta.url)), configFile: false, cacheDir: fileURLToPath(new URL("../node_modules/.vite-tests/account-notifications.test", import.meta.url)), plugins: [react()], server: { middlewareMode: true, hmr: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
  for (const [key, path] of Object.entries({ profile: "pages/ProfilePage.jsx", notifications: "components/layout/NotificationDropdown.jsx", auth: "context/AuthContext.jsx", uploads: "context/UploadContext.jsx", toast: "components/ui/Toast.jsx", authApi: "api/auth.api.js", filesApi: "api/files.api.js", notificationsApi: "api/notifications.api.js" })) modules[key] = await vite.ssrLoadModule(`/src/${path}`);
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = ""; });
after(async () => { await vite?.close(); dom.window.close(); });
const el = React.createElement;
async function mount(component, account = false) {
  const host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  const content = account ? el(modules.auth.AuthProvider, null, el(modules.uploads.UploadProvider, null, component)) : component;
  await act(async () => root.render(el(MemoryRouter, null, el(modules.toast.ToastProvider, null, content)))); await flush();
}
const click = async (button) => { assert.ok(button); await act(async () => button.click()); await flush(); };
const button = (text) => [...document.querySelectorAll("button")].find((node) => node.textContent.trim() === text);

test("Google-only account exposes set-password and keeps username input after server failure", async () => {
  const authApi = modules.authApi.authApi, filesApi = modules.filesApi.filesApi;
  const originals = [authApi.getMe, authApi.updateProfile, filesApi.getStorageStats];
  authApi.getMe = async () => ({ data: { data: { user: { id: "owner", username: "owner", email: "owner@example.test", hasPassword: false } } } });
  authApi.updateProfile = async () => { throw new Error("Offline"); };
  filesApi.getStorageStats = async () => ({ data: { data: { totalBytes: 0, totalQuotaBytes: 1024 ** 3 } } });
  try {
    await mount(el(modules.profile.default), true);
    assert.equal(document.querySelector("#current-password"), null);
    assert.ok(button("Set password"));
    const input = document.querySelector("#username-input");
    await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, "new_name"); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
    await act(async () => input.closest("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }))); await flush();
    assert.equal(input.value, "new_name"); assert.match(document.body.textContent, /Couldn’t save your username/);
  } finally { [authApi.getMe, authApi.updateProfile, filesApi.getStorageStats] = originals; }
});

test("notification mutations expose errors rather than falsely clearing unread state", async () => {
  const api = modules.notificationsApi.notificationsApi;
  const originals = [api.getNotifications, api.markAllAsRead];
  api.getNotifications = async () => ({ data: { data: { notifications: [{ id: "one", title: "New share", message: "A file was shared", type: "FILE_SHARED", isRead: false }], unreadCount: 1 } } });
  api.markAllAsRead = async () => { throw new Error("Offline"); };
  try { await mount(el(modules.notifications.default)); await click(document.querySelector('[aria-label="Notifications, 1 unread"]')); await click(button("Mark all read")); assert.match(document.body.textContent, /Couldn’t update this notification/); assert.ok(document.querySelector('[aria-label="Notifications, 1 unread"]')); }
  finally { [api.getNotifications, api.markAllAsRead] = originals; }
});

test("closing notifications suppresses a late file preview", async () => {
  const api = modules.notificationsApi.notificationsApi, files = modules.filesApi.filesApi;
  const originals = [api.getNotifications, files.getById]; let resolve;
  api.getNotifications = async () => ({ data: { data: { notifications: [{ id: "one", title: "New share", message: "A file was shared", type: "FILE_SHARED", fileId: "file", isRead: true }], unreadCount: 0 } } });
  files.getById = () => new Promise((done) => { resolve = done; });
  try {
    await mount(el(modules.notifications.default)); await click(document.querySelector('[aria-label="Notifications"]'));
    await click(document.querySelector('[aria-label="New share"]')); await click(document.querySelector('[aria-label="Close notifications"]'));
    await act(async () => resolve({ data: { data: { file: { id: "file", name: "private.pdf", url: "/content" } } } })); await flush();
    assert.equal(document.querySelector('[role="dialog"]'), null);
  } finally { [api.getNotifications, files.getById] = originals; }
});
