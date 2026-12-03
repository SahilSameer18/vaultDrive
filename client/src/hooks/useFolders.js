import { useState, useCallback, useEffect, useMemo } from "react";
import { foldersApi } from "../api/folders.api";
import { useLatestRequest } from "./useLatestRequest";
import { useSearch } from "../context/SearchContext";

export function useFolders(currentFolderId = null, { favourite = false } = {}) {
  const [folders, setFolders]         = useState([]);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const { run, cancel, loading, error } = useLatestRequest();
  const { searchQuery, debouncedSearchQuery } = useSearch();

  const scope = JSON.stringify([currentFolderId, debouncedSearchQuery?.trim() || "", favourite]);
  const [query, setQuery] = useState({ scope, page: 1 });
  const page = query.scope === scope ? query.page : 1;
  const limit = 12;
  const [pagination, setPagination] = useState({ page: 1, limit, totalCount: 0, totalPages: 1 });
  const setPage = useCallback((value) => setQuery({ scope, page: value }), [scope]);
  const [loadedScope, setLoadedScope] = useState(scope);

  // Fetch subfolders and ancestor breadcrumbs for current directory
  const fetchFolders = useCallback((targetFolderId = currentFolderId) => run(async (signal) => {
    if (favourite) {
      const res = await foldersApi.list(null, { signal, params: { favourite: "true", search: debouncedSearchQuery?.trim() || undefined, page, limit } });
      return { folders: res.data.data.folders || [], breadcrumbs: [], pagination: res.data.data.pagination };
    }
    if (debouncedSearchQuery?.trim()) {
      const res = await foldersApi.list(null, { signal });
      return { folders: res.data.data.folders || [], breadcrumbs: [{ id: null, name: "Search" }] };
    }
    if (targetFolderId) {
      const res = await foldersApi.getById(targetFolderId, { signal });
      return { folders: res.data.data.folder?.children || [], breadcrumbs: res.data.data.folder?.breadcrumbs || [] };
    }
    const res = await foldersApi.list("root", { signal });
    return { folders: res.data.data.folders || [], breadcrumbs: [{ id: null, name: "Home" }] };
  }, (data) => {
    const lastPage = Math.max(1, data.pagination?.totalPages || 1);
    if (favourite && page > lastPage) { setPage(lastPage); return; }
    setLoadedScope(scope); setFolders(data.folders); setBreadcrumbs(data.breadcrumbs);
    if (data.pagination) setPagination(data.pagination);
  }), [currentFolderId, debouncedSearchQuery, run, scope, favourite, page, setPage]);
  useEffect(() => { fetchFolders(); return cancel; }, [fetchFolders, cancel]);

  // Create new subfolder
  const createFolder = async (name, parentId = currentFolderId) => {
    const res = await foldersApi.create({ name, parentId });
    const newFolder = res.data.data.folder;
    if (!favourite) setFolders((prev) => [newFolder, ...prev]);
    return newFolder;
  };

  // Rename folder
  const renameFolder = async (folderId, name) => {
    const res = await foldersApi.update(folderId, { name });
    const updated = res.data.data.folder;
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, name: updated.name } : f))
    );
    return updated;
  };

  // Delete folder
  const deleteFolder = async (folderId) => {
    await foldersApi.delete(folderId);
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
  };

  const updateFolderInState = (updated) => setFolders((prev) => prev.map((folder) => folder.id === updated.id ? { ...folder, ...updated } : folder));

  const removeFolderFromState = (id) => {
    setFolders((prev) => prev.filter((folder) => folder.id !== id));
    if (favourite) setPagination((prev) => ({ ...prev, totalCount: Math.max(0, prev.totalCount - 1), totalPages: Math.max(1, Math.ceil((prev.totalCount - 1) / limit)) }));
  };
  // Favourites search/counts come from the server before its independent paging.
  const filteredFolders = useMemo(() => {
    if (loadedScope !== scope) return [];
    if (favourite) return folders;
    return folders.filter((folder) => folder.name?.toLowerCase().includes((searchQuery || "").toLowerCase().trim()));
  }, [folders, searchQuery, loadedScope, scope, favourite]);

  return {
    folders: filteredFolders,
    allFolders: folders,
    breadcrumbs,
    loading,
    error,
    fetchFolders, pagination: loadedScope === scope ? pagination : { page, limit, totalCount: 0, totalPages: 1 }, page, setPage, updateFolderInState, removeFolderFromState,
    createFolder,
    renameFolder,
    deleteFolder,
  };
}
