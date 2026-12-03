import { useEffect, useRef, useState } from "react";
import { Badge, Button, IconButton } from "../ui/foundations";
import { Dialog } from "../ui/overlays";
import { FileCategoryIcon } from "../../utils/fileIcons";
import { formatBytes, formatDate } from "../../utils/formatters";
import { handleFileDownload } from "../../utils/download";
import "../../styles/sharing.css";

function FileFacts({ file, incoming, onOpen, onClose }) {
  return <><div className="vd-dialog-header"><h2>File details</h2><IconButton label="Close details" icon="close" onClick={onClose} /></div>
    <div className="vd-shared-details-cover"><FileCategoryIcon mimetype={file.mimeType} className="vd-shared-details-icon" /></div>
    <h3 className="vd-shared-details-name">{file.name}</h3>
    <dl className="vd-shared-facts"><div><dt>Type</dt><dd>{file.mimeType || "File"}</dd></div><div><dt>Size</dt><dd>{formatBytes(file.size)}</dd></div>
      <div><dt>Uploaded</dt><dd>{formatDate(file.createdAt) || "Not available"}</dd></div>
      {file.updatedAt && <div><dt>Modified</dt><dd>{formatDate(file.updatedAt)}</dd></div>}
      <div><dt>Owner</dt><dd>{file.user?.username || file.user?.email || (incoming ? "Not available" : "You")}</dd></div>
      {file.sharedAt && <div><dt>Shared</dt><dd>{formatDate(file.sharedAt)}</dd></div>}
      {!incoming && <><div><dt>Public link</dt><dd>{file.isPublic ? "Active" : "Off"}</dd></div><div><dt>Account access</dt><dd>{file.sharedWith?.length ? `${file.sharedWith.length} accounts` : file.accountShared ? "Enabled" : "None"}</dd></div></>}
    </dl><Button icon="eye" onClick={onOpen}>Open file</Button></>;
}

export default function SharedFileCollection({ files, incoming = false, onOpen, onManage, onFavourite, pendingFavourite, onError }) {
  const [inspected, setInspected] = useState(null);
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 1279px)").matches);
  const [downloading, setDownloading] = useState(new Set());
  const busy = useRef(new Set()), pointer = useRef("mouse"), trigger = useRef(null);
  const collection = useRef(null);
  const file = files.find((entry) => entry.id === inspected);
  useEffect(() => { const query = window.matchMedia("(max-width: 1279px)"); const update = () => setNarrow(query.matches); query.addEventListener("change", update); return () => query.removeEventListener("change", update); }, []);
  const close = () => { setInspected(null); (trigger.current?.isConnected ? trigger.current : collection.current)?.focus(); };
  const inspect = (entry) => { trigger.current = document.activeElement; setInspected(entry.id); };
  const download = async (entry) => {
    if (busy.current.has(entry.id)) return;
    busy.current.add(entry.id); setDownloading(new Set(busy.current));
    try { await handleFileDownload(entry.url, entry.name); }
    catch (error) { onError(error.message || "Unable to start download."); }
    finally { busy.current.delete(entry.id); setDownloading(new Set(busy.current)); }
  };
  return <div className="vd-shared-collection" ref={collection} tabIndex={-1}>
    <div className="vd-shared-rows">{files.map((entry) => <div key={entry.id} role="group" tabIndex={0} aria-label={entry.name} className={`vd-shared-row ${inspected === entry.id ? "is-inspected" : ""}`}
      onPointerDown={(event) => { pointer.current = event.pointerType; }}
      onClick={(event) => { if (event.target.closest("button, a")) return; event.currentTarget.focus(); if (pointer.current === "touch" || window.matchMedia("(max-width: 767px)").matches) onOpen(entry); else inspect(entry); }}
      onDoubleClick={(event) => { if (!event.target.closest("button, a") && pointer.current !== "touch") onOpen(entry); }}
      onKeyDown={(event) => { if (event.target === event.currentTarget && event.key === "Enter") { event.preventDefault(); onOpen(entry); } }}>
      <div className="vd-shared-row__file"><span className="vd-shared-row__icon"><FileCategoryIcon mimetype={entry.mimeType} className="vd-shared-file-icon" /></span><div><strong title={entry.name}>{entry.name}</strong><span>{formatBytes(entry.size)} · Uploaded {formatDate(entry.createdAt)}</span>{incoming && <span>From {entry.user?.username || entry.user?.email || "another account"}</span>}</div></div>
      <div className="vd-shared-row__access">{incoming ? <Badge>Shared with you</Badge> : <>{entry.isPublic && <Badge tone="accent">Public link</Badge>}{(entry.accountShared || entry.sharedWith?.length > 0) && <Badge tone="neutral">{entry.sharedWith?.length ? `${entry.sharedWith.length} ${entry.sharedWith.length === 1 ? "account" : "accounts"}` : "Account access"}</Badge>}</>}</div>
      <div className="vd-shared-row__actions" onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
        <Button variant="quiet" size="sm" onClick={() => onOpen(entry)}>Open</Button><IconButton label={`Details for ${entry.name}`} icon="info" onClick={() => inspect(entry)} />
        <IconButton label={`Download ${entry.name}`} icon="download" onClick={() => download(entry)} loading={downloading.has(entry.id)} />
        {onFavourite && <IconButton label={`${entry.isFavourite ? "Remove" : "Add"} ${entry.name} ${entry.isFavourite ? "from" : "to"} favourites`} icon="star" aria-pressed={!!entry.isFavourite} className="vd-shared-star" disabled={pendingFavourite === entry.id} onClick={() => onFavourite(entry)} />}
        {onManage && <Button variant="secondary" size="sm" onClick={() => onManage(entry)}>Manage access</Button>}
      </div>
    </div>)}</div>
    {file && !narrow && <aside className="vd-shared-details" aria-label={`Details for ${file.name}`}><FileFacts file={file} incoming={incoming} onClose={close} onOpen={() => onOpen(file)} /></aside>}
    <Dialog open={!!file && narrow} onClose={close} title="File details">{file && <FileFacts file={file} incoming={incoming} onClose={close} onOpen={() => { const target = file; close(); onOpen(target); }} />}</Dialog>
  </div>;
}
