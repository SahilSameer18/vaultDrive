import FolderBreadcrumb from "../folder/FolderBreadcrumb";
import RequestError from "../../components/ui/RequestError";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button, IconButton } from "../ui/foundations";
import { EmptyState } from "../ui/feedback";
import WorkspaceItem from "./WorkspaceItem";
import FileFilters from "./FileFilters.jsx";
import { EMPTY_FILE_FILTERS, fileFilterQuery } from "./fileFilterQuery.js";
import { foldersApi } from "../../api/folders.api";
import WorkspaceDetails from "./WorkspaceDetails";
import "./workspace.css";
import FileSkeleton from "../ui/FileSkeleton";
import { usePageVisibility } from "../../hooks/usePageVisibility";
import { useFolders } from "../../hooks/useFolders";
import { useFiles } from "../../hooks/useFiles";
import { useToast } from "../../components/ui/Toast";
import { useSearch } from "../../context/SearchContext";
import { filesApi } from "../../api/files.api";
import { handleFileDownload } from "../../utils/download";
import { formatBytes } from "../../utils/formatters";

import UploadModal from "../../components/file/UploadModal";
import ShareModal from "../../components/file/ShareModal";
import FilePreviewModal from "../../components/file/FilePreviewModal";
import CreateFolderModal from "../../components/folder/CreateFolderModal";
import RenameFolderModal from "../../components/folder/RenameFolderModal";
import RenameFileModal from "../../components/file/RenameFileModal";
import DeleteConfirmModal from "../../components/ui/DeleteConfirmModal";
import PaginationControls from "../../components/ui/PaginationControls";

export default function VaultExplorer({ folderId = null, favourite = false }) {
  const [searchParams] = useSearchParams();
  const allFolders = !folderId && !favourite && searchParams.get("view") === "large";
  const [filterSelection, setFilterSelection] = useState(() => ({ ...EMPTY_FILE_FILTERS, size: allFolders ? "large" : "" }));
  const filters = useMemo(() => fileFilterQuery(filterSelection), [filterSelection]);
  const hasFilters = Object.values(filterSelection).some(Boolean);
  const favouriteRequests = useRef(new Set());
  const [pendingFavourites, setPendingFavourites] = useState(new Set());
  const navigate = useNavigate();
  const visible = usePageVisibility();
  const headingRef = useRef(null);
  const restoreFocus = useRef(false);
  const inspectionTrigger = useRef(null);
  const [sharingRevision, setSharingRevision] = useState(0);
  const { addToast } = useToast();
  const { searchQuery, setSearchQuery } = useSearch();

  const [viewMode, setViewMode]                     = useState(() => { try { return localStorage.getItem("vault:files-view") === "grid" ? "grid" : "list"; } catch { return "list"; } });
  const [isUploadOpen, setIsUploadOpen]             = useState(false);
  const [isFolderOpen, setIsFolderOpen]             = useState(false);
  const [shareFile, setShareFile]                   = useState(null);
  const [previewFile, setPreviewFile]               = useState(null);
  const [renameFolderTarget, setRenameFolderTarget] = useState(null);
  const [renameFileTarget, setRenameFileTarget]     = useState(null);
  const [deleteTarget, setDeleteTarget]             = useState(null);

  const [inspection, setInspection] = useState(null);
  const closeInspection = useCallback(() => {
    setInspection(null);
    if (inspectionTrigger.current?.isConnected) inspectionTrigger.current.focus();
    else headingRef.current?.focus();
  }, []);

  const [selectionMode, setSelectionMode] = useState(false);

  // Multi-Selection State
  const [selectedFileIds, setSelectedFileIds]       = useState(new Set());
  const [selectedFolderIds, setSelectedFolderIds]   = useState(new Set());
  const [isBatchTrashOpen, setIsBatchTrashOpen]     = useState(false);
  const [isBatchProcessing, setIsBatchProcessing]   = useState(false);

  const { folders, breadcrumbs, loading: foldersLoading, error: foldersError, fetchFolders, createFolder, renameFolder, deleteFolder, updateFolderInState, removeFolderFromState, pagination: folderPagination, page: folderPage, setPage: setFolderPage } = useFolders(folderId, { favourite });
  const { files, loading: filesLoading, error: filesError, sortBy, sortOrder, page, limit, pagination, setSortBy, setSortOrder, setPage, setLimit, fetchFiles, togglePrivacy, deleteFile, renameFile, updateFileInState, removeFileFromState } = useFiles(folderId, { favourite, filters, allFolders, initialSortBy: allFolders ? "size" : "createdAt" });

  const inspectionScope = JSON.stringify([folderId, searchQuery, page, limit, sortBy, sortOrder, favourite, filters, folderPage]);
  const inspectedItem = inspection?.scope === inspectionScope
    ? (inspection.type === "folder" ? folders : files).find((item) => item.id === inspection.id) : null;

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
  }, [page, limit, sortBy, sortOrder, files, folders, searchQuery, filters, folderPage]);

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
      if (e.defaultPrevented || document.querySelector('[role="dialog"][aria-modal="true"], [role="menu"]') || document.activeElement?.isContentEditable) return;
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
        } else {
          closeInspection(); setSelectionMode(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [files, folders, selectedFileIds, selectedFolderIds, handleClearSelection, closeInspection]);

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
      
      restoreFocus.current = true;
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
    restoreFocus.current = true;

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

  const handleFavourite = async (item, type) => {
    const key = `${type}:${item.id}`;
    if (favouriteRequests.current.has(key)) return;
    favouriteRequests.current.add(key);
    setPendingFavourites(new Set(favouriteRequests.current));
    const update = type === "folder" ? updateFolderInState : updateFileInState;
    const next = !item.isFavourite;
    update({ id: item.id, isFavourite: next });
    try {
      const response = await (type === "folder" ? foldersApi : filesApi).setFavourite(item.id, next);
      update(response.data.data[type]);
      if (favourite && !next) { restoreFocus.current = true; (type === "folder" ? removeFolderFromState : removeFileFromState)(item.id); type === "folder" ? fetchFolders() : fetchFiles(); }
      window.dispatchEvent(new CustomEvent("vault:favourites-changed"));
    } catch (error) {
      update({ id: item.id, isFavourite: !!item.isFavourite });
      addToast(error.response?.data?.message || "Couldn’t update favourite. Try again.", "error");
    } finally {
      favouriteRequests.current.delete(key);
      setPendingFavourites(new Set(favouriteRequests.current));
    }
  };

  const handleShareUpdate = (updatedFile) => {
    setShareFile(updatedFile);
    updateFileInState(updatedFile);
    setSharingRevision((value) => value + 1);
  };

  useEffect(() => {
    if (!restoreFocus.current || filesLoading || foldersLoading || deleteTarget || isBatchTrashOpen) return;
    if (document.activeElement === document.body || !document.activeElement?.isConnected) headingRef.current?.focus();
    restoreFocus.current = false;
  }, [filesLoading, foldersLoading, files, folders, deleteTarget, isBatchTrashOpen]);

  const hasSelection = selectedFileIds.size + selectedFolderIds.size > 0;
  const inspect = (item, type) => { inspectionTrigger.current = document.activeElement; setInspection({ id: item.id, type, scope: inspectionScope }); };
  const open = (item, type) => type === "folder" ? navigate(`/folder/${item.id}`) : setPreviewFile(item);
  const changeView = (value) => { setViewMode(value); try { localStorage.setItem("vault:files-view", value); } catch { /* Optional preference. */ } };
  const itemProps = (item, type) => ({
    item, type, viewMode, isInspected: inspectedItem?.id === item.id && inspection?.type === type,
    selected: (type === "folder" ? selectedFolderIds : selectedFileIds).has(item.id),
    selectionMode: selectionMode || hasSelection,
    onInspect: () => inspect(item, type), onOpen: () => open(item, type),
    onToggle: () => (type === "folder" ? handleToggleSelectFolder : handleToggleSelectFile)(item.id),
    onRename: () => type === "folder" ? setRenameFolderTarget(item) : setRenameFileTarget(item),
    onTrash: () => setDeleteTarget({ type, item }),
    onShare: type === "file" ? () => setShareFile(item) : undefined,
    onPrivacy: type === "file" ? () => handleTogglePrivacy(item) : undefined,
    onFavourite: () => handleFavourite(item, type), favouritePending: pendingFavourites.has(`${type}:${item.id}`),
  });

  return (
    <section className="vd-design vd-explorer" aria-label="File workspace" data-motion-paused={!visible || undefined}>
      <header className="vd-explorer-header">
        <div className="vd-explorer-heading">
          {folderId && <FolderBreadcrumb breadcrumbs={breadcrumbs} />}
          <h1 className="vd-title" ref={headingRef} tabIndex={-1}>{searchQuery ? "Search results" : folderId ? breadcrumbs.at(-1)?.name || "Folder" : favourite ? "Favourites" : "My files"}</h1>
          <p>{searchQuery ? `Results for “${searchQuery}”` : favourite ? "Your own files and folders, always close at hand." : "A little order. More room to create."}</p>
        </div>
        <div className="vd-explorer-actions">
          <Button icon="upload" disabled={!!folderId && (foldersLoading || !!foldersError)} onClick={() => setIsUploadOpen(true)}>Upload files</Button>
          <Button variant="secondary" icon="folder" disabled={!!folderId && (foldersLoading || !!foldersError)} onClick={() => setIsFolderOpen(true)}>New folder</Button>
          <label className="vd-workspace-sort"><span className="sr-only">Sort files</span><select aria-label="Sort files" value={`${sortBy}:${sortOrder}`} onChange={(event) => { const [by, order] = event.target.value.split(":"); setSortBy(by); setSortOrder(order); }}>
            <option value="createdAt:desc">Newest uploads</option><option value="createdAt:asc">Oldest uploads</option><option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option><option value="size:desc">Largest first</option><option value="size:asc">Smallest first</option>
          </select></label>
          <div className="vd-view-switch" role="group" aria-label="File view">
            <IconButton label="Grid view" icon="grid" aria-pressed={viewMode === "grid"} onClick={() => changeView("grid")} />
            <IconButton label="List view" icon="list" aria-pressed={viewMode === "list"} onClick={() => changeView("list")} />
          </div>
        </div>
      </header>

      <FileFilters value={filterSelection} onChange={setFilterSelection} />
      {allFolders && <p className="vd-muted text-sm">Showing files across all folders in your vault.</p>}

      <section className="vd-folder-section" aria-label="Folders" aria-busy={foldersLoading}>
        <div className="vd-section-heading"><h2>Folders <span>{foldersLoading ? "" : favourite ? folderPagination.totalCount : folders.length}</span></h2>
          <Button variant="quiet" size="sm" aria-pressed={selectionMode} onClick={() => { setSelectionMode(!selectionMode); handleClearSelection(); }}>{selectionMode ? "Done selecting" : "Select items"}</Button>
        </div>
        <RequestError message={foldersError} onRetry={() => fetchFolders()} />
        {foldersLoading && folders.length === 0 ? <div className="vd-folder-grid" role="status" aria-label="Loading folders">{[0, 1, 2].map((i) => <div key={i} className="vd-workspace-shimmer vd-folder-placeholder" aria-hidden="true" />)}</div> : folders.length ? <div className="vd-folder-grid">{folders.map((folder) => <WorkspaceItem key={folder.id} {...itemProps(folder, "folder")} />)}</div> : !foldersError && <p className="vd-folder-empty">{searchQuery ? "No matching folders." : favourite ? "Star your own folders to keep them here." : "Keep related files together. Create your first folder when you need it."}</p>}
        {favourite && folderPagination.totalPages > 1 && <nav className="vd-favourite-folder-pages" aria-label="Favourite folder pages"><Button variant="secondary" size="sm" disabled={foldersLoading || folderPage <= 1} onClick={() => setFolderPage(folderPage - 1)}>Previous folders</Button><span>{folderPage} / {folderPagination.totalPages}</span><Button variant="secondary" size="sm" disabled={foldersLoading || folderPage >= folderPagination.totalPages} onClick={() => setFolderPage(folderPage + 1)}>Next folders</Button></nav>}
      </section>

      <section className={`vd-surface vd-workbench ${inspectedItem ? "vd-workbench--inspecting" : ""}`} data-surface="charcoal" aria-label="Files and details">
        <svg className="vd-workbench-contour" viewBox="0 0 360 64" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 64V32C0 14 14 0 32 0H235C275 0 270 30 310 30H360V64Z" /></svg>
        <div className="vd-workbench-top"><h2>Files <span>{filesLoading ? "" : pagination.totalCount}</span></h2><p>{filesLoading ? "Updating files…" : "Select to inspect · Open to preview"}</p></div>
        <div className="vd-workbench-body">
          <div className="vd-workspace-files" aria-busy={filesLoading}>
            <RequestError message={filesError} onRetry={() => fetchFiles()} />
            {filesLoading && files.length === 0 ? <FileSkeleton count={6} viewMode={viewMode} /> : files.length ? <>
              {viewMode === "list" && <div className="vd-file-columns" aria-hidden="true"><span>Name</span><span>Type</span><span>Size</span><span>Uploaded</span><span>Access</span><span /></div>}
              <div className={`vd-file-collection vd-file-collection--${viewMode}`}>{files.map((file) => <WorkspaceItem key={file.id} {...itemProps(file, "file")} />)}</div>
            </> : !filesError && <EmptyState title={folderId && foldersError ? "This folder isn’t available" : searchQuery || hasFilters ? "No files found" : favourite ? "Keep your important files close" : "Make room for your next idea"} description={folderId && foldersError ? "Retry the folder request above, or return to My files." : hasFilters ? "Try fewer file filters or clear them to see more." : searchQuery ? "Try a different name or clear your search." : favourite ? "Star your own files from My files to find them here." : "Upload your first file. Everything you add here will have a place."}>
              <Button disabled={!!folderId && foldersLoading} icon={folderId && foldersError ? "folder" : hasFilters || searchQuery ? "close" : favourite ? "folder" : "upload"} onClick={() => folderId && foldersError ? navigate("/dashboard") : hasFilters ? setFilterSelection({ ...EMPTY_FILE_FILTERS }) : searchQuery ? setSearchQuery("") : favourite ? navigate("/dashboard") : setIsUploadOpen(true)}>{folderId && foldersError ? "Back to My files" : hasFilters ? "Clear filters" : searchQuery ? "Clear search" : favourite ? "Go to My files" : "Upload files"}</Button>
            </EmptyState>}
            {!filesLoading && !filesError && <PaginationControls page={page} limit={limit} totalCount={pagination.totalCount} totalPages={pagination.totalPages} onPageChange={setPage} onLimitChange={setLimit} />}
          </div>
          {inspectedItem && <WorkspaceDetails key={`${inspection.type}:${inspectedItem.id}`} item={inspectedItem} type={inspection.type} sharingRevision={sharingRevision} folderName={searchQuery || favourite || allFolders ? inspectedItem.folder?.name || (inspectedItem.folderId ? "Folder" : "My files") : breadcrumbs.at(-1)?.name || "My files"} onClose={closeInspection} onOpen={() => open(inspectedItem, inspection.type)} onShare={inspection.type === "file" ? () => setShareFile(inspectedItem) : undefined} />}
        </div>
      </section>

      {hasSelection && <aside className="vd-workspace-batch" aria-label="Batch actions toolbar">
        <span role="status">{selectedFileIds.size + selectedFolderIds.size} selected <small>{totalSelectedSize > 0 && ` · ${formatBytes(totalSelectedSize)}`}</small></span>
        <Button variant="quiet" onClick={handleSelectAll} disabled={isBatchProcessing}>{isAllSelected ? "Deselect all" : "Select all"}</Button>
        {selectedFileIds.size > 0 && <Button variant="secondary" icon="download" onClick={handleBatchDownload} loading={isBatchProcessing}>Download</Button>}
        <Button variant="danger" icon="trash" onClick={() => setIsBatchTrashOpen(true)} disabled={isBatchProcessing}>Move to Trash</Button>
        <IconButton label="Clear selection" icon="close" onClick={handleClearSelection} disabled={isBatchProcessing} />
      </aside>}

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
        folderName={folderId ? breadcrumbs.at(-1)?.name || "Folder" : "My files"}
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

    </section>
  );
}
