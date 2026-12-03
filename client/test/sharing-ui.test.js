import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { setImmediate } from "node:timers";
import React, { act } from "react";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, SVGElement: dom.window.SVGElement, getComputedStyle: dom.window.getComputedStyle, CustomEvent: dom.window.CustomEvent, IS_REACT_ACT_ENVIRONMENT: true });
window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
Object.defineProperty(globalThis, "navigator", { configurable: true, value: dom.window.navigator });
let vite, root, createRoot, ShareModal, SharedFileCollection, api;
const file = { id: "owned", name: "Project.pdf", mimeType: "application/pdf", size: 100, isPublic: true, shareToken: "sample-token" };
const originals = {};
const flush = () => act(async () => new Promise((resolve) => setImmediate(resolve)));
const button = (text) => [...document.querySelectorAll("button")].find((node) => node.textContent.trim() === text);
const click = (node) => act(async () => node.click());
before(async () => {
  ({ createRoot } = await import("react-dom/client"));
  vite = await createServer({ root: fileURLToPath(new URL("../", import.meta.url)), configFile: false, cacheDir: fileURLToPath(new URL("../node_modules/.vite-tests/sharing-ui.test", import.meta.url)), plugins: [react()], server: { middlewareMode: true, hmr: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
  ShareModal = (await vite.ssrLoadModule("/src/components/file/ShareModal.jsx")).default;
  SharedFileCollection = (await vite.ssrLoadModule("/src/components/management/SharedFileCollection.jsx")).default;
  api = (await vite.ssrLoadModule("/src/api/files.api.js")).filesApi;
  for (const key of ["getSharedUsers", "shareWithUser", "unshareWithUser", "revokeShareLink"]) originals[key] = api[key];
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = ""; Object.assign(api, originals); });
after(async () => { await vite?.close(); dom.window.close(); if (navigatorDescriptor) Object.defineProperty(globalThis, "navigator", navigatorDescriptor); });
async function mount(element) { const host = document.createElement("div"); document.body.append(host); root = createRoot(host); await act(async () => root.render(element)); }

test("failed clipboard copy stays an error instead of claiming a copied link", async () => {
  api.getSharedUsers = async () => ({ data: { data: { sharedUsers: [] } } });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Denied"); } } });
  await mount(React.createElement(ShareModal, { isOpen: true, file, onClose() {} })); await flush();
  await click(button("Copy link")); await flush();
  assert.match(document.querySelector('[role="alert"]').textContent, /copy manually/);
  assert.doesNotMatch(document.body.textContent, /Link copied/);
});

test("failed account grant preserves input and prevents duplicate requests", async () => {
  api.getSharedUsers = async () => ({ data: { data: { sharedUsers: [] } } });
  let reject, calls = 0;
  api.shareWithUser = () => { calls++; return new Promise((_resolve, no) => { reject = no; }); };
  await mount(React.createElement(ShareModal, { isOpen: true, file, onClose() {} })); await flush();
  await click(button("Share with account"));
  const input = [...document.querySelectorAll("input")].find((node) => node.getAttribute("placeholder") === "name@example.com");
  await act(async () => { const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; setter.call(input, "person@example.test"); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
  const form = input.closest("form");
  await act(async () => { form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); });
  assert.equal(calls, 1);
  await act(async () => reject(new Error("Account not found"))); await flush();
  assert.equal(input.value, "person@example.test"); assert.match(document.body.textContent, /Account not found/);
});

test("public-link removal is confirmed and preserves separate account access", async () => {
  api.getSharedUsers = async () => ({ data: { data: { sharedUsers: [{ userId: "recipient", username: "Rohan", email: "rohan@example.test" }] } } });
  let revoked = 0, update;
  api.revokeShareLink = async () => { revoked++; };
  await mount(React.createElement(ShareModal, { isOpen: true, file, onClose() {}, onShareUpdate(value) { update = value; } })); await flush();
  await click(button("Remove link")); assert.equal(revoked, 0);
  const confirm = [...document.querySelectorAll('[role="dialog"]')].find((node) => node.getAttribute("aria-label") === "Remove public link?");
  assert.ok(confirm); assert.match(confirm.textContent, /Account shares remain available/);
  await click([...confirm.querySelectorAll("button")].find((node) => node.textContent === "Remove link")); await flush();
  assert.equal(revoked, 1); assert.equal(update.isPublic, false); assert.equal(update.shareToken, null);
  assert.match(document.body.textContent, /Account access is unchanged/);
});

test("incoming collections expose reading actions without owner sharing or favourites", async () => {
  await mount(React.createElement(SharedFileCollection, { files: [{ ...file, user: { username: "Owner" } }], incoming: true, onOpen() {}, onError() {} }));
  assert.ok(button("Open")); assert.equal(button("Manage access"), undefined);
  assert.equal(document.querySelector('[aria-label*="favourites"]'), null);
  assert.match(document.body.textContent, /From Owner/);
});


test("failed link revocation remains visible inside its active confirmation dialog", async () => {
  api.getSharedUsers=async()=>({data:{data:{sharedUsers:[]}}});
  api.revokeShareLink=async()=>{throw new Error("Revocation unavailable");};
  await mount(React.createElement(ShareModal,{isOpen:true,file,onClose(){}}));await flush();
  await click(button("Remove link"));
  const confirmation=[...document.querySelectorAll('[role="dialog"]')].find(node=>node.getAttribute('aria-label')==='Remove public link?');
  await click([...confirmation.querySelectorAll('button')].find(node=>node.textContent.trim()==='Remove link'));await flush();
  assert.match(confirmation.querySelector('[role="alert"]').textContent,/Revocation unavailable/);
  assert.match(document.querySelector('input[readonly]').value,/sample-token/);
});
