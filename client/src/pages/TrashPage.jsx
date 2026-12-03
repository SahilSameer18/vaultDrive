import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { trashApi } from "../api/trash.api";
import { useLatestRequest } from "../hooks/useLatestRequest";
import { formatBytes, formatDate } from "../utils/formatters";
import { FileCategoryIcon } from "../utils/fileIcons";
import FileSkeleton from "../components/ui/FileSkeleton";
import DeleteConfirmModal from "../components/ui/DeleteConfirmModal";
import RequestError from "../components/ui/RequestError";
import { Button, Badge } from "../components/ui/foundations";
import { EmptyState } from "../components/ui/feedback";
import Icon from "../components/ui/Icon";
import "../styles/trash-storage.css";

export default function TrashPage() {
  const [path, setPath] = useState([]);
  const folder = path.at(-1);
  const scope = folder?.id || "root";
  const [collection, setCollection] = useState({ scope: null, folders: [], files: [], totalItems: 0, totalBytes: 0 });
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);
  const [target, setTarget] = useState(null);
  const action = useRef(false);
  const heading = useRef(null);
  const restoreFocus = useRef(false);
  const { run, cancel, loading, error } = useLatestRequest();
  const loadTrash = useCallback(() => run(() => folder ? trashApi.getFolderById(folder.id) : trashApi.list(), (response) => {
    const data = response.data.data;
    setCollection(folder ? { scope, folders: data.folder.children || [], files: data.folder.files || [], totalItems: 0, totalBytes: 0 }
      : { scope, folders: data.folders || [], files: data.files || [], totalItems: data.totalTrashedItems || 0, totalBytes: data.totalTrashedBytes || 0 });
  }), [run, scope, folder]);
  useEffect(() => { loadTrash(); return cancel; }, [loadTrash, cancel]);
  useEffect(() => { if (restoreFocus.current && !loading) { heading.current?.focus(); restoreFocus.current = false; } }, [loading, collection]);
  const items = collection.scope === scope ? collection : { folders: [], files: [] };
  const empty = !items.folders.length && !items.files.length;
  const afterMutation = async () => {
    window.dispatchEvent(new CustomEvent("vault:files-changed"));
    restoreFocus.current = true;
    await loadTrash();
  };
  const restore = async (item, type) => {
    if (action.current || item.purgeRequestedAt) return;
    action.current = true; setBusy(item.id); setNotice(null);
    try {
      const response = await trashApi.restore(item.id, type);
      const location = response.data.data?.restoredTo;
      setNotice({ kind: "success", text: location === "root" ? `“${item.name}” restored to My files. Its original folder is unavailable or it was already at the root.` : location === "folder" ? `“${item.name}” restored to its original folder.` : response.data.message || `“${item.name}” restored.` });
      await afterMutation();
    } catch (reason) { setNotice({ kind: "error", text: reason.response?.data?.message || "Unable to restore this item. Try again." }); }
    finally { action.current = false; setBusy(null); }
  };
  const remove = async () => {
    if (action.current || !target) return;
    action.current = true; setBusy(target.id || "all"); setNotice(null);
    try {
      const response = target.all ? await trashApi.emptyTrash() : await trashApi.deletePermanently(target.id, target.type);
      const result = response.data.data || {};
      setNotice({ kind: "success", text: result.purgedFiles !== undefined ? `Permanently deleted ${result.purgedFiles} file(s) and ${result.purgedFolders || 0} folder(s).` : "Permanent deletion completed." });
      await afterMutation();
    } catch (reason) {
      const result = reason.response?.data?.data;
      const text = result?.failedFiles ? `${result.purgedFiles || 0} file(s) deleted; ${result.failedFiles} could not be deleted. Remaining items stay in Trash and still use storage. Retry to finish.` : reason.response?.data?.message || "Unable to finish deletion. Nothing is reported as cleared until the server confirms it.";
      setNotice({ kind: "error", text });
      await afterMutation();
      throw new Error(text, { cause: reason });
    } finally { action.current = false; setBusy(null); }
  };
  const renderItem = (item, type) => {
    const pending = !!item.purgeRequestedAt;
    return <article className="vd-trash-row" key={`${type}:${item.id}`}>
      <span className="vd-trash-row__icon" aria-hidden="true">{type === "folder" ? <Icon name="folder" size={26} /> : <FileCategoryIcon mimetype={item.mimeType} className="vd-trash-type-icon" />}</span>
      <div className="vd-trash-row__name">
        {type === "folder" ? <button type="button" onClick={() => { setPath((value) => [...value, item]); setNotice(null); }} disabled={!!busy}>{item.name}</button> : <h3 title={item.name}>{item.name}</h3>}
        <p>{type === "file" ? formatBytes(item.size) : item._count ? `${item._count.files + item._count.children} direct items` : "Folder"} · Deleted {formatDate(item.deletedAt) || "recently"}</p>
        {pending && <Badge tone="warning">Deletion started · restore unavailable</Badge>}
      </div>
      <div className="vd-trash-row__actions">
        <Button variant="secondary" disabled={!!busy || pending} loading={busy === item.id && !target} onClick={() => restore(item, type)}>Restore</Button>
        <Button variant="quiet" className="vd-trash-delete" disabled={!!busy} onClick={() => setTarget({ id: item.id, type, name: item.name })}>{pending ? "Retry deletion" : "Permanently delete"}</Button>
      </div>
    </article>;
  };
  return <section className="vd-design vd-management-page vd-trash-page">
    <header className="vd-management-header">
      <div><h1 ref={heading} tabIndex={-1} className="vd-title">{folder ? folder.name : "Trash"}</h1><p>Restore what you still need. Remove what you are ready to let go.</p></div>
      <div className="vd-inline"><Button variant="secondary" disabled={!!busy} loading={loading} onClick={loadTrash}>Refresh</Button>{!folder && <Button variant="danger" icon="trash" disabled={empty || loading || !!error || !!busy} onClick={() => setTarget({ all: true, name: `${collection.totalItems} items, including folder contents` })}>Empty Trash</Button>}</div>
    </header>
    <nav className="vd-trash-path" aria-label="Trash navigation"><Link to="/dashboard">My files</Link><span aria-hidden="true">/</span><button type="button" onClick={() => setPath([])} aria-current={!folder ? "page" : undefined} disabled={!!busy}>Trash</button>{path.map((entry, index) => <span className="vd-trash-path__entry" key={entry.id}><span aria-hidden="true">/</span><button type="button" onClick={() => setPath(path.slice(0, index + 1))} aria-current={index === path.length - 1 ? "page" : undefined} disabled={!!busy}>{entry.name}</button></span>)}</nav>
    {notice && <div className={`vd-feedback ${notice.kind === "error" ? "vd-feedback--error" : "vd-trash-success"}`} role={notice.kind === "error" ? "alert" : "status"}>{notice.text}</div>}
    <div className="vd-trash-explainer"><Icon name="info" size={20} /><p>Items stay here until restored or permanently deleted. Trash still uses storage. If an original folder is missing or in Trash, restore returns the item to My files.</p></div>
    <div className="vd-surface vd-management-workbench vd-trash-collection" data-surface="charcoal" aria-busy={loading}>
      <div className="vd-trash-collection__heading"><h2>{folder ? "Folder contents" : "Deleted items"}</h2>{!folder && collection.scope === scope && <p>{collection.totalItems} total items · {formatBytes(collection.totalBytes)}</p>}{loading && !empty && <span role="status">Updating…</span>}</div>
      <RequestError message={error} onRetry={loadTrash} />
      {loading && empty ? <FileSkeleton count={5} viewMode="list" /> : empty && !error ? <EmptyState icon="trash" title={folder ? "This folder is empty" : "Your Trash is empty"} description={folder ? "No deleted files or folders are inside this folder." : "Files and folders you delete will appear here."}>{folder && <Button variant="secondary" onClick={() => setPath(path.slice(0, -1))}>Back to parent</Button>}</EmptyState> : <>{items.folders.map((item) => renderItem(item, "folder"))}{items.files.map((item) => renderItem(item, "file"))}</>}
    </div>
    <DeleteConfirmModal isOpen={!!target} onClose={() => setTarget(null)} title={target?.all ? "Empty Trash permanently?" : "Permanently delete this item?"} description={target?.all ? "This permanently deletes every item in Trash, including nested contents. Failed provider deletions remain visible for retry." : "This permanently deletes the selected item and any contents. It cannot be restored afterward."} itemName={target?.name} confirmText={target?.all ? "Empty Trash permanently" : "Permanently delete"} isPermanent onConfirm={remove} />
  </section>;
}
