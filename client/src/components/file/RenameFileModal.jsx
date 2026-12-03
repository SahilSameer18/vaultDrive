import { useState } from "react";
import { Dialog } from "../ui/overlays";
import { Button, IconButton, TextField } from "../ui/foundations";

function RenameFileForm({ file, onClose, onRenameFile }) {
  const originalName = file.name || "";
  const lastDot = originalName.lastIndexOf(".");
  const extension = lastDot > 0 ? originalName.slice(lastDot) : "";
  const [baseName, setBaseName] = useState(lastDot > 0 ? originalName.slice(0, lastDot) : originalName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const currentName = `${baseName.trim()}${extension}`;
  const unchanged = !baseName.trim() || currentName === originalName;
  const close = () => { if (!loading) onClose(); };
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading || unchanged) return;
    setError(""); setLoading(true);
    try { await onRenameFile(file.id, currentName); onClose(); }
    catch (error) { setError(error.response?.data?.message || error.message || "Unable to rename this file. Try again."); }
    finally { setLoading(false); }
  };
  return <Dialog open onClose={close} title="Rename file">
    <div className="vd-dialog-header"><h2>Rename file</h2><IconButton icon="close" label="Close dialog" onClick={close} disabled={loading} /></div>
    <form onSubmit={handleSubmit}>
      <TextField label="File name" value={baseName} onChange={(event) => setBaseName(event.target.value)} required disabled={loading} error={error} autoComplete="off" helper={extension ? `The ${extension} extension will stay the same.` : undefined} />
      {error && <span className="sr-only" role="alert">{error}</span>}
      <p className="vd-muted text-sm mt-3 break-all">New name: <strong>{currentName || "—"}</strong></p>
      <div className="vd-dialog-actions"><Button variant="secondary" onClick={close} disabled={loading}>Cancel</Button><Button type="submit" loading={loading} loadingLabel="Saving file name" disabled={unchanged}>{loading ? "Saving…" : "Save name"}</Button></div>
    </form>
  </Dialog>;
}
export default function RenameFileModal({ isOpen, file, ...props }) {
  return isOpen && file ? <RenameFileForm key={file.id} file={file} {...props} /> : null;
}
