import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { setImmediate } from "node:timers";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
let vite, createRoot, root, files, folders, search, filesApi, foldersApi;
const flush = () => act(async () => new Promise((resolve) => setImmediate(resolve)));
before(async () => {
  ({ createRoot } = await import("react-dom/client"));
  vite = await createServer({ root: fileURLToPath(new URL("../", import.meta.url)), configFile: false, cacheDir: fileURLToPath(new URL("../node_modules/.vite-tests/favourite-queries.test", import.meta.url)), plugins: [react()], server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
  [files, folders, search, filesApi, foldersApi] = await Promise.all(["hooks/useFiles.js", "hooks/useFolders.js", "context/SearchContext.jsx", "api/files.api.js", "api/folders.api.js"].map((path) => vite.ssrLoadModule(`/src/${path}`)));
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = ""; });
after(async () => { await vite?.close(); dom.window.close(); });
async function mount(child) { const host = document.createElement("div"); document.body.append(host); root = createRoot(host); await act(async () => root.render(child)); }

test("favourite file queries span owned folders, combine API filters and reset the page", async () => {
  const original = filesApi.filesApi.list, calls = []; let state;
  filesApi.filesApi.list = async (folder, params) => { calls.push({ folder, ...params }); return { data: { data: { files: [{ id: "one", isFavourite: true }], pagination: { totalCount: 60, totalPages: 3, page: params.page, limit: params.limit } } } }; };
  function Probe({ type }) { state = files.useFiles(null, { favourite: true, filters: { type, sharing: "private" } }); return null; }
  const tree = (type) => React.createElement(search.SearchProvider, null, React.createElement(Probe, { type }));
  try {
    await mount(tree("pdf")); await flush();
    assert.equal(calls.at(-1).folder, null); assert.equal(calls.at(-1).favourite, "true"); assert.equal(calls.at(-1).type, "pdf"); assert.equal(calls.at(-1).sharing, "private");
    await act(async () => state.setPage(2)); await flush(); assert.equal(calls.at(-1).page, 2);
    await act(async () => root.render(tree("image"))); await flush(); assert.equal(calls.at(-1).page, 1); assert.equal(calls.at(-1).type, "image");
  } finally { filesApi.filesApi.list = original; }
});
test("favourite folders have their own bounded query and page controls", async () => {
  const original = foldersApi.foldersApi.list, calls = []; let state;
  foldersApi.foldersApi.list = async (parent, options) => { calls.push({ parent, ...options.params }); return { data: { data: { folders: [{ id: `folder-${options.params.page}`, name: "Research", isFavourite: true }], pagination: { totalCount: 25, totalPages: 3, page: options.params.page, limit: 12 } } } }; };
  function Probe() { state = folders.useFolders(null, { favourite: true }); return null; }
  try {
    await mount(React.createElement(search.SearchProvider, null, React.createElement(Probe))); await flush();
    assert.equal(calls.at(-1).parent, null); assert.equal(calls.at(-1).favourite, "true"); assert.equal(calls.at(-1).limit, 12); assert.equal(state.pagination.totalCount, 25);
    await act(async () => state.setPage(2)); await flush(); assert.equal(calls.at(-1).page, 2); assert.equal(state.folders[0].id, "folder-2");
    await act(async () => state.removeFolderFromState("folder-2")); assert.equal(state.folders.length, 0); assert.equal(state.pagination.totalCount, 24);
  } finally { foldersApi.foldersApi.list = original; }
});


test("large-file view queries every owned folder with a real size threshold and size sort", async () => {
  const original=filesApi.filesApi.list;let call;
  filesApi.filesApi.list=async(folder,params)=>{call={folder,...params};return {data:{data:{files:[],pagination:{totalCount:0,totalPages:1}}}};};
  function Probe(){files.useFiles(null,{allFolders:true,initialSortBy:"size",filters:{minSize:10485761}});return null;}
  try{await mount(React.createElement(search.SearchProvider,null,React.createElement(Probe)));await flush();assert.equal(call.folder,null);assert.equal(call.minSize,10485761);assert.equal(call.sortBy,"size");assert.equal(call.sortOrder,"desc");}
  finally{filesApi.filesApi.list=original;}
});
