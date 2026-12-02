import { useDialog } from "../../hooks/useDialog";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { formatBytes } from "../../utils/formatters";
import {
  createQueueItems,
  processUploadBatch,
  MAX_BATCH_FILES,
  MAX_FILE_SIZE_BYTES,
} from "../../utils/uploadQueue";

export default function UploadModal({ isOpen, onClose, folderId = null }) {
  const [queue, setQueue] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [draggedIndex, setDraggedIndex] = useState(null);
  const fileInputRef = useRef(null);
  const queueControllerRef = useRef(null);

  const runId = useRef(0);
  const closeTimer = useRef(null);
  useEffect(() => () => { runId.current++; clearTimeout(closeTimer.current); queueControllerRef.current?.cancelAll(); }, []);

  const handleFilesSelected = (filesList) => {
    if (!filesList || filesList.length === 0) return;

    const filesArray = Array.from(filesList);
    if (queue.length + filesArray.length > MAX_BATCH_FILES) {
      setError(`Maximum batch limit is ${MAX_BATCH_FILES} files.`);
      return;
    }

    for (const f of filesArray) {
      if (f.size > MAX_FILE_SIZE_BYTES) {
        setError(`"${f.name}" exceeds the 100MB single-file limit.`);
        return;
      }
    }

    setError("");
    const newItems = createQueueItems(filesArray);
    setQueue((prev) => [...prev, ...newItems]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (uploading) return;
    handleFilesSelected(e.dataTransfer.files);
  };

  const handleItemDragStart = (e, index) => {
    if (uploading) return;
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleItemDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index || uploading) return;

    setQueue((prev) => {
      const next = [...prev];
      const item = next.splice(draggedIndex, 1)[0];
      next.splice(index, 0, item);
      return next;
    });
    setDraggedIndex(index);
  };

  const handleItemDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleRemoveOrCancelItem = (id) => {
    if (uploading && queueControllerRef.current) {
      queueControllerRef.current.cancelItem(id);
    } else {
      setQueue((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleStartUpload = () => {
    if (queue.length === 0 || uploading) return;

    setError("");
    setUploading(true);

    const currentRun = ++runId.current;
    const controller = processUploadBatch(queue, folderId, {
      onUpdateItem: (updatedItem) => {
        if (runId.current !== currentRun) return;
        setQueue((prev) =>
          prev.map((item) => (item.id === updatedItem.id ? updatedItem : item))
        );
      },
      onBatchComplete: (summary) => {
        window.dispatchEvent(new CustomEvent("vault:files-changed"));

        if (runId.current !== currentRun) return;
        setUploading(false);
        if (summary.completed > 0 && summary.failed === 0 && summary.cancelled === 0) {
          closeTimer.current = setTimeout(() => {
            handleClose();
          }, 800);
        }
      },
    });

    queueControllerRef.current = controller;
  };

  const handleStopAllUploads = () => {
    if (queueControllerRef.current) {
      queueControllerRef.current.cancelAll();
    }
  };

  const handleClose = () => {
    runId.current++; clearTimeout(closeTimer.current);
    if (uploading && queueControllerRef.current) {
      queueControllerRef.current.cancelAll();
    }
    setQueue([]);
    setUploading(false);
    setError("");
    onClose();
  };

  const dialogProps = useDialog(isOpen, handleClose, "Upload files");
  if (!isOpen) return null;

  const totalBytes = queue.reduce((acc, curr) => acc + curr.size, 0);
  const completedCount = queue.filter((i) => i.status === "COMPLETED").length;
  const isFinished = queue.length > 0 && queue.every((i) => i.status === "COMPLETED" || i.status === "FAILED" || i.status === "CANCELLED");

  return createPortal(
    <div onDrop={(event) => { event.preventDefault(); event.stopPropagation(); }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); }} className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm cursor-pointer" aria-label="Close dialog" onClick={handleClose} />

      <div {...dialogProps} className="relative w-full max-w-lg rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-panel)] p-6 shadow-2xl z-10 animate-scale-up">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-4 mb-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex items-center justify-center text-[var(--theme-text-muted)] shadow-sm shrink-0">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                <path d="M12 15V3m0 0l-4 4m4-4l4 4M2 17l.621 2.485A2 2 0 0 0 4.561 21h14.878a2 2 0 0 0 1.94-1.515L22 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-base text-[var(--theme-text)]">
                {uploading ? "Uploading files..." : "Upload Files to Vault"}
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)] truncate">
                {uploading
                  ? `${completedCount}/${queue.length} uploaded`
                  : `Up to ${MAX_BATCH_FILES} files · 100MB max per file`}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close dialog" onClick={handleClose}
            className="w-7 h-7 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-white/30 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <span className="text-xs font-bold">✕</span>
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono">
            {error}
          </div>
        )}

        {/* Dropzone Aperture */}
        {!uploading && queue.length < MAX_BATCH_FILES && (
          <div
            onDragOver={(e) => e.preventDefault()}
            role="button" tabIndex={0} aria-label="Choose files to upload"
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInputRef.current?.click(); } }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[var(--theme-border)] hover:border-white/30 bg-[var(--theme-surface)]/50 p-6 rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all mb-4 group shadow-inner"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
            />

            <div className="w-11 h-11 rounded-xl bg-[var(--theme-panel)] border border-[var(--theme-border)] flex items-center justify-center text-[var(--theme-text-muted)] mb-2.5 group-hover:scale-105 group-hover:border-white/30 transition-all shadow-sm">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
                <path d="M12 15V3m0 0l-4 4m4-4l4 4M2 17l.621 2.485A2 2 0 0 0 4.561 21h14.878a2 2 0 0 0 1.94-1.515L22 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <p className="text-xs font-semibold text-[var(--theme-text)] transition-colors">
              {queue.length > 0 ? "Click or drop additional files to append" : "Drag and drop files, or click to browse"}
            </p>
            <p className="text-[10px] font-mono text-[var(--theme-text-muted)] mt-1">
              Select multiple files ({MAX_BATCH_FILES - queue.length} slots available)
            </p>
          </div>
        )}

        {/* Batch Queue with Live Progress */}
        {queue.length > 0 && (
          <div role="list" aria-label="Upload queue" className="space-y-2 max-h-56 overflow-y-auto pr-1 mb-4 scrollbar-thin">
            {queue.map((item, index) => (
              <div
                key={item.id}
                role="listitem" tabIndex={0} aria-label={`${item.name}, position ${index + 1} of ${queue.length}`}
                aria-description="Use Alt plus Up or Down to reorder before uploading."
                onKeyDown={(event) => {
                  if (uploading || !event.altKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
                  event.preventDefault();
                  const target = index + (event.key === "ArrowUp" ? -1 : 1);
                  if (target < 0 || target >= queue.length) return;
                  setQueue((prev) => { const next = [...prev]; [next[index], next[target]] = [next[target], next[index]]; return next; });
                }}
                draggable={!uploading}
                onDragStart={(e) => handleItemDragStart(e, index)}
                onDragOver={(e) => handleItemDragOver(e, index)}
                onDragEnd={handleItemDragEnd}
                className={`p-3 rounded-xl border bg-[var(--theme-surface)]/70 space-y-2 transition-all ${
                  draggedIndex === index
                    ? "border-white/30 bg-white/5 opacity-70 scale-[0.99]"
                    : "border-[var(--theme-border)] hover:border-[var(--theme-border)]/80"
                } ${!uploading ? "cursor-grab active:cursor-grabbing" : ""}`}
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {!uploading && queue.length > 1 && (
                      <span className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] text-xs select-none cursor-grab" title="Drag to reorder">
                        ⋮⋮
                      </span>
                    )}

                    <span className="font-mono text-xs shrink-0">
                      {item.status === "COMPLETED"
                        ? "🟢"
                        : item.status === "UPLOADING"
                        ? "⚡"
                        : item.status === "FAILED"
                        ? "⚠️"
                        : item.status === "CANCELLED"
                        ? "🚫"
                        : "⏳"}
                    </span>
                    <span className={`font-medium truncate ${item.status === "CANCELLED" ? "line-through text-[var(--theme-text-muted)]" : "text-[var(--theme-text)]"}`}>
                      {item.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[10px] font-mono text-[var(--theme-text-muted)]">
                      {formatBytes(item.size)}
                    </span>

                    {/* Status Badges */}
                    {item.status === "UPLOADING" && (
                      <span className="text-xs font-semibold text-[var(--theme-text-muted)]">{item.progress}%</span>
                    )}

                    {item.status === "FAILED" && (
                      <span className="text-xs font-semibold text-rose-400">Failed</span>
                    )}

                    {item.status === "CANCELLED" && (
                      <span className="text-xs font-semibold text-[var(--theme-text-muted)]">Aborted</span>
                    )}

                    {(item.status === "WAITING" || item.status === "UPLOADING") && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOrCancelItem(item.id)}
                        className="text-[var(--theme-text-muted)] hover:text-rose-400 text-xs p-1 rounded hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title={uploading ? "Cancel stream" : "Remove from queue"}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Progress Bar with Champagne Gradient */}
                {(item.status === "UPLOADING" || item.status === "COMPLETED") && (
                  <div role="progressbar" aria-label={`Upload progress for ${item.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.progress} className="h-1.5 w-full rounded-full bg-[var(--theme-panel)] border border-[var(--theme-border)] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 rounded-full ${
                        item.status === "COMPLETED"
                          ? "bg-emerald-400"
                          : "bg-gradient-to-r from-[var(--theme-accent)] to-[#e6af2e]"
                      }`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Footer Summary & Action Controls */}
        <div className="flex items-center flex-wrap justify-between gap-3 pt-3 border-t border-[var(--theme-border)]">
          <div className="text-[11px] font-mono text-[var(--theme-text-muted)]">
            {queue.length > 0 && (
              <span>
                Total size: <strong className="text-[var(--theme-text)]">{formatBytes(totalBytes)}</strong> ({queue.length} {queue.length === 1 ? "item" : "items"})
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {uploading ? (
              <button
                type="button"
                onClick={handleStopAllUploads}
                className="px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs font-medium text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                aria-label="Close dialog" onClick={handleClose}
                className="px-4 py-2 rounded-xl border border-[var(--theme-border)] text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors cursor-pointer"
              >
                {isFinished ? "Dismiss" : "Cancel"}
              </button>
            )}

            {!isFinished && !uploading && (
              <button
                type="button"
                onClick={handleStartUpload}
                disabled={queue.length === 0 || uploading}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-[#0d0f12] bg-[var(--theme-accent)] hover:brightness-110 disabled:opacity-50 transition-all shadow-md cursor-pointer"
              >
                Upload {queue.length > 0 ? `(${queue.length})` : ""}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
}