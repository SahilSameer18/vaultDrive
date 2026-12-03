import { useRef, useState } from "react";
import { useUploads } from "../../context/UploadContext";
import { Dialog } from "../ui/overlays";
import { Button, IconButton } from "../ui/foundations";
import "../../styles/uploads.css";

export default function UploadModal({ isOpen, onClose, folderId = null, folderName }) {
  const uploads = useUploads();
  const input = useRef(null);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [admitting, setAdmitting] = useState(false);
  const close = () => { setFiles([]); setError(""); onClose(); };
  const select = (list) => {
    const selected = Array.from(list || []);
    if (selected.length > 10) { setFiles([]); setError("Choose at most 10 files at a time."); return; }
    setFiles(selected); setError("");
  };
  const reorder = (index, direction) => setFiles((current) => {
    const next = [...current], target = index + direction;
    if (target < 0 || target >= next.length) return current;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const start = () => {
    if (admitting || !files.length) return;
    setAdmitting(true);
    const result = uploads.admit(files, folderId, folderName || (folderId ? "Selected folder" : "My files"));
    if (result.error) setError(result.error);
    else close();
    setAdmitting(false);
  };
  return <Dialog open={isOpen} onClose={close} title="Upload files">
    <div className="vd-dialog-header"><h2>Upload files</h2><IconButton label="Close upload chooser" icon="close" onClick={close} /></div>
    <p className="vd-muted text-sm">Destination: {folderName || (folderId ? "Selected folder" : "My files")}. This destination stays with your files when you navigate.</p>
    <div className="vd-upload-chooser" role="group" aria-label="Choose files to upload" onDrop={(event) => { event.preventDefault(); event.stopPropagation(); select(event.dataTransfer.files); }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); }}>
      <input ref={input} type="file" multiple hidden onChange={(event) => { select(event.target.files); event.target.value = ""; }} />
      <Button variant="secondary" icon="upload" onClick={() => input.current?.click()}>Choose files</Button><p>or drop files here</p><small>Up to 10 unfinished files · 100 MiB each</small>
    </div>
    {files.length > 0 && <div className="vd-upload-selection"><p>{files.length} selected · Alt + ↑/↓ reorders files</p><ul>{files.map((file, index) => <li key={`${file.name}:${index}`} role="listitem" aria-label={file.name} tabIndex={0} onKeyDown={(event) => { if (event.altKey && ["ArrowUp", "ArrowDown"].includes(event.key)) { event.preventDefault(); reorder(index, event.key === "ArrowUp" ? -1 : 1); } }}><span>{file.name}</span><IconButton label={`Remove ${file.name}`} icon="close" onClick={() => setFiles((current) => current.filter((_, position) => position !== index))} /></li>)}</ul></div>}
    {error && <p role="alert" className="vd-feedback vd-feedback--error">{error}</p>}
    <div className="vd-dialog-actions"><Button variant="secondary" onClick={close}>Cancel</Button><Button loading={admitting} disabled={!files.length} onClick={start}>Start upload</Button></div>
    <p className="vd-muted text-sm mt-4">After starting, use the upload panel to cancel or retry. Navigating inside VaultDrive keeps uploads running.</p>
  </Dialog>;
}
