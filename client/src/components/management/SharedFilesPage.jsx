import { useCallback, useEffect, useMemo, useState } from "react";
import { filesApi } from "../../api/files.api";
import { useLatestRequest } from "../../hooks/useLatestRequest";
import { useSearch } from "../../context/SearchContext";
import { useToast } from "../ui/Toast";
import { Badge, Button, TextField } from "../ui/foundations";
import { EmptyState } from "../ui/feedback";
import FileSkeleton from "../ui/FileSkeleton";
import RequestError from "../ui/RequestError";
import FilePreviewModal from "../file/FilePreviewModal";
import ShareModal from "../file/ShareModal";
import SharedFileCollection from "./SharedFileCollection";
import "../../styles/sharing.css";

export default function SharedFilesPage({ incoming = false }) {
  const [files, setFiles] = useState([]);
  const [previewId, setPreviewId] = useState(null);
  const [manageFile, setManageFile] = useState(null);
  const { searchQuery, setSearchQuery } = useSearch();
  const { addToast } = useToast();
  const { run, cancel, loading, error } = useLatestRequest();
  const load = useCallback(() => run(() => incoming ? filesApi.getSharedWithMe() : filesApi.getSharedByMe(), (response) => setFiles(response.data.data.files || [])), [incoming, run]);
  useEffect(() => {
    load(); window.addEventListener("vault:files-changed", load); window.addEventListener("vault:notifications-changed", load); window.addEventListener("focus", load);
    return () => { cancel(); window.removeEventListener("vault:files-changed", load); window.removeEventListener("vault:notifications-changed", load); window.removeEventListener("focus", load); };
  }, [load, cancel]);
  const filtered = useMemo(() => files.filter((file) => !file.purgeRequestedAt && file.name.toLowerCase().includes(searchQuery.trim().toLowerCase())), [files, searchQuery]);
  const publicCount = files.filter((file) => file.isPublic).length;
  const accountCount = files.filter((file) => file.accountShared || file.sharedWith?.length > 0).length;
  const previewFile = files.find((file) => file.id === previewId);
  return <section className="vd-design vd-management-page">
    <header className="vd-management-header"><div><h1 className="vd-title">{incoming ? "Shared with me" : "Shared by me"}</h1><p>{incoming ? "Files other people have shared with your account." : "Manage public links and the people who can access your files."}</p></div><Button variant="secondary" onClick={load} loading={loading}>Refresh</Button></header>
    <div className="vd-sharing-toolbar"><TextField label="Search shared files" type="search" placeholder="Find a file by name" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
      {!incoming && !loading && !error && <div className="vd-sharing-summary"><Badge>{files.length} files</Badge><Badge tone="accent">{publicCount} public links</Badge><Badge tone="neutral">{accountCount} account-shared</Badge></div>}
    </div>
    <div className="vd-surface vd-management-workbench" data-surface="charcoal" aria-busy={loading}>
      <RequestError message={error} onRetry={load} />
      {loading && !files.length ? <FileSkeleton viewMode="list" /> : filtered.length ? <><div className="vd-sharing-toolbar"><p>{filtered.length} {searchQuery ? "matching " : ""}{filtered.length === 1 ? "file" : "files"}</p>{loading && <span className="vd-muted" role="status">Updating…</span>}</div><SharedFileCollection files={filtered} incoming={incoming} onOpen={(file) => setPreviewId(file.id)} onManage={incoming ? undefined : setManageFile} onError={(message) => addToast(message, "error")} /></> : !error && <EmptyState title={searchQuery ? "No matching files" : incoming ? "Nothing shared with you yet" : "Your files, shared on your terms"} description={searchQuery ? "Try another name or clear your search." : incoming ? "Files shared directly with your account will appear here. Public links are opened separately." : "Create a public link or grant account access from any file’s Share action."}>{searchQuery && <Button variant="secondary" onClick={() => setSearchQuery("")}>Clear search</Button>}</EmptyState>}
    </div>
    <ShareModal isOpen={!!manageFile} file={manageFile} onClose={() => setManageFile(null)} onShareUpdate={(updated) => { setManageFile(updated); setFiles((current) => current.map((file) => file.id === updated.id ? { ...file, ...updated } : file)); load(); }} />
    <FilePreviewModal isOpen={!!previewFile} file={previewFile} onClose={() => setPreviewId(null)} />
  </section>;
}
