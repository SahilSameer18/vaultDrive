import { useState } from "react";
import { Dialog } from "../ui/overlays";
import { Button, IconButton, TextField } from "../ui/foundations";

export default function CreateFolderModal({ isOpen, onClose, onCreateFolder }) {
  const [folderName, setFolderName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const close = () => { if (!loading) { setError(""); onClose(); } };
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    if (!folderName.trim()) { setError("Enter a folder name."); return; }
    setError(""); setLoading(true);
    try { await onCreateFolder(folderName.trim()); setFolderName(""); onClose(); }
    catch (error) { setError(error.response?.data?.message || error.message || "Unable to create this folder. Try again."); }
    finally { setLoading(false); }
  };
  return <Dialog open={isOpen} onClose={close} title="Create folder">
    <div className="vd-dialog-header"><h2>Create folder</h2><IconButton icon="close" label="Close dialog" onClick={close} disabled={loading} /></div>
    <p className="vd-muted mb-5 text-sm">Give your files a place to belong.</p>
    <form onSubmit={handleSubmit}>
      <TextField label="Folder name" value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="e.g. Work projects" required disabled={loading} error={error} autoComplete="off" />
      {error && <span className="sr-only" role="alert">{error}</span>}
      <div className="vd-dialog-actions"><Button variant="secondary" onClick={close} disabled={loading}>Cancel</Button><Button type="submit" loading={loading} loadingLabel="Creating folder">{loading ? "Creating…" : "Create folder"}</Button></div>
    </form>
  </Dialog>;
}
