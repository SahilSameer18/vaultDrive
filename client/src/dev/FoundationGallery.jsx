import { useRef, useState } from "react";
import { Badge, Brand, Button, Checkbox, IconButton, PasswordField, TextField } from "../components/ui/foundations";
import { Dialog, Menu, Tabs, Tooltip } from "../components/ui/overlays";
import Icon from "../components/ui/Icon";
import { EmptyState, Skeleton } from "../components/ui/feedback";
import "./foundation-gallery.css";
import { useToast } from "../components/ui/Toast";
import UserAvatar from "../components/ui/UserAvatar";
import RequestError from "../components/ui/RequestError";

function SurfaceSpecimen({ charcoal = false }) {
  return <section className="vd-surface vd-gallery-panel vd-stack" data-surface={charcoal ? "charcoal" : "light"} aria-label={charcoal ? "Charcoal workspace" : "Light surface"}>
    <h2>{charcoal ? "Charcoal workspace" : "Light surface"}</h2>
    <p className="vd-muted">A single appearance. Controls inherit the surface they live on.</p>
    <div className="vd-inline"><Button icon="upload">Upload files</Button><Button variant="secondary" icon="folder">New folder</Button><IconButton label={charcoal ? "Charcoal file options" : "Light file options"} icon="more" /></div>
    <div className="vd-inline"><Button variant="quiet">Quiet action</Button><Button variant="danger" icon="trash">Delete</Button><Button disabled>Unavailable</Button><Button loading>Saving file</Button></div>
    <div className="vd-inline"><Badge tone="success">Saved</Badge><Badge tone="warning">Storage almost full</Badge><Badge tone="danger">Upload failed</Badge><Badge tone="accent">Shared</Badge></div>
    <TextField label={charcoal ? "Search the workspace" : "Search your files"} placeholder="Search files and folders" />
    <p className="vd-muted">VaultDrive architecture.pdf · 4.8 MB · Dec 2 2026</p>
  </section>;
}

export default function FoundationGallery() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [open, setOpen] = useState(false);
  const [folder, setFolder] = useState("");
  const [folderError, setFolderError] = useState("");
  const [lastAction, setLastAction] = useState("");
  const [showError, setShowError] = useState(true);
  const projectInput = useRef(null);
  const { addToast } = useToast();
  return <div className="vd-design vd-gallery">
    <header><div><Brand /><h1 className="vd-title">VaultDrive foundations</h1><p className="vd-muted">A development-only specimen. Sample interactions stay in this page; no account or file data is sent.</p></div><Badge>Phase 1 · design foundations</Badge></header>
    <main>
      <div className="vd-gallery-columns"><SurfaceSpecimen /><SurfaceSpecimen charcoal /></div>
      <section className="vd-surface vd-gallery-panel vd-gallery-wide">
        <h2>Typography and numbers</h2>
        <p className="vd-display">A place for your next idea.</p>
        <p>Readable files, considered spacing, and clear actions. Long filenames remain accessible without tiny text.</p>
        <div data-testid="numeric-specimen" className="vd-numeric">
          <table className="vd-number-table"><caption className="vd-muted">Actual self-hosted Manrope · tabular numerals</caption><thead><tr><th scope="col">File</th><th scope="col">Size</th><th scope="col">Uploaded</th></tr></thead><tbody>
            {[400, 500, 600].map((weight) => <tr key={weight} style={{ fontWeight: weight }}><td>Sample weight {weight}</td><td>{weight === 400 ? "4.8 MB" : weight === 500 ? "312 MB" : "111111 / 888888"}</td><td>Dec 2 2026</td></tr>)}
          </tbody></table>
          <p className="vd-muted">0123456789 · Equal digit advances are checked at weights 400, 500 and 600. Mixed strings retain their natural widths.</p>
        </div>
        <div className="vd-gallery-folders">{["Work projects", "Personal", "Brand assets"].map((label, index) => <div key={label} className="vd-folder-specimen" data-tone={["lavender", "sky", "peach"][index]}><div className="vd-inline"><Icon name="folder" /><strong>{label}</strong></div><p>Folder surface specimen</p></div>)}</div>
      </section>
      <div className="vd-gallery-grid vd-gallery-wide">
        <section className="vd-surface vd-gallery-panel">
          <h2>Forms and feedback</h2>
          <form className="vd-stack" noValidate onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) { setError("Enter a project name."); setSaved(""); projectInput.current?.focus(); return; }
            setError(""); setSaved(`Sample saved: ${name.trim()}`);
          }}>
            <TextField ref={projectInput} label="Project name" value={name} required onChange={(event) => { setName(event.target.value); setSaved(""); }} helper="A sample form for testing validation." error={error} />
            <PasswordField label="Password" placeholder="Enter a sample password" />
            <Checkbox label="Keep this file in favourites" />
            <Checkbox label="Some items selected" indeterminate />
            <Button type="submit">Save sample</Button>
            {saved && <p role="status">{saved}</p>}
          </form>
        </section>
        <section className="vd-surface vd-gallery-panel vd-stack">
          <h2>Motion and keyboard</h2>
          <p className="vd-muted">Try Escape, Tab and the arrow keys. Reduced motion keeps every action available.</p>
          <div className="vd-inline"><Button variant="secondary" onClick={() => setOpen(true)}>Open sample dialog</Button><Menu label="File actions" items={[{ label: "Open", value: "Open" }, { label: "Rename", value: "Rename" }]} onAction={setLastAction} /><Tooltip label="Download sample" icon="download" /></div>
          {lastAction && <p role="status">{lastAction} selected in the sample menu.</p>}
          <Tabs label="Preview examples" items={[{ label: "Files", content: "VaultDrive architecture.pdf · 4.8 MB" }, { label: "Details", content: "Owner: Aanya Shah. Sample data only." }]} />
          <div className="vd-inline"><Button variant="secondary" onClick={() => addToast("Sample file saved", "success")}>Show success message</Button><Button variant="secondary" onClick={() => addToast("Sample request failed. You can try again.", "error")}>Show error message</Button></div>
          <UserAvatar user={{ username: "Aanya Shah" }} size="md" />
        </section>
      </div>
      <section className="vd-surface vd-gallery-panel vd-gallery-wide">
        <h2>Loading, empty and error states</h2>
        <Skeleton label="Loading sample files" />
        <EmptyState title="Your files start here" description="Upload a file or create a folder. This is a sample empty state."><Button variant="secondary" onClick={() => addToast("The real upload flow will be connected in a later phase", "info")}>Try sample action</Button></EmptyState>
        <RequestError message={showError ? "Sample request could not be completed." : ""} onRetry={() => setShowError(false)} />
        {!showError && <p role="status">Sample retry completed.</p>}
      </section>
    </main>
    <Dialog open={open} onClose={() => setOpen(false)} title="Create folder">
      <form noValidate onSubmit={(event) => { event.preventDefault(); if (!folder.trim()) { setFolderError("Enter a folder name."); return; } setFolderError(""); setOpen(false); addToast(`Sample folder “${folder.trim()}” created`, "success"); }}>
        <div className="vd-dialog-header"><h2>Create folder</h2></div>
        <TextField label="Folder name" value={folder} onChange={(event) => setFolder(event.target.value)} error={folderError} required />
        <IconButton className="vd-dialog-close" label="Close create folder" icon="close" onClick={() => setOpen(false)} />
        <p className="vd-muted">This demonstration does not create a file or folder in your account.</p>
        <div className="vd-dialog-actions"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Create folder</Button></div>
      </form>
    </Dialog>
  </div>;
}
