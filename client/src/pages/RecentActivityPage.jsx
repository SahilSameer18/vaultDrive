import { useCallback, useEffect, useRef, useState } from "react";
import { filesApi } from "../api/files.api";
import { useSearch } from "../context/SearchContext";
import { useLatestRequest } from "../hooks/useLatestRequest";
import { Button, TextField } from "../components/ui/foundations";
import { EmptyState } from "../components/ui/feedback";
import { useToast } from "../components/ui/Toast";
import FileSkeleton from "../components/ui/FileSkeleton";
import RequestError from "../components/ui/RequestError";
import FilePreviewModal from "../components/file/FilePreviewModal";
import ShareModal from "../components/file/ShareModal";
import SharedFileCollection from "../components/management/SharedFileCollection";
import "../styles/sharing.css";

export default function RecentActivityPage() {
  const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSearch();
  const scope = debouncedSearchQuery.trim();
  const [query, setQuery] = useState({ scope, page: 1 });
  const page = query.scope === scope ? query.page : 1;
  const [result, setResult] = useState({ scope: null, files: [], pagination: { totalCount: 0, totalPages: 1 } });
  const files = result.scope === scope ? result.files : [];
  const [previewId, setPreviewId] = useState(null);
  const [manageFile, setManageFile] = useState(null);
  const [pendingFavourite, setPendingFavourite] = useState(null);
  const favouriteLock = useRef(false);
  const { addToast } = useToast();
  const { run, cancel, loading, error } = useLatestRequest();
  const load = useCallback(() => run((signal) => filesApi.list(null, { page, limit: 12, sortBy: "createdAt", sortOrder: "desc", search: scope || undefined }, { signal }), (response) => {
    const data = response.data.data;
    if (page > Math.max(1, data.pagination?.totalPages || 1)) { setQuery({ scope, page: Math.max(1, data.pagination?.totalPages || 1) }); return; }
    setResult({ scope, files: data.files || [], pagination: data.pagination || { totalCount: data.files?.length || 0, totalPages: 1 } });
  }), [page, scope, run]);
  useEffect(() => { load(); window.addEventListener("vault:files-changed", load); return () => { cancel(); window.removeEventListener("vault:files-changed", load); }; }, [load, cancel]);
  const favourite = async (file) => {
    if (favouriteLock.current) return;
    favouriteLock.current = true; setPendingFavourite(file.id);
    try {
      const response = await filesApi.setFavourite(file.id, !file.isFavourite);
      setResult((current) => ({ ...current, files: current.files.map((entry) => entry.id === file.id ? { ...entry, ...response.data.data.file } : entry) }));
      window.dispatchEvent(new CustomEvent("vault:favourites-changed"));
    } catch (reason) { addToast(reason.response?.data?.message || "Couldn’t update favourite. Try again.", "error"); }
    finally { favouriteLock.current = false; setPendingFavourite(null); }
  };
  const preview = files.find((file) => file.id === previewId);
  return <section className="vd-design vd-management-page">
    <header className="vd-management-header"><div><h1 className="vd-title">Recent uploads</h1><p>Your latest files across every folder, newest first.</p></div><Button variant="secondary" onClick={load} loading={loading}>Refresh</Button></header>
    <div className="vd-sharing-toolbar"><TextField label="Search recent uploads" type="search" value={searchQuery} placeholder="Find a file by name" onChange={(event) => setSearchQuery(event.target.value)} /></div>
    <div className="vd-surface vd-management-workbench" data-surface="charcoal" aria-busy={loading}>
      <RequestError message={error} onRetry={load} />
      {loading && !files.length ? <FileSkeleton viewMode="list" /> : files.length ? <><SharedFileCollection key={`${scope}:${page}`} files={files} onOpen={(file) => setPreviewId(file.id)} onManage={setManageFile} onFavourite={favourite} pendingFavourite={pendingFavourite} onError={(message) => addToast(message, "error")} />
        <nav className="vd-sharing-pagination" aria-label="Recent uploads pages"><span>{(page - 1) * 12 + 1}–{Math.min(page * 12, result.pagination.totalCount)} of {result.pagination.totalCount} files</span><div><Button variant="secondary" size="sm" disabled={loading || page <= 1} onClick={() => setQuery({ scope, page: page - 1 })}>Previous</Button><span>{page} / {Math.max(1, result.pagination.totalPages)}</span><Button variant="secondary" size="sm" disabled={loading || page >= result.pagination.totalPages} onClick={() => setQuery({ scope, page: page + 1 })}>Next</Button></div></nav>
      </> : !error && <EmptyState title={scope ? "No matching uploads" : "Your next upload starts here"} description={scope ? "Try another file name." : "Files you upload to any folder appear here, newest first."}>{scope && <Button variant="secondary" onClick={() => setSearchQuery("")}>Clear search</Button>}</EmptyState>}
    </div>
    <ShareModal isOpen={!!manageFile} file={manageFile} onClose={() => setManageFile(null)} onShareUpdate={(updated) => { setManageFile(updated); load(); }} />
    <FilePreviewModal isOpen={!!preview} file={preview} onClose={() => setPreviewId(null)} />
  </section>;
}
