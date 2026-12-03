import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import RequestError from "../components/ui/RequestError";
import StorageSkeleton from "../components/ui/StorageSkeleton";
import { Button } from "../components/ui/foundations";
import Icon from "../components/ui/Icon";
import { useLatestRequest } from "../hooks/useLatestRequest";
import { filesApi } from "../api/files.api";
import { formatBytes } from "../utils/formatters";
import { storagePresentation } from "../utils/storagePresentation";
import "../styles/trash-storage.css";

const categories = [
  ["doc", "Documents", "document", "PDFs, text and office files"],
  ["image", "Images & profile assets", "grid", "Images, tracked avatars and pending avatar cleanup"],
  ["media", "Video & audio", "document", "Retained media files"],
  ["archive", "Other & reserved", "folder", "Other formats and pending upload reservations"],
];

export default function StoragePage() {
  const [stats, setStats] = useState(null);
  const { run, cancel, loading, error } = useLatestRequest();
  const fetchStats = useCallback(() => run((signal) => filesApi.getStorageStats({ signal }), (response) => setStats(response.data.data)), [run]);
  useEffect(() => {
    fetchStats(); window.addEventListener("vault:files-changed", fetchStats);
    return () => { cancel(); window.removeEventListener("vault:files-changed", fetchStats); };
  }, [fetchStats, cancel]);
  const summary = storagePresentation(stats);
  return <section className="vd-design vd-management-page vd-storage-page">
    <header className="vd-management-header"><div><h1 className="vd-title">Storage</h1><p>A clear view of your space, including what is still being kept.</p></div><Button variant="secondary" onClick={fetchStats} loading={loading}>Refresh usage</Button></header>
    <RequestError message={error} onRetry={fetchStats} />
    {loading && !stats ? <StorageSkeleton /> : stats && <>
      <div className="vd-surface vd-management-workbench vd-storage-overview" data-surface="charcoal" aria-busy={loading}>
        <div className="vd-storage-overview__copy"><span className="vd-storage-eyebrow">Your storage</span><h2><span className="vd-numeric">{formatBytes(summary.used)}</span><small>of {formatBytes(summary.quota)} used</small></h2><p>{summary.percent.toFixed(1)}% used · {formatBytes(summary.free)} available{summary.over > 0 && ` · ${formatBytes(summary.over)} over quota`}</p></div>
        <div className="vd-storage-overview__meter"><div className="vd-storage-meter" role="meter" aria-label="Storage usage" aria-valuemin={0} aria-valuemax={summary.quota} aria-valuenow={Math.min(summary.used, summary.quota)} aria-valuetext={`${formatBytes(summary.used)} of ${formatBytes(summary.quota)} used`}><span style={{ width: `${Math.min(100, summary.percent)}%` }} /></div><p>{stats.fileCount ?? 0} retained files, including Trash. Upload reservations and profile assets also use quota.</p>{loading && <span role="status">Updating usage…</span>}</div>
      </div>
      {summary.used === 0 && <p className="vd-feedback">Your storage is empty. Add a file from My files whenever you are ready.</p>}
      {summary.used >= summary.quota && <p className="vd-feedback vd-storage-full" role="status">Your storage is full. Review Trash and permanently remove files you no longer need, or wait for outstanding cleanup to finish before uploading more.</p>}
      <div className="vd-storage-category-grid">{categories.map(([key, title, icon, description]) => {
        const category = stats.categories?.[key];
        return <section className={`vd-management-card vd-storage-category vd-storage-category--${key}`} key={key}>
          <span className="vd-storage-category__icon"><Icon name={icon} size={24} /></span><h2>{title}</h2><p className="vd-storage-category__bytes vd-numeric">{category ? formatBytes(category.bytes) : "Not available"}</p><p>{typeof category?.count === "number" ? `${category.count} retained file(s)` : "File count unavailable"}</p><small>{description}</small>
        </section>;
      })}</div>
      {summary.unclassified > 0 && <p className="vd-feedback">An additional {formatBytes(summary.unclassified)} is included in total usage but not in the available category breakdown.</p>}
      <section className="vd-management-card vd-storage-accounting"><div><h2>What counts toward your quota?</h2><p>Moving files to Trash does not free space. Bytes are released only after permanent storage cleanup succeeds.</p></div><dl>
        {[["Active files", stats.activeBytes], ["Files in Trash", stats.trashBytes], ["Pending uploads", stats.pendingBytes], ["Profile picture", stats.avatarBytes], ["Profile cleanup pending", stats.cleanupBytes]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="vd-numeric">{typeof value === "number" ? formatBytes(value) : "Not available"}</dd></div>)}
      </dl><p className="vd-storage-accounting__note">Cancelled or expired uploads can keep their reservation until reconciliation runs. Failed cleanup remains counted; refreshing does not remove it.</p></section>
      <nav className="vd-storage-links" aria-label="Storage actions"><Link to="/dashboard?view=large">View large files <Icon name="arrow" size={18} /></Link><Link to="/dashboard">Browse your files <Icon name="arrow" size={18} /></Link><Link to="/trash">Review Trash <Icon name="arrow" size={18} /></Link></nav>
    </>}
  </section>;
}
