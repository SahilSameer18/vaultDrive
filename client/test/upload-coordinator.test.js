import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { createUploadCoordinator } from "../src/utils/uploadCoordinator.js";
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const file = (name = "notes.txt") => ({ name, size: 100 });

test("one pool bounds workers across batches and retains each destination", async () => {
  const calls = [];
  const store = createUploadCoordinator({ upload: (file, folder) => { const done = deferred(); calls.push({ file, folder, done }); return done.promise; } });
  store.admit([file("a"), file("b")], "first", "First");
  store.admit([file("c")], "second", "Second");
  assert.equal(calls.length, 2);
  calls[0].done.resolve({}); await setImmediate();
  assert.equal(calls.length, 3); assert.equal(calls[2].folder, "second");
  assert.equal(store.getSnapshot().items[0].folderLabel, "First");
  calls[1].done.resolve({}); calls[2].done.resolve({}); await setImmediate();
  assert.equal(store.getSnapshot().unsettled, 0); store.dispose();
});

test("admission rejects oversize/zero-byte files and caps failed unfinished work", async () => {
  const store = createUploadCoordinator({ upload: async () => { throw new Error("Offline"); } });
  assert.match(store.admit([{ name: "empty", size: 0 }]).error, /larger than 0/);
  assert.match(store.admit([{ name: "large", size: 104857601 }]).error, /100 MiB/);
  store.admit(Array.from({ length: 10 }, (_, i) => file(String(i)))); await setImmediate();
  assert.equal(store.getSnapshot().unsettled, 10);
  assert.match(store.admit([file()]).error, /10 unfinished/);
  store.remove(store.getSnapshot().items[0].id); assert.equal(store.admit([file()]).count, 1); store.dispose();
});

test("lost confirmation retries the same payload without reuploading", async () => {
  const payload = { publicId: "original-asset", folderId: "work" }; let uploads = 0, checks = 0;
  const store = createUploadCoordinator({ upload: async (_file, _folder, _progress, _signal, lifecycle) => { uploads++; lifecycle.onConfirmation(payload); lifecycle.onPhase("CONFIRMING"); throw new Error("Response lost"); }, confirm: async (value) => { checks++; assert.deepEqual(value, payload); return {}; } });
  store.admit([file()], "work", "Work"); await setImmediate();
  assert.equal(store.getSnapshot().items[0].status, "UNCERTAIN");
  store.retry(store.getSnapshot().items[0].id); await setImmediate();
  assert.equal(uploads, 1); assert.equal(checks, 1); assert.equal(store.getSnapshot().items[0].status, "SAVED"); store.dispose();
});

test("cancellation cannot roll back an in-flight confirmed save", async () => {
  const done = deferred(); let signal;
  const store = createUploadCoordinator({ upload: (_file, _folder, _progress, uploadSignal, lifecycle) => { signal = uploadSignal; lifecycle.onConfirmation({ publicId: "saved" }); lifecycle.onPhase("CONFIRMING"); return done.promise; } });
  store.admit([file()]); const id = store.getSnapshot().items[0].id; store.cancel(id);
  assert.equal(signal.aborted, false); assert.equal(store.getSnapshot().items[0].status, "CONFIRMING");
  done.resolve({}); await setImmediate();
  assert.equal(store.getSnapshot().items[0].status, "SAVED"); assert.match(store.getSnapshot().items[0].error, /Saved before cancellation/); store.dispose();
});

test("session disposal aborts transfers and suppresses late results", async () => {
  const done = deferred(); let signal, saved = 0;
  const store = createUploadCoordinator({ upload: (_file, _folder, _progress, value) => { signal = value; return done.promise; }, onSaved: () => saved++ });
  store.admit([file()]); store.dispose(); assert.equal(signal.aborted, true);
  done.resolve({}); await setImmediate(); assert.equal(saved, 0); assert.equal(store.getSnapshot().items.length, 0); assert.match(store.admit([file()]).error, /Sign in/);
});

test("saved status survives notification errors and finished items release admission slots", async () => {
  const store = createUploadCoordinator({ upload: async () => ({}), onSaved: () => { throw new Error("Notification failed"); } });
  store.admit([file()]); await setImmediate();
  assert.equal(store.getSnapshot().items[0].status, "SAVED"); assert.equal(store.getSnapshot().unsettled, 0);
  store.clearFinished(); assert.equal(store.getSnapshot().items.length, 0); store.dispose();
});


test("cancelling a queued confirmation retry retains its uncertain payload", async () => {
  const waits = [], payload = { publicId: "maybe-saved" }; let calls = 0, confirmations = 0;
  const store = createUploadCoordinator({ upload: async (_file, _folder, _progress, _signal, lifecycle) => {
    if (calls++ === 0) { lifecycle.onConfirmation(payload); throw new Error("Response lost"); }
    const wait = deferred(); waits.push(wait); return wait.promise;
  }, confirm: async (value) => { assert.deepEqual(value, payload); confirmations++; return {}; } });
  store.admit([file("uncertain")]); await setImmediate(); const id = store.getSnapshot().items[0].id;
  store.admit([file("busy-a"), file("busy-b")]); store.retry(id);
  assert.equal(store.getSnapshot().items[0].status, "QUEUED"); store.cancel(id);
  assert.equal(store.getSnapshot().items[0].status, "UNCERTAIN");
  waits.forEach((wait) => wait.resolve({})); await setImmediate();
  store.retry(id); await setImmediate(); assert.equal(confirmations, 1); assert.equal(store.getSnapshot().items[0].status, "SAVED"); store.dispose();
});
