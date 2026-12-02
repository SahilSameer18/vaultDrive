import { useState, useCallback, useEffect } from "react";
import { filesApi } from "../api/files.api";
import { useLatestRequest } from "./useLatestRequest";
import { useSearch } from "../context/SearchContext";

const EMPTY = [];

export function useFiles(folderId = null) {
  const [files, setFiles]         = useState([]);
  const { debouncedSearchQuery } = useSearch();
  const scope = JSON.stringify([folderId, debouncedSearchQuery?.trim() || ""]);
  const [loadedScope, setLoadedScope] = useState(scope);
  const [query, setQuery] = useState({ scope, page: 1, limit: 20, sortBy: "createdAt", sortOrder: "desc" });
  const { limit, sortBy, sortOrder } = query;
  const page = query.scope === scope ? query.page : 1;
  const setPage = useCallback((value) => setQuery((prev) => ({ ...prev, scope, page: value })), [scope]);
  const setLimit = (value) => setQuery((prev) => ({ ...prev, scope, limit: value, page: 1 }));
  const setSortBy = (value) => setQuery((prev) => ({ ...prev, scope, sortBy: value, page: 1 }));
  const setSortOrder = (value) => setQuery((prev) => ({ ...prev, scope, sortOrder: value, page: 1 }));
  const [pagination, setPagination] = useState({ page: 1, limit: 20, totalCount: 0, totalPages: 1 });
  const { run, cancel, loading, error } = useLatestRequest();
  const fetchFiles = useCallback((targetFolderId = folderId) => run(
    (signal) => filesApi.list(debouncedSearchQuery?.trim() ? null : (targetFolderId || "root"), {
      search: debouncedSearchQuery?.trim() || undefined, sortBy, sortOrder, page, limit,
    }, { signal }),
    (res) => {
      const data = res.data.data;
      const lastPage = Math.max(1, data.pagination?.totalPages || 1);
      if (page > lastPage) { setPage(lastPage); return; }
      setLoadedScope(scope); setFiles(data.files || []);
      if (data.pagination) setPagination(data.pagination);
    },
  ), [folderId, debouncedSearchQuery, sortBy, sortOrder, page, limit, setPage, run, scope]);
  useEffect(() => { fetchFiles(); return cancel; }, [fetchFiles, cancel]);

  // Upload file directly to Cloudinary with signature & progress
  const uploadFile = async (file, currentFolderId = folderId, onProgress) => {
    const res = await filesApi.uploadDirectToCloudinary(
      file,
      currentFolderId,
      (evt) => {
        if (onProgress && evt.percent !== undefined) {
          onProgress(evt.percent);
        }
      }
    );

    const newFile = res.data.data.file;
    setFiles((prev) => [newFile, ...prev]);
    return newFile;
  };

  // Toggle privacy status via share-link generate/revoke endpoints so isPublic and shareToken stay 100% in sync!
  const togglePrivacy = async (fileId, currentIsPublic) => {
    if (!currentIsPublic) {
      // Make Public: generate share link (backend sets isPublic=true & creates shareToken)
      const res = await filesApi.generateShareLink(fileId);
      const { shareToken } = res.data.data;
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId ? { ...f, isPublic: true, shareToken } : f
        )
      );
      return { id: fileId, isPublic: true, shareToken };
    } else {
      // Make Private: revoke share link (backend sets isPublic=false & clears shareToken)
      await filesApi.revokeShareLink(fileId);
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId ? { ...f, isPublic: false, shareToken: null } : f
        )
      );
      return { id: fileId, isPublic: false, shareToken: null };
    }
  };

  // Delete file
  const deleteFile = async (fileId) => {
    await filesApi.delete(fileId);
  };

  // Rename file
  const renameFile = async (fileId, newName) => {
    const res = await filesApi.update(fileId, { name: newName });
    const updatedFile = res.data.data.file;
    setFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, ...updatedFile } : f))
    );
    return updatedFile;
  };

  // Update single file in state (e.g. after ShareModal update)
  const updateFileInState = (updatedFile) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === updatedFile.id ? { ...f, ...updatedFile } : f))
    );
  };

  return {
    files: loadedScope === scope ? files : EMPTY,
    loading,
    error,
    sortBy,
    sortOrder,
    page,
    limit,
    pagination,
    setSortBy,
    setSortOrder,
    setPage,
    setLimit,
    fetchFiles,
    uploadFile,
    togglePrivacy,
    deleteFile,
    renameFile,
    updateFileInState,
  };
}