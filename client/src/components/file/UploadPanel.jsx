import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "../../hooks/useDialog";
import { useUploads } from "../../context/UploadContext";
import { formatBytes } from "../../utils/formatters";
import { Button, IconButton } from "../ui/foundations";
import "../../styles/uploads.css";

const labels = { QUEUED: "Queued", SIGNING: "Preparing", UPLOADING: "Uploading", CONFIRMING: "Confirming save", SAVED: "Saved", FAILED: "Failed", CANCELLED: "Cancelled", UNCERTAIN: "Save needs checking" };

export default function UploadPanel() {
  const uploads = useUploads();
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const close = () => uploads.setExpanded(false);
  const dialog = useDialog(mobile && uploads.expanded && !!uploads.items.length, close, "Uploads");
  if (!uploads.items.length) return null;
  const saved = uploads.items.filter((item) => item.status === "SAVED").length;
  const count = uploads.items.length;
  const summary = `${saved} of ${count} saved${uploads.unsettled ? ` · ${uploads.unsettled} unfinished` : ""}`;
  const transferred = uploads.items.reduce((sum, item) => sum + item.size * item.progress / 100, 0);
  const total = uploads.items.reduce((sum, item) => sum + item.size, 0);
  const panel = <section {...(mobile && uploads.expanded ? dialog : {})} className={`vd-surface vd-upload-panel ${uploads.expanded ? "vd-upload-panel--expanded" : ""}`} aria-label={mobile && uploads.expanded ? undefined : "Upload status"}>
    <p className="sr-only" role="status">{summary}</p>
    <header><button type="button" className="vd-upload-panel__summary" onClick={() => uploads.setExpanded(!uploads.expanded)} aria-expanded={uploads.expanded}><strong>Uploads</strong><span>{summary}</span></button>{uploads.expanded && <IconButton label="Minimize uploads" icon="close" onClick={close} />}</header>
    {uploads.expanded && <>
      <p className="vd-upload-panel__progress">{formatBytes(transferred)} of {formatBytes(total)} transferred. Files are saved only after confirmation.</p>
      <div className="vd-upload-panel__items">{uploads.items.map((item) => <article key={item.id} className="vd-upload-item">
        <div className="vd-upload-item__name"><strong title={item.name}>{item.name}</strong><span>{formatBytes(item.size)} · {item.folderLabel}</span></div>
        <div className="vd-upload-item__state"><span>{labels[item.status]}{item.cancelRequested && item.status === "CONFIRMING" ? " · cancellation requested" : ""}</span>{["UPLOADING", "CONFIRMING", "SAVED"].includes(item.status) && <span>{Math.round(item.progress)}%</span>}</div>
        {["UPLOADING", "CONFIRMING", "SAVED"].includes(item.status) && <progress max="100" value={item.progress} aria-label={`${item.name}: transferred`} />}
        {item.error && <p className={item.status === "SAVED" ? "vd-muted" : "vd-upload-item__error"}>{item.error}</p>}
        <div className="vd-upload-item__actions">
          {["QUEUED", "SIGNING", "UPLOADING", "CONFIRMING"].includes(item.status) && <Button variant="quiet" size="sm" disabled={item.cancelRequested} onClick={() => uploads.cancel(item.id)}>Cancel</Button>}
          {["FAILED", "UNCERTAIN"].includes(item.status) && <Button variant="secondary" size="sm" onClick={() => uploads.retry(item.id)}>{item.status === "UNCERTAIN" ? "Check save" : "Retry"}</Button>}
          {item.status === "FAILED" && item.folderId && <Button variant="quiet" size="sm" onClick={() => uploads.retry(item.id, { folderId: null, folderLabel: "My files" })}>Retry in My files</Button>}
          {["SAVED", "CANCELLED", "FAILED", "UNCERTAIN"].includes(item.status) && <Button variant="quiet" size="sm" onClick={() => uploads.remove(item.id)}>{item.status === "UNCERTAIN" ? "Dismiss tracking" : "Remove"}</Button>}
        </div>
      </article>)}</div>
      <footer><Button variant="quiet" size="sm" onClick={uploads.clearFinished}>Clear finished</Button>{uploads.unsettled > 0 && <Button variant="quiet" size="sm" onClick={uploads.cancelRemaining}>Cancel remaining</Button>}</footer>
      <p className="vd-upload-panel__note">Minimizing keeps uploads running. Closing or refreshing this tab loses the queue. Dismissing tracking does not delete files.</p>
    </>}
  </section>;
  return createPortal(<div className={`vd-design vd-upload-root ${mobile && uploads.expanded ? "vd-upload-root--modal" : ""}`} {...(mobile && uploads.expanded ? { "data-dialog-root": true } : {})}>{mobile && uploads.expanded && <div className="vd-upload-backdrop" onClick={close} />}{panel}</div>, document.body);
}
