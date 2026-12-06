import { useState } from "react";
import Icon from "../ui/Icon";
import "../../styles/landing-demo.css";

const folders = [
  { id: "work", name: "Work projects", tone: "lavender" },
  { id: "personal", name: "Personal", tone: "blue" },
  { id: "brand", name: "Brand assets", tone: "peach" },
];

const files = [
  { id: "architecture", name: "VaultDrive architecture.pdf", type: "PDF", size: "4.8 MB", modified: "Dec 2, 2026", folder: "work", access: "Shared", title: "VaultDrive architecture", kind: "architecture" },
  { id: "homepage", name: "Homepage exploration.png", type: "PNG", size: "8.2 MB", modified: "Dec 2, 2026", folder: "brand", access: "Private", title: "Homepage exploration", kind: "homepage" },
  { id: "proposal", name: "Project proposal.pdf", type: "PDF", size: "2.4 MB", modified: "Dec 1, 2026", folder: "work", access: "Private", title: "Project proposal", kind: "proposal" },
  { id: "coast", name: "Coastal weekend.jpg", type: "JPG", size: "6.7 MB", modified: "Nov 30, 2026", folder: "personal", access: "Public link", title: "Coastal weekend", kind: "photo" },
];

function SampleCover({ file, thumbnail = false }) {
  return (
    <div className={`lp-demo-cover lp-demo-cover--${file.kind} ${thumbnail ? "lp-demo-cover--small" : ""}`} aria-hidden="true">
      {file.kind === "architecture" ? <>
        <strong>VaultDrive<br />architecture</strong>
        <div className="lp-demo-diagram"><span><Icon name="grid" size={18} />Browser</span><i>→</i><span><Icon name="folder" size={18} />Your vault</span></div>
        <div className="lp-demo-cover-lines"><i /><i /><i /></div>
      </> : file.kind === "homepage" ? <>
        <span className="lp-demo-mini-brand"><Icon name="folder" size={10} /> VaultDrive</span>
        <strong>Your files,<br />thoughtfully<br />organized.</strong>
        <span className="lp-demo-mini-button" />
        <Icon className="lp-demo-cover-folder" name="folder" size={54} />
      </> : file.kind === "proposal" ? <>
        <span className="lp-demo-cover-kicker">WORK PROJECTS</span>
        <strong>Project<br />proposal</strong>
        <span className="lp-demo-cover-rule" />
        <div className="lp-demo-cover-lines"><i /><i /><i /><i /></div>
      </> : <>
        <Icon name="document" size={32} />
        <strong>Coastal weekend</strong>
        <span>Image file · JPG</span>
      </>}
    </div>
  );
}

export default function SampleWorkspace() {
  const [folder, setFolder] = useState(null);
  const [selectedId, setSelectedId] = useState("proposal");
  const [message, setMessage] = useState("");
  const visibleFiles = files.filter(file => !folder || file.folder === folder);
  const selected = visibleFiles.find(file => file.id === selectedId) || visibleFiles[0];

  function chooseFolder(id) {
    const next = folder === id ? null : id;
    setFolder(next);
    setSelectedId(files.find(file => !next || file.folder === next).id);
    setMessage("");
  }

  return (
    <section className="lp-demo" aria-labelledby="sample-workspace-title">
      <div className="lp-demo-tab"><h2 id="sample-workspace-title">Sample workspace</h2></div>
      <div className="lp-demo-body">
        <div className="lp-demo-topline"><span>Illustrative files. Try a folder or select a file.</span><button type="button" onClick={() => setMessage("In your vault, Upload files lets you choose files from your device. This sample does not upload or save anything.")}><Icon name="upload" size={15} />Try upload</button></div>
        <div className="lp-demo-layout">
          <div className="lp-demo-library">
            <div className="lp-demo-folders" aria-label="Sample folders">
              {folders.map(item => <button key={item.id} type="button" className={`lp-demo-folder lp-demo-folder--${item.tone}`} aria-pressed={folder === item.id} onClick={() => chooseFolder(item.id)}>
                <Icon name="folder" size={27} /><span><strong>{item.name}</strong><small>{files.filter(file => file.folder === item.id).length} sample {files.filter(file => file.folder === item.id).length === 1 ? "file" : "files"}</small></span>
              </button>)}
            </div>
            <div className="lp-demo-list-heading"><h3>{folder ? folders.find(item => item.id === folder).name : "Your files"}</h3>{folder && <button type="button" onClick={() => { setFolder(null); setMessage(""); }}>Show all files</button>}<span>{visibleFiles.length} files</span></div>
            <table className="lp-demo-table" aria-label="Sample files">
              <thead><tr><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Size</th><th scope="col">Modified</th></tr></thead>
              <tbody>{visibleFiles.map(file => <tr key={file.id} className={selected?.id === file.id ? "is-selected" : ""}>
                <td><button type="button" aria-pressed={selected?.id === file.id} title={`Show details for ${file.name}`} onClick={() => { setSelectedId(file.id); setMessage(""); }}><span className="lp-demo-thumbnail"><SampleCover file={file} thumbnail /></span><span className="lp-demo-filename">{file.name}<small>{file.size} · {file.type}</small></span></button></td>
                <td><span className={`lp-demo-type lp-demo-type--${file.type.toLowerCase()}`}>{file.type}</span></td><td>{file.size}</td><td>{file.modified}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <aside className="lp-demo-details" aria-label="Sample file details">
            <div className="lp-demo-details-heading"><span className={`lp-demo-type lp-demo-type--${selected.type.toLowerCase()}`}>{selected.type}</span><div><h3>{selected.name}</h3><p>{selected.type} · {selected.size}</p></div></div>
            <SampleCover file={selected} />
            <dl><div><dt>Location</dt><dd>{folders.find(item => item.id === selected.folder).name}</dd></div><div><dt>Access</dt><dd>{selected.access}</dd></div><div><dt>Modified</dt><dd>{selected.modified}</dd></div></dl>
            <button type="button" className="lp-demo-share" onClick={() => setMessage("In your vault, Share lets you create a public link or give access to an account. You can revoke either later. This sample grants no real access.")}><Icon name="arrow" size={15} />Try sharing</button>
          </aside>
        </div>
        <div className="lp-demo-status" role="status" aria-live="polite">{message || "This is a sample. Your own vault starts empty and stays yours to organize."}</div>
      </div>
    </section>
  );
}
