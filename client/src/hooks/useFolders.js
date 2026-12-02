import { useState, useCallback, useEffect, useMemo } from "react";
import { foldersApi } from "../api/folders.api";
import { useLatestRequest } from "./useLatestRequest";
import { useSearch } from "../context/SearchContext";

export function useFolders(currentFolderId = null) {
  const [folders, setFolders]         = useState([]);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const { run, cancel, loading, error } = useLatestRequest();
  const { searchQuery, debouncedSearchQuery } = useSearch();

  const scope = JSON.stringify([currentFolderId, debouncedSearchQuery?.trim() || ""]);
  const [loadedScope, setLoadedScope] = useState(scope);

  // Fetch subfolders and ancestor breadcrumbs for current directory
  const fetchFolders = useCallback((targetFolderId = currentFolderId) => run(async (signal) => {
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
  }, (data) => { setLoadedScope(scope); setFolders(data.folders); setBreadcrumbs(data.breadcrumbs); }), [currentFolderId, debouncedSearchQuery, run, scope]);
  useEffect(() => { fetchFolders(); return cancel; }, [fetchFolders, cancel]);

  // Create new subfolder
  const createFolder = async (name, parentId = currentFolderId) => {
    const res = await foldersApi.create({ name, parentId });
    const newFolder = res.data.data.folder;
    setFolders((prev) => [newFolder, ...prev]);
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

  // Filtered subfolders by global search query
  const filteredFolders = useMemo(() => (loadedScope === scope ? folders : []).filter((f) =>
    f.name?.toLowerCase().includes((searchQuery || "").toLowerCase().trim())
  ), [folders, searchQuery, loadedScope, scope]);

  return {
    folders: filteredFolders,
    allFolders: folders,
    breadcrumbs,
    loading,
    error,
    fetchFolders,
    createFolder,
    renameFolder,
    deleteFolder,
  };
}
