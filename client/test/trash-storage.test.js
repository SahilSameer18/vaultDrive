import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { storagePresentation } from "../src/utils/storagePresentation.js";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, SVGElement: dom.window.SVGElement, getComputedStyle: dom.window.getComputedStyle, CustomEvent: dom.window.CustomEvent, IS_REACT_ACT_ENVIRONMENT: true });
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
let vite, createRoot, root, TrashPage, trashApi;
const flush = () => act(async () => { await setImmediate(); });
before(async () => {
  ({ createRoot } = await import("react-dom/client"));
  vite = await createServer({ root: fileURLToPath(new URL("../", import.meta.url)), configFile: false, cacheDir: fileURLToPath(new URL("../node_modules/.vite-tests/trash-storage.test", import.meta.url)), plugins: [react()], server: { middlewareMode: true, hmr: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
  ({ default: TrashPage } = await vite.ssrLoadModule("/src/pages/TrashPage.jsx"));
  ({ trashApi } = await vite.ssrLoadModule("/src/api/trash.api.js"));
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = ""; });
after(async () => { await vite?.close(); dom.window.close(); });
async function mount() { const host = document.createElement("div"); document.body.append(host); root = createRoot(host); await act(async () => root.render(React.createElement(MemoryRouter, null, React.createElement(TrashPage)))); await flush(); }
const result = (files) => ({ data: { data: { files, folders: [], totalTrashedItems: files.length, totalTrashedBytes: 100 } } });
const item = (id, extra = {}) => ({ id, name: `${id}.pdf`, mimeType: "application/pdf", size: 100, deletedAt: "2026-12-04T00:00:00Z", ...extra });

test("storage totals remain authoritative when categories are incomplete or quota is exceeded", () => {
  const summary = storagePresentation({ totalBytes: 120, totalQuotaBytes: 100, categories: { image: { bytes: 20 } } });
  assert.equal(summary.used, 120); assert.equal(summary.free, 0); assert.equal(summary.percent, 120); assert.equal(summary.over, 20); assert.equal(summary.unclassified, 100);
  assert.equal(storagePresentation({ totalBytes: 0 }).percent, 0);
});

test("pending purge is not recoverable and successful root restore states its destination", async () => {
  const original = { ...trashApi }; let restored = 0;
  trashApi.list = async () => result([item("pending", { purgeRequestedAt: "2026-12-04T00:00:00Z" }), item("ready")]);
  trashApi.restore = async (id) => { assert.equal(id, "ready"); restored++; return { data: { data: { restoredTo: "root" } } }; };
  try {
    await mount();
    const rows = [...document.querySelectorAll(".vd-trash-row")];
    assert.equal([...rows[0].querySelectorAll("button")].find((button) => button.textContent === "Restore").disabled, true);
    const restore = [...rows[1].querySelectorAll("button")].find((button) => button.textContent === "Restore");
    await act(async () => restore.click()); await flush();
    assert.equal(restored, 1); assert.match(document.querySelector('[role="status"]').textContent, /restored to My files/);
  } finally { Object.assign(trashApi, original); }
});

test("partial provider failure keeps the permanent-delete dialog open with retry information", async () => {
  const original = { ...trashApi };
  trashApi.list = async () => result([item("kept")]);
  trashApi.deletePermanently = async () => { throw { response: { data: { data: { purgedFiles: 1, failedFiles: 1 }, message: "Partial deletion" } } }; };
  try {
    await mount();
    await act(async () => [...document.querySelectorAll(".vd-trash-row button")].find((button) => button.textContent === "Permanently delete").click());
    const dialog = document.querySelector('[role="dialog"]'); assert.ok(dialog);
    await act(async () => [...dialog.querySelectorAll("button")].find((button) => button.textContent === "Permanently delete").click()); await flush();
    assert.ok(document.querySelector('[role="dialog"]'));
    assert.match(document.querySelector('[role="dialog"]').textContent, /1 could not be deleted/);
    assert.match(document.querySelector('[role="dialog"]').textContent, /still use storage/);
  } finally { Object.assign(trashApi, original); }
});

test("failed Trash reads expose Retry instead of claiming the collection is empty", async () => {
  const original = trashApi.list; trashApi.list = async () => { throw new Error("Connection interrupted"); };
  try { await mount(); assert.match(document.body.textContent, /Connection interrupted/); assert.doesNotMatch(document.body.textContent, /Your Trash is empty/); }
  finally { trashApi.list = original; }
});
