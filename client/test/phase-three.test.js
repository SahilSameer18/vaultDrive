import { MemoryRouter } from "react-router-dom";
import { setImmediate } from "node:timers";
import { before, after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

let vite, createRoot, modules = {}, root, host;
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost:5173' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement,
  CustomEvent: dom.window.CustomEvent, getComputedStyle: dom.window.getComputedStyle, IS_REACT_ACT_ENVIRONMENT: true });
window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
const originalFetch = globalThis.fetch;
const deferred = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; };
const response = (files = [], pages = 1) => ({ data: { data: { files, pagination: { totalPages: pages, totalCount: files.length, page: 1, limit: 20 } } } });
const flush = async () => act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
async function mount(component) {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => { root.render(component); });
}
const load = (path) => vite.ssrLoadModule(`/src/${path}`);
before(async () => {
  ({ createRoot } = await import('react-dom/client'));
  vite = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), configFile: false, cacheDir: fileURLToPath(new URL("../node_modules/.vite-tests/phase-three.test", import.meta.url)), plugins: [react()],
    server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  for (const [name, path] of Object.entries({ request: 'hooks/useLatestRequest.js', files: 'hooks/useFiles.js', folders: 'hooks/useFolders.js',
    uploads: 'context/UploadContext.jsx', search: 'context/SearchContext.jsx', filesApi: 'api/files.api.js', foldersApi: 'api/folders.api.js', queue: 'utils/uploadQueue.js',
    content: 'utils/content.js', download: 'utils/download.js', dialog: 'components/folder/CreateFolderModal.jsx', upload: 'components/file/UploadModal.jsx',
    drop: 'components/file/DropzoneOverlay.jsx', preview: 'components/file/FilePreviewModal.jsx', share: 'components/file/ShareModal.jsx',
    pagination: 'components/ui/PaginationControls.jsx', errors: 'utils/apiError.js', dashboard: 'pages/DashboardPage.jsx', storage: 'pages/StoragePage.jsx', auth: 'context/AuthContext.jsx', toast: 'components/ui/Toast.jsx', authApi: 'api/auth.api.js', layout: 'app.layout.jsx', menu: 'components/file/FileSortDropdown.jsx' })) modules[name] = await load(path);
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root=null; document.body.innerHTML=''; globalThis.fetch=originalFetch; });
after(async () => { await vite?.close(); dom.window.close(); });

test('obsolete responses and failures cannot overwrite current data or loading state', async () => {
  let state; function Probe() { state=modules.request.useLatestRequest(); return null; }
  await mount(React.createElement(Probe));
  const older=deferred(), newer=deferred(); let value;
  await act(async () => { state.run(() => older.promise, (data) => { value=data; }); state.run(() => newer.promise, (data) => { value=data; }); });
  await act(async () => older.reject(new Error('stale failure'))); assert.equal(state.loading,true); assert.equal(state.error,null);
  await act(async () => newer.resolve('new')); assert.equal(value,'new'); assert.equal(state.loading,false);
});

test('file navigation rejects late results; page size resets and deletion clamps the last page', async () => {
  const api=modules.filesApi.filesApi, original=api.list; let state, calls=[]; const old=deferred();
  api.list=async (folder, params) => { calls.push({folder,...params}); if(folder==='old') return old.promise; return response([{id:folder}], params.page===3 ? 2 : 5); };
  function Probe({folder}) { state=modules.files.useFiles(folder); return null; }
  const tree=(folder)=>React.createElement(modules.search.SearchProvider,null,React.createElement(Probe,{folder}));
  try {
    await mount(tree('old')); await act(async () => root.render(tree('new'))); await flush();
    await act(async () => old.resolve(response([{id:'stale'}]))); assert.equal(state.files[0].id,'new');
    await act(async () => state.setPage(3)); await flush(); assert.equal(state.page,2);
    await act(async () => state.setLimit(100)); await flush(); assert.equal(state.page,1); assert.equal(calls.at(-1).limit,100);
  } finally { api.list=original; }
});

test('folder navigation ignores obsolete responses and exposes retryable errors', async () => {
  const api=modules.foldersApi.foldersApi, original=api.getById; const old=deferred(); let state;
  api.getById=async(id)=>id==='old' ? old.promise : Promise.reject(new Error('Folder unavailable'));
  function Probe({folder}) { state=modules.folders.useFolders(folder); return null; }
  const tree=(folder)=>React.createElement(modules.search.SearchProvider,null,React.createElement(Probe,{folder}));
  try { await mount(tree('old')); await act(async()=>root.render(tree('new'))); await flush();
    await act(async()=>old.resolve({data:{data:{folder:{children:[{id:'stale'}]}}}}));
    assert.match(state.error,/unavailable/); assert.deepEqual(state.folders,[]);
    api.getById=async()=>({data:{data:{folder:{children:[{id:'current',name:'Current'}],breadcrumbs:[]}}}});
    await act(async()=>state.fetchFolders()); assert.equal(state.folders[0].id,'current');
  } finally { api.getById=original; }
});

test('cancel-all settles waiting work and invokes batch completion exactly once', async () => {
  const api=modules.filesApi.filesApi, original=api.uploadDirectToCloudinary; const pending=[]; let completed=0, summary;
  api.uploadDirectToCloudinary=async()=>{const item=deferred();pending.push(item);return item.promise;};
  try {
    const items=modules.queue.createQueueItems(Array.from({length:5},(_,i)=>({name:`${i}.txt`,size:1})));
    const control=modules.queue.processUploadBatch(items,null,{onBatchComplete:(value)=>{completed++;summary=value;}});
    assert.equal(pending.length,2); control.cancelAll(); control.cancelAll();
    pending.forEach((item)=>item.reject(new Error('cancelled'))); await flush();
    assert.equal(completed,1); assert.equal(summary.cancelled,5); control.cancelAll(); assert.equal(completed,1);
  } finally { api.uploadDirectToCloudinary=original; }
});

test('a confirmation that wins cancellation remains completed and reconcilable', async () => {
  const api=modules.filesApi.filesApi, original=api.uploadDirectToCloudinary, pending=deferred(); let summary;
  api.uploadDirectToCloudinary=()=>pending.promise;
  try {
    const items=modules.queue.createQueueItems([{name:'saved.txt',size:1}]);
    const control=modules.queue.processUploadBatch(items,null,{onBatchComplete:(value)=>{summary=value;}});
    control.cancelAll(); pending.resolve({data:{data:{file:{id:'saved'}}}}); await flush();
    assert.equal(summary.completed,1); assert.equal(summary.cancelled,0); assert.equal(items[0].result.file.id,'saved');
  } finally { api.uploadDirectToCloudinary=original; }
});

test('text previews cancel oversized upstream reads at the byte cap', async () => {
  let cancelled=false, range;
  globalThis.fetch=async(url,options)=>{range=options.headers.Range; return new Response(new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(20000).fill(65)); }, cancel(){cancelled=true;}
  }));};
  const text=await modules.content.readTextPreview('http://localhost/content');
  assert.equal(range,'bytes=0-9999'); assert.equal(text.split('\n')[0].length,10000); assert.equal(cancelled,true);
});

test('native downloads refresh expired tickets once per attempt and never buffer a blob', async () => {
  let calls=0, refreshes=0; const clicked=[];
  const click=window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click=function(){clicked.push(this.href);};
  globalThis.fetch=async(url,options)=>{assert.equal(options.method,'HEAD'); calls++; return new Response(null,{status:url.includes('fresh')?200:401});};
  try {
    for(let i=0;i<2;i++) await modules.download.handleFileDownload('http://localhost/content?access=old','file',{refreshUrl:async()=>{refreshes++;return 'http://localhost/content?access=fresh';}});
    assert.equal(calls,4); assert.equal(refreshes,2); assert.equal(clicked.length,2); assert.match(clicked[0],/action=download/);
  } finally {window.HTMLAnchorElement.prototype.click=click;}
});

test('dialogs expose semantics, trap focus, close with Escape, and restore the trigger', async () => {
  const trigger=document.createElement('button'); trigger.textContent='Open';document.body.append(trigger);trigger.focus(); let closed=0;
  const tree=(open)=>React.createElement(modules.dialog.default,{isOpen:open,onClose:()=>{closed++;},onCreateFolder:async()=>{}});
  await mount(tree(true)); const dialog=document.querySelector('[role=dialog]'); assert.ok(dialog);assert.equal(dialog.getAttribute('aria-modal'),'true');
  const buttons=[...dialog.querySelectorAll('button')]; buttons.at(-1).focus();
  await act(async()=>document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true})));
  assert.ok(dialog.contains(document.activeElement)); assert.notEqual(document.activeElement,buttons.at(-1));
  await act(async()=>document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))); assert.equal(closed,1);
  await act(async()=>root.render(tree(false))); assert.equal(document.activeElement,trigger);
  const label=dialog.querySelector('label'); assert.equal(label.control?.tagName,'INPUT');
});

test('modal file drops queue once and cannot reach the background uploader', async () => {
  let background=0;
  const auth=modules.authApi.authApi, original=auth.getMe;
  auth.getMe=async()=>({data:{data:{user:{id:'upload-owner',username:'Owner'}}}});
  try {
    await mount(React.createElement(modules.auth.AuthProvider,null,React.createElement(modules.uploads.UploadProvider,null,React.createElement(React.Fragment,null,React.createElement(modules.drop.default,{onFileDropped:()=>background++}),React.createElement(modules.upload.default,{isOpen:true,onClose:()=>{}})))));
    const zone=document.querySelector('[aria-label="Choose files to upload"]');const event=new window.Event('drop',{bubbles:true,cancelable:true});
    Object.defineProperty(event,'dataTransfer',{value:{files:[{name:'local.txt',size:5},{name:'second.txt',size:5}],types:['Files']}});
    await act(async()=>zone.dispatchEvent(event)); assert.equal(background,0); assert.match(document.body.textContent,/local.txt/);
    const second=document.querySelectorAll('[role=listitem]')[1];
    await act(async()=>second.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowUp',altKey:true,bubbles:true,cancelable:true})));
    assert.match(document.querySelector('[role=listitem]').getAttribute('aria-label'),/^second.txt/);
  } finally { auth.getMe=original; }
});

test('closed previews render safely and Office documents never contact external viewers', async () => {
  globalThis.fetch=async()=>assert.fail('An unsupported Office preview must not request an external viewer');
  await mount(React.createElement(modules.preview.default,{isOpen:false,file:null,onClose:()=>{}}));assert.equal(document.querySelector('[role=dialog]'),null);
  await act(async()=>root.render(React.createElement(modules.preview.default,{isOpen:true,file:{id:'doc',name:'report.docx',url:'http://localhost/content'},onClose:()=>{}})));
  assert.equal(document.querySelector('iframe'),null);assert.ok([...document.querySelectorAll('button')].some(button=>button.textContent.includes('Download file')));
});

test('permission failures are shown as errors rather than a successful empty access list', async () => {
  const api=modules.filesApi.filesApi, original=api.getSharedUsers; api.getSharedUsers=async()=>{throw new Error('Permissions unavailable');};
  try { await mount(React.createElement(modules.share.default,{isOpen:true,file:{id:'doc',name:'Report'},onClose:()=>{}}));await flush();
    assert.match(document.querySelector('[role=alert]').textContent,/Permissions unavailable/);assert.doesNotMatch(document.body.textContent,/Not shared with anyone/);
  } finally {api.getSharedUsers=original;}
});

test('one-page results still expose the page-size control and backend string errors stay readable', async () => {
  await mount(React.createElement(modules.pagination.default,{page:1,limit:100,totalCount:20,totalPages:1,onPageChange:()=>{},onLimitChange:()=>{}}));
  assert.ok(document.querySelector('[role="combobox"][aria-label="Files per page"]'));
  assert.equal(modules.errors.apiErrorMessage({response:{data:{errors:['email: Invalid email']}}}),'email: Invalid email');
});


test('dashboard failures expose retry rather than empty-vault messaging and invalidate once', async () => {
  const api=modules.filesApi.filesApi, folders=modules.foldersApi.foldersApi, auth=modules.authApi.authApi;
  const original={list:api.list,folders:folders.list,me:auth.getMe};let fail=true, calls=0;
  api.list=async()=>{calls++;if(fail)throw new Error('Files unavailable');return response([{id:'current',name:'Current.txt',size:1}]);};
  folders.list=async()=>({data:{data:{folders:[]}}});auth.getMe=async()=>({data:{data:{user:{id:'u',username:'User'}}}});
  const wrap=(child)=>React.createElement(MemoryRouter,null,React.createElement(modules.auth.AuthProvider,null,React.createElement(modules.uploads.UploadProvider,null,React.createElement(modules.search.SearchProvider,null,React.createElement(modules.toast.ToastProvider,null,child)))));
  try {
    await mount(wrap(React.createElement(modules.dashboard.default)));await flush();
    assert.match(document.querySelector('[role=alert]').textContent,/Files unavailable/);assert.doesNotMatch(document.body.textContent,/Your Vault is Empty/);
    fail=false;await act(async()=>document.querySelector('[role=alert] button').click());await flush();assert.match(document.body.textContent,/Current.txt/);
    const before=calls;await act(async()=>window.dispatchEvent(new CustomEvent('vault:files-changed')));await flush();assert.equal(calls-before,1);
    const card=document.querySelector('[role=group][aria-label="Current.txt"]');
    await act(async()=>card.dispatchEvent(new window.KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true})));assert.match(document.body.textContent,/1 selected/);
    await act(async()=>window.dispatchEvent(new CustomEvent('vault:files-changed')));await flush();assert.equal(document.querySelector('[aria-label="Batch actions toolbar"]'),null);
  } finally {api.list=original.list;folders.list=original.folders;auth.getMe=original.me;}
});

test('storage failures cannot masquerade as zero usage and retry recovers', async () => {
  const api=modules.filesApi.filesApi, auth=modules.authApi.authApi, old=api.getStorageStats, me=auth.getMe;
  api.getStorageStats=async()=>{throw new Error('Storage unavailable');};auth.getMe=async()=>({data:{data:{user:{id:'u'}}}});
  try {
    await mount(React.createElement(MemoryRouter,null,React.createElement(modules.auth.AuthProvider,null,React.createElement(modules.storage.default))));await flush();
    assert.match(document.querySelector('[role=alert]').textContent,/Storage unavailable/);assert.doesNotMatch(document.body.textContent,/Free Space/);
    api.getStorageStats=async()=>({data:{data:{totalBytes:1024,totalQuotaBytes:1073741824,categories:{doc:{bytes:1024,count:1},image:{bytes:0,count:0},media:{bytes:0,count:0},archive:{bytes:0,count:0}}}}});
    await act(async()=>document.querySelector('[role=alert] button').click());await flush();assert.equal(document.querySelector('[role=alert]'),null);assert.match(document.body.textContent,/1.0 KB|1 KB/);
  } finally {api.getStorageStats=old;auth.getMe=me;}
});

test('sort options support arrow navigation and Escape restores the trigger', async () => {
  await mount(React.createElement(modules.menu.default,{sortBy:'createdAt',sortOrder:'desc',onChangeSort:()=>{}}));
  const trigger=document.querySelector('button');await act(async()=>trigger.click());const first=document.activeElement;
  await act(async()=>first.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true})));assert.notEqual(document.activeElement,first);
  await act(async()=>document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(document.activeElement,trigger);assert.equal(trigger.getAttribute('aria-expanded'),'false');
});


test('late progress after cancellation cannot change terminal counts or publish progress', async () => {
  const api=modules.filesApi.filesApi, original=api.uploadDirectToCloudinary, pending=deferred();let progress, updates=0, summary;
  api.uploadDirectToCloudinary=(file,folder,callback)=>{progress=callback;return pending.promise;};
  try {
    const items=modules.queue.createQueueItems([{name:'cancelled.txt',size:1}]);
    const control=modules.queue.processUploadBatch(items,null,{onUpdateItem:()=>updates++,onBatchComplete:(value)=>{summary=value;}});
    control.cancelAll();const before=updates;progress({percent:90});assert.equal(updates,before);
    pending.reject(new Error('cancelled'));await flush();assert.equal(summary.cancelled,1);assert.equal(summary.completed,0);
  } finally {api.uploadDirectToCloudinary=original;}
});


test('failed HEAD previews preserve the storage error instead of claiming ticket expiry', async () => {
  const calls = [];
  globalThis.fetch = async (_url, options) => {
    calls.push(options.method);
    if (options.method === 'HEAD') return new Response(null, { status: 503 });
    assert.equal(new Headers(options.headers).get('Range'), 'bytes=0-0');
    return new Response(JSON.stringify({ message: 'This file needs the storage protection migration before it can be viewed' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  };
  await assert.rejects(modules.content.fetchContent('http://localhost/content', { method: 'HEAD' }), /storage protection migration/);
  assert.deepEqual(calls, ['HEAD', 'GET']);
});
