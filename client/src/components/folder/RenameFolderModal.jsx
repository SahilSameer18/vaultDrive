import { useState } from "react";
import { Dialog } from "../ui/overlays";
import { Button, IconButton, TextField } from "../ui/foundations";

function RenameFolderForm({ folder, onClose, onRenameFolder }) {
  const [name, setName] = useState(folder.name || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const close = () => { if (!loading) onClose(); };
  const unchanged = name.trim() === folder.name || !name.trim();
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading || unchanged) return;
    setError(""); setLoading(true);
    try { await onRenameFolder(folder.id, name.trim()); onClose(); }
    catch (error) { setError(error.response?.data?.message || error.message || "Unable to rename this folder. Try again."); }
    finally { setLoading(false); }
  };
  return <Dialog open onClose={close} title="Rename folder">
    <div className="vd-dialog-header"><h2>Rename folder</h2><IconButton icon="close" label="Close dialog" onClick={close} disabled={loading} /></div>
    <form onSubmit={handleSubmit}>
      <TextField label="Folder name" value={name} onChange={(event) => setName(event.target.value)} required disabled={loading} error={error} autoComplete="off" />
      {error && <span className="sr-only" role="alert">{error}</span>}
      <div className="vd-dialog-actions"><Button variant="secondary" onClick={close} disabled={loading}>Cancel</Button><Button type="submit" loading={loading} loadingLabel="Saving folder name" disabled={unchanged}>{loading ? "Saving…" : "Save name"}</Button></div>
    </form>
  </Dialog>;
}
export default function RenameFolderModal({ isOpen, folder, ...props }) {
  return isOpen && folder ? <RenameFolderForm key={folder.id} folder={folder} {...props} /> : null;
}
