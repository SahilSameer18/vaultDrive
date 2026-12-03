import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "../../hooks/useDialog";
import { usePageVisibility } from "../../hooks/usePageVisibility";
import { useAuth } from "../../context/AuthContext";
import { filesApi } from "../../api/files.api";
import { formatBytes, formatDate } from "../../utils/formatters";
import { FileCategoryIcon } from "../../utils/fileIcons";
import { Button, IconButton } from "../ui/foundations";
import Icon from "../ui/Icon";

function DetailsContents({ item, type, folderName, onClose, onOpen, onShare, sharingRevision }) {
  const { user } = useAuth();
  const [failedImage, setFailedImage] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [access, setAccess] = useState({ loading: type === "file", users: [], error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (type !== "file") return;
    const controller = new AbortController();
    filesApi.getSharedUsers(item.id, { signal: controller.signal }).then((response) => {
      if (!controller.signal.aborted) setAccess({ loading: false, users: response.data.data.sharedUsers || [], error: false });
    }).catch(() => { if (!controller.signal.aborted) setAccess({ loading: false, users: [], error: true }); });
    return () => controller.abort();
  }, [item.id, type, attempt, sharingRevision]);
  const image = type === "file" && item.mimeType?.startsWith("image/") && item.mimeType !== "image/svg+xml" && item.size <= 10 * 1024 * 1024 && !failedImage;
  return <>
    <div className="vd-details-header"><span>Details</span><IconButton icon="close" label="Close details" onClick={onClose} /></div>
    <div className={`vd-details-cover ${image && !imageLoaded ? "vd-workspace-shimmer" : ""}`} aria-hidden="true">{image ? <img src={item.url} alt="" onLoad={() => setImageLoaded(true)} onError={() => setFailedImage(true)} /> : type === "folder" ? <Icon name="folder" size={76} /> : <FileCategoryIcon mimetype={item.mimeType} className="vd-details-type-icon" />}</div>
    <h3>{item.name}</h3>
    <p className="vd-details-kind">{type === "folder" ? "Folder" : item.mimeType || "File"}</p>
    <div className="vd-details-actions"><Button onClick={onOpen} icon={type === "folder" ? "folder" : "eye"}>Open</Button>{onShare && <Button variant="secondary" onClick={onShare}>Share</Button>}</div>
    <dl className="vd-details-metadata">
      <div><dt>Owner</dt><dd>{user?.username || user?.email || "You"}</dd></div>
      <div><dt>Location</dt><dd>{folderName}</dd></div>
      {type === "file" ? <div><dt>Size</dt><dd className="vd-numeric">{formatBytes(item.size)}</dd></div> : <div><dt>Contents</dt><dd>{item._count?.files === undefined ? "Not available" : `${item._count.files} files`}</dd></div>}
      <div><dt>{type === "folder" ? "Created" : "Uploaded"}</dt><dd>{formatDate(item.createdAt) || "Not available"}</dd></div>
      {item.updatedAt && <div><dt>Modified</dt><dd>{formatDate(item.updatedAt)}</dd></div>}
      {type === "file" && <div><dt>Public link</dt><dd>{item.isPublic ? "Enabled" : "Off"}</dd></div>}
    </dl>
    {type === "file" && <div className="vd-details-access"><h4>People with access</h4>{access.loading ? <p role="status">Loading access…</p> : access.error ? <p role="alert">Couldn’t load access. <button type="button" onClick={() => { setAccess({ loading: true, users: [], error: false }); setAttempt(attempt + 1); }}>Retry</button></p> : access.users.length ? <ul>{access.users.map((entry) => <li key={entry.shareId || entry.userId || entry.id || entry.email || entry.user?.id}>{entry.username || entry.email || entry.user?.username || entry.user?.email || "Account access"}</li>)}</ul> : <p>No account shares.</p>}</div>}
  </>;
}

export default function WorkspaceDetails(props) {
  const visible = usePageVisibility();
  const [drawer, setDrawer] = useState(() => window.matchMedia("(max-width: 1279px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 1279px)");
    const update = () => setDrawer(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const dialogProps = useDialog(drawer, props.onClose, `Details for ${props.item.name}`);
  if (!drawer) return <aside className="vd-workspace-details" aria-label={`Details for ${props.item.name}`}><DetailsContents {...props} /></aside>;
  return createPortal(<div className="vd-design vd-details-drawer-root" data-motion-paused={!visible || undefined} data-dialog-root><div className="vd-details-backdrop" onClick={props.onClose} /><aside {...dialogProps} className="vd-surface vd-workspace-details vd-workspace-details--drawer" data-surface="charcoal"><DetailsContents {...props} onOpen={() => { props.onClose(); props.onOpen(); }} onShare={props.onShare ? () => { props.onClose(); props.onShare(); } : undefined} /></aside></div>, document.body);
}
