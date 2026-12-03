import { CONCURRENCY_LIMIT as UPLOAD_WORKERS, MAX_BATCH_FILES as UPLOAD_CAPACITY, MAX_FILE_SIZE_BYTES as UPLOAD_SIZE_LIMIT } from "./uploadLimits.js";
export { UPLOAD_WORKERS, UPLOAD_CAPACITY, UPLOAD_SIZE_LIMIT };
const settled = (item) => ["SAVED", "CANCELLED"].includes(item.status);
const canRetry = (item) => ["FAILED", "UNCERTAIN"].includes(item.status);

/** One session-owned pool. Binary references and confirmation payloads never enter React state. */
export function createUploadCoordinator({ upload, confirm, onSaved = () => {} }) {
  let items = [], workers = 0, disposed = false, sequence = 0;
  let snapshot = { items: [], unsettled: 0 };
  const listeners = new Set();
  const current = (item) => !disposed && items.includes(item);
  function publish() {
    snapshot = {
      items: items.map(({ id, name, size, folderLabel, status, progress, error, cancelRequested, folderId }) => ({ id, name, size, folderLabel, status, progress, error, cancelRequested, folderId })),
      unsettled: items.filter((item) => !settled(item)).length,
    };
    listeners.forEach((listener) => listener());
  }
  function release(item) { item.file = null; item.confirmation = null; item.controller = null; }
  function pump() {
    if (disposed) return;
    while (workers < UPLOAD_WORKERS) {
      const item = items.find((entry) => entry.status === "QUEUED");
      if (!item) break;
      workers++;
      item.controller = new AbortController();
      item.status = item.confirmation ? "CONFIRMING" : "SIGNING";
      publish();
      void run(item);
    }
  }
  async function run(item) {
    try {
      const result = item.confirmation ? await confirm(item.confirmation) : await upload(item.file, item.folderId,
        (event) => { if (current(item) && !item.cancelRequested) { item.progress = Math.max(0, Math.min(100, event.percent || 0)); publish(); } },
        item.controller.signal,
        {
          onPhase: (phase) => { if (current(item) && item.status !== "CANCELLED") { item.status = phase; publish(); } },
          onConfirmation: (payload) => { if (current(item)) { item.confirmation = payload; item.file = null; } },
        });
      if (!current(item)) return;
      item.status = "SAVED"; item.progress = 100;
      item.error = item.cancelRequested ? "Saved before cancellation could finish. This file is in your vault." : "";
      release(item); publish();
      try { onSaved(result); } catch { /* A notification cannot change a confirmed save. */ }
    } catch (reason) {
      if (!current(item)) return;
      if (item.confirmation) {
        const status = reason.response?.status;
        item.status = !status || status >= 500 ? "UNCERTAIN" : "FAILED";
        item.error = item.status === "UNCERTAIN" ? "The save response was lost. Retry checks the same upload without sending the file again." : reason.response?.data?.message || reason.message || "Save failed. Retry this upload.";
      } else if (item.cancelRequested) {
        item.status = "CANCELLED"; release(item);
      } else {
        item.status = "FAILED"; item.error = reason.response?.data?.message || reason.message || "Upload interrupted. Check your connection and retry.";
      }
      item.controller = null; publish();
    } finally {
      workers--;
      pump();
    }
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    admit(fileList, folderId = null, folderLabel = "My files") {
      if (disposed) return { error: "Sign in again before uploading." };
      const files = Array.from(fileList || []);
      if (!files.length) return { count: 0 };
      if (files.length + items.filter((item) => !settled(item)).length > UPLOAD_CAPACITY) return { error: "Up to 10 unfinished uploads are allowed. Remove or finish existing items first." };
      const invalid = files.find((file) => !Number.isSafeInteger(file.size) || file.size <= 0 || file.size > UPLOAD_SIZE_LIMIT);
      if (invalid) return { error: `“${invalid.name}” must be larger than 0 bytes and at most 100 MiB.` };
      // Retain at most 20 settled summaries; their binary data was already released.
      const old = items.filter(settled);
      const remove = new Set(old.slice(0, Math.max(0, old.length - 20)));
      items = items.filter((item) => !remove.has(item));
      items.push(...files.map((file) => ({ id: `upload-${++sequence}`, file, name: file.name, size: file.size, folderId, folderLabel, status: "QUEUED", progress: 0, error: "", cancelRequested: false, confirmation: null, controller: null })));
      publish(); pump(); return { count: files.length };
    },
    cancel(id) {
      const item = items.find((entry) => entry.id === id);
      if (!item || settled(item) || disposed) return;
      item.cancelRequested = true;
      if (item.confirmation) {
        if (item.status !== "CONFIRMING") item.status = "UNCERTAIN";
        item.error = "The file may already be saved. Check the save result; cancelling cannot remove it.";
      } else {
        item.controller?.abort();
        if (!item.controller) { item.status = "CANCELLED"; release(item); }
      }
      publish(); pump();
    },
    retry(id, destination) {
      const item = items.find((entry) => entry.id === id);
      if (!item || !canRetry(item) || disposed) return;
      if (destination && item.status !== "UNCERTAIN") {
        item.folderId = destination.folderId; item.folderLabel = destination.folderLabel;
        if (item.confirmation) item.confirmation = { ...item.confirmation, folderId: destination.folderId };
      }
      item.status = "QUEUED"; item.error = ""; item.cancelRequested = false; publish(); pump();
    },
    remove(id) {
      const item = items.find((entry) => entry.id === id);
      if (!item || !["SAVED", "CANCELLED", "FAILED", "UNCERTAIN"].includes(item.status)) return;
      release(item); items = items.filter((entry) => entry !== item); publish();
    },
    clearFinished() { items.filter(settled).forEach(release); items = items.filter((item) => !settled(item)); publish(); },
    cancelRemaining() { [...items].forEach((item) => this.cancel(item.id)); },
    dispose() {
      if (disposed) return;
      disposed = true;
      items.forEach((item) => { item.controller?.abort(); release(item); }); items = []; publish(); listeners.clear();
    },
  };
}
