import FolderBreadcrumb from "../folder/FolderBreadcrumb";
import RequestError from "../../components/ui/RequestError";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import { useFolders } from "../../hooks/useFolders";
import { useFiles } from "../../hooks/useFiles";
import { useToast } from "../../components/ui/Toast";
import { useSearch } from "../../context/SearchContext";
import { filesApi } from "../../api/files.api";
import { handleFileDownload } from "../../utils/download";

import FileGrid from "../../components/file/FileGrid";
import FileSkeleton from "../../components/ui/FileSkeleton";
import UploadModal from "../../components/file/UploadModal";
import ShareModal from "../../components/file/ShareModal";
import FilePreviewModal from "../../components/file/FilePreviewModal";
import CreateFolderModal from "../../components/folder/CreateFolderModal";
import RenameFolderModal from "../../components/folder/RenameFolderModal";
import RenameFileModal from "../../components/file/RenameFileModal";
import DeleteConfirmModal from "../../components/ui/DeleteConfirmModal";
import FileSortDropdown from "../../components/file/FileSortDropdown";
import PaginationControls from "../../components/ui/PaginationControls";
import BatchActionBar from "../../components/ui/BatchActionBar";

export default function VaultExplorer({ folderId = null }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const { searchQuery } = useSearch();

  const [viewMode, setViewMode]                     = useState("grid");
  const [isUploadOpen, setIsUploadOpen]             = useState(false);
  const [isFolderOpen, setIsFolderOpen]             = useState(false);
  const [shareFile, setShareFile]                   = useState(null);
  const [previewFile, setPreviewFile]               = useState(null);
  const [renameFolderTarget, setRenameFolderTarget] = useState(null);
  const [renameFileTarget, setRenameFileTarget]     = useState(null);
  const [deleteTarget, setDeleteTarget]             = useState(null);

  // Multi-Selection State
  const [selectedFileIds, setSelectedFileIds]       = useState(new Set());
  const [selectedFolderIds, setSelectedFolderIds]   = useState(new Set());
  const [isBatchTrashOpen, setIsBatchTrashOpen]     = useState(false);
  const [isBatchProcessing, setIsBatchProcessing]   = useState(false);

  const { folders, breadcrumbs, loading: foldersLoading, error: foldersError, fetchFolders, createFolder, renameFolder, deleteFolder } = useFolders(folderId);
  const { files, loading: filesLoading, error: filesError, sortBy, sortOrder, page, limit, pagination, setSortBy, setSortOrder, setPage, setLimit, fetchFiles, togglePrivacy, deleteFile, renameFile, updateFileInState } = useFiles(folderId);

  useEffect(() => {
    const handleUploadEvent = () => {
      fetchFiles(folderId);
      fetchFolders(folderId);
    };

    window.addEventListener("vault:files-changed", handleUploadEvent);
    return () => {
      window.removeEventListener("vault:files-changed", handleUploadEvent);
    };
  }, [folderId, fetchFolders, fetchFiles]);

  useEffect(() => {
    setSelectedFileIds(new Set()); setSelectedFolderIds(new Set());
  }, [page, limit, sortBy, sortOrder, files, folders]);

  // Total size of selected files
  const totalSelectedSize = useMemo(() => {
    return files
      .filter((f) => selectedFileIds.has(f.id))
      .reduce((sum, f) => sum + (f.size || 0), 0);
  }, [files, selectedFileIds]);

  const isAllSelected = useMemo(() => {
    const totalItems = folders.length + files.length;
    if (totalItems === 0) return false;
    return (
      selectedFolderIds.size === folders.length &&
      selectedFileIds.size === files.length
    );
  }, [folders, files, selectedFolderIds, selectedFileIds]);

  // Selection Handlers
  const handleToggleSelectFile = useCallback((fileId) => {
    setSelectedFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  }, []);

  const handleToggleSelectFolder = useCallback((folderId) => {
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    if (isAllSelected) {
      setSelectedFileIds(new Set());
      setSelectedFolderIds(new Set());
    } else {
      setSelectedFileIds(new Set(files.map((f) => f.id)));
      setSelectedFolderIds(new Set(folders.map((f) => f.id)));
    }
  }, [isAllSelected, files, folders]);

  const handleClearSelection = useCallback(() => {
    setSelectedFileIds(new Set());
    setSelectedFolderIds(new Set());
  }, []);

  // Keyboard ergonomics: Ctrl+A / Cmd+A to select all, Esc to deselect
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]') || document.activeElement?.isContentEditable) return;
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        if (files.length > 0 || folders.length > 0) {
          e.preventDefault();
          setSelectedFileIds(new Set(files.map((f) => f.id)));
          setSelectedFolderIds(new Set(folders.map((f) => f.id)));
        }
      } else if (e.key === "Escape") {
        if (selectedFileIds.size > 0 || selectedFolderIds.size > 0) {
          e.preventDefault();
          handleClearSelection();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [files, folders, selectedFileIds, selectedFolderIds, handleClearSelection]);

  // Native downloads avoid buffering files in application memory. Admission is sequential.
  const handleBatchDownload = async () => {
    if (isBatchProcessing) return;
    setIsBatchProcessing(true);
    try {
      for (const file of files.filter((item) => selectedFileIds.has(item.id))) {
        await handleFileDownload(file.url, file.name);
      }
      addToast("Download requests sent to your browser", "info");
    } catch (err) { addToast(err.message || "Unable to start download", "error"); }
    finally { setIsBatchProcessing(false); }
  };

  // Batch Trash
  const handleBatchTrashConfirm = async () => {
    try {
      setIsBatchProcessing(true);
      const fileIdsArray = Array.from(selectedFileIds);
      const folderIdsArray = Array.from(selectedFolderIds);

      if (fileIdsArray.length + folderIdsArray.length > 100) throw new Error("Select at most 100 items for one Trash operation.");
      await filesApi.batchTrash(fileIdsArray, folderIdsArray);
      const totalCount = fileIdsArray.length + folderIdsArray.length;
      addToast(`Moved ${totalCount} item(s) to Trash`, "info");
      
      handleClearSelection();
      setIsBatchTrashOpen(false);
      window.dispatchEvent(new CustomEvent("vault:files-changed"));
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to move items to Trash";
      addToast(msg, "error");
      throw err;
    } finally {
      setIsBatchProcessing(false);
    }
  };

  // Single Item Handlers
  const handleCreateFolder = async (name) => {
    try {
      await createFolder(name, folderId);
      addToast(`Folder "${name}" created`, "success");
      window.dispatchEvent(new CustomEvent("vault:files-changed"));
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to create folder";
      addToast(msg, "error");
      throw err;
    }
  };

  const handleRenameFolder = async (targetId, newName) => {
    try {
      await renameFolder(targetId, newName);
      addToast(`Folder renamed to "${newName}"`, "success");
      window.dispatchEvent(new CustomEvent("vault:files-changed"));
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to rename folder";
      addToast(msg, "error");
      throw err;
    }
  };

  const handleRenameFile = async (fileId, newName) => {
    try {
      await renameFile(fileId, newName);
      addToast(`File renamed to "${newName}"`, "success");
      window.dispatchEvent(new CustomEvent("vault:files-changed"));
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to rename file";
      addToast(msg, "error");
      throw err;
    }
  };

  const handleTogglePrivacy = async (file) => {
    try {
      const updated = await togglePrivacy(file.id, file.isPublic);
      addToast(
        `File is now ${updated.isPublic ? "Public" : "Private"}`,
        updated.isPublic ? "success" : "info"
      );
      window.dispatchEvent(new CustomEvent("vault:files-changed"));
    } catch {
      addToast("Failed to update privacy status", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    if (deleteTarget.type === "file") {
      try {
        await deleteFile(deleteTarget.item.id);
        addToast("File moved to Trash", "info");
        window.dispatchEvent(new CustomEvent("vault:files-changed"));
      } catch (error) {
        addToast("Failed to move file to Trash", "error");
        throw error;
      }
    } else if (deleteTarget.type === "folder") {
      try {
        await deleteFolder(deleteTarget.item.id);
        addToast(`Folder "${deleteTarget.item.name}" moved to Trash`, "info");
        window.dispatchEvent(new CustomEvent("vault:files-changed"));
      } catch (error) {
        addToast("Failed to move folder to Trash", "error");
        throw error;
      }
    }
  };

  const handleShareUpdate = (updatedFile) => {
    setShareFile(updatedFile);
    updateFileInState(updatedFile);
  };

  const isLoading = foldersLoading || filesLoading;
  const hasItems  = folders.length > 0 || files.length > 0;

  return (
    <div className="space-y-6 fade-in select-none pb-20">
      
      {/* ── Header & Path ────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
        <div>
          {folderId ? <FolderBreadcrumb breadcrumbs={breadcrumbs} /> : <nav className="flex items-center gap-2 text-xs text-[var(--theme-text-muted)] mb-1">
            <span className="text-[var(--theme-text)] font-semibold">
              Root
            </span>
            <span className="text-[var(--theme-border)]">/</span>
            <span className="text-[var(--theme-text)]">
              {searchQuery ? `Search: "${searchQuery}"` : "My Vault"}
            </span>
          </nav>}
          <h1 className={`text-2xl font-bold tracking-tight text-[var(--theme-text)] ${folderId ? "mt-2" : ""}`}>
            {folderId ? breadcrumbs.at(-1)?.name || "Folder" : searchQuery ? `Query: "${searchQuery}"` : `Welcome, ${user?.username || "Vault User"}`}
          </h1>
        </div>

        {/* Action Controls Deck */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* View Toggle */}
          <div className="flex items-center p-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-panel)] shadow-sm">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                viewMode === "grid" ? "bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-sm border border-[var(--theme-border)]" : "text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
              }`}
              title="Grid View"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                viewMode === "list" ? "bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-sm border border-[var(--theme-border)]" : "text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
              }`}
              title="List View"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                <path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* Server-Side Sort Control Dropdown */}
          <FileSortDropdown
            sortBy={sortBy}
            sortOrder={sortOrder}
            onChangeSort={(by, order) => {
              setSortBy(by);
              setSortOrder(order);
            }}
          />

          {/* New folder button */}
          <button
            type="button"
            onClick={() => setIsFolderOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-panel)] text-xs font-semibold text-[var(--theme-text)] hover:border-white/20 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <svg className="w-4 h-4 text-[var(--theme-text-muted)]" viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>New Folder</span>
          </button>

          {/* Upload button */}
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0d0f12] bg-[var(--theme-accent)] hover:brightness-110 shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
              <path d="M12 15V3m0 0l-4 4m4-4l4 4M2 17l.621 2.485A2 2 0 0 0 4.561 21h14.878a2 2 0 0 0 1.94-1.515L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Upload File</span>
          </button>
        </div>
      </div>

      {/* ── Main View State ──────────────────────────────────────────────── */}
      <RequestError message={filesError || foldersError} onRetry={() => { fetchFiles(); fetchFolders(); }} />
      {isLoading ? (
        <FileSkeleton count={limit || 8} viewMode={viewMode} />
      ) : hasItems ? (
        <FileGrid
          folders={folders}
          files={files}
          viewMode={viewMode}
          selectedFileIds={selectedFileIds}
          selectedFolderIds={selectedFolderIds}
          isSelectionMode={selectedFileIds.size > 0 || selectedFolderIds.size > 0}
          onToggleSelectFile={handleToggleSelectFile}
          onToggleSelectFolder={handleToggleSelectFolder}
          onTogglePrivacy={handleTogglePrivacy}
          onOpenShare={(file) => setShareFile(file)}
          onRenameFile={(file) => setRenameFileTarget(file)}
          onDeleteFile={(id) => {
            const target = files.find((f) => f.id === id);
            setDeleteTarget({ type: "file", item: target });
          }}
          onRenameFolder={(folder) => setRenameFolderTarget(folder)}
          onDeleteFolder={(folder) => setDeleteTarget({ type: "folder", item: folder })}
          onPreviewFile={(file) => setPreviewFile(file)}
        />
      ) : filesError || foldersError ? null : (
        <div className="min-h-[400px] rounded-2xl border border-dashed border-[var(--theme-border)] bg-[var(--theme-panel)]/30 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-accent)]/30 shadow-[0_0_40px_rgba(197,160,89,0.15)] flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-[var(--theme-accent)]" viewBox="0 0 24 24" fill="none">
              {folderId ? <path d="M3 7h5l2 3h11v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" stroke="currentColor" strokeWidth="1.75" /> : <>
              <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" strokeWidth="1.75" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              <circle cx="12" cy="16" r="1.5" fill="currentColor" />
              </>}
            </svg>
          </div>
          <h3 className="text-lg font-bold text-[var(--theme-text)] mb-1">{folderId ? "This Folder is Empty" : "Your Vault is Empty"}</h3>
          <p className="text-xs text-[var(--theme-text-muted)] max-w-sm mb-6 leading-relaxed">
            {folderId ? "Upload a file or add a subfolder to get things started here." : "Upload a file or create a folder to get started."}
          </p>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-[#0d0f12] bg-[var(--theme-accent)] hover:brightness-110 transition-all shadow-md cursor-pointer"
          >
            {folderId ? "Upload File" : "Upload First File"}
          </button>
        </div>
      )}

      {/* Pagination Controls */}
      <PaginationControls
        page={page}
        limit={limit}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        onPageChange={setPage}
        onLimitChange={setLimit}
      />

      {/* Floating Batch Action Bar */}
      <BatchActionBar
        selectedFilesCount={selectedFileIds.size}
        selectedFoldersCount={selectedFolderIds.size}
        totalSizeBytes={totalSelectedSize}
        isAllSelected={isAllSelected}
        onSelectAll={handleSelectAll}
        onClearSelection={handleClearSelection}
        onBatchDownload={handleBatchDownload}
        onBatchTrash={() => setIsBatchTrashOpen(true)}
        isProcessing={isBatchProcessing}
      />

      {/* Batch Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={isBatchTrashOpen}
        onClose={() => setIsBatchTrashOpen(false)}
        title="Move Selected Items to Trash"
        description={`Are you sure you want to move ${selectedFileIds.size + selectedFolderIds.size} selected item(s) to Trash? All contents will be moved together.`}
        itemName={`${selectedFileIds.size} file(s), ${selectedFolderIds.size} folder(s)`}
        confirmText="Move to Trash"
        onConfirm={handleBatchTrashConfirm}
      />

      {/* Modals */}
      <CreateFolderModal
        isOpen={isFolderOpen}
        onClose={() => setIsFolderOpen(false)}
        onCreateFolder={handleCreateFolder}
      />

      <RenameFolderModal
        isOpen={!!renameFolderTarget}
        onClose={() => setRenameFolderTarget(null)}
        folder={renameFolderTarget}
        onRenameFolder={handleRenameFolder}
      />

      <RenameFileModal
        isOpen={!!renameFileTarget}
        onClose={() => setRenameFileTarget(null)}
        file={renameFileTarget}
        onRenameFile={handleRenameFile}
      />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.type === "folder" ? "Move Folder to Trash" : "Move File to Trash"}
        description={
          deleteTarget?.type === "folder"
            ? "Are you sure you want to move this folder to Trash? All subfolders and files inside will be moved to Trash together."
            : "Are you sure you want to move this file to Trash? You can restore it anytime from your Trash Bin."
        }
        itemName={deleteTarget?.item?.name || ""}
        confirmText="Move to Trash"
        onConfirm={handleConfirmDelete}
      />

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        folderId={folderId}
      />

      <ShareModal
        isOpen={!!shareFile}
        onClose={() => setShareFile(null)}
        file={shareFile}
        onShareUpdate={handleShareUpdate}
      />

      <FilePreviewModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        file={previewFile}
      />

    </div>
  );
}
