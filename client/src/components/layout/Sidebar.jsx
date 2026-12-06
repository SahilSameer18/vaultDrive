import RequestError from "../ui/RequestError";
import { useLatestRequest } from "../../hooks/useLatestRequest";
import { useState, useEffect, useCallback, useRef, useId } from "react";
import { NavLink, useLocation, Link, useNavigate } from "react-router-dom";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { filesApi } from "../../api/files.api";
import { foldersApi } from "../../api/folders.api";
import { formatBytes } from "../../utils/formatters";
import FolderSidebar from "../folder/FolderSidebar";
import RenameFolderModal from "../folder/RenameFolderModal";
import DeleteConfirmModal from "../ui/DeleteConfirmModal";
import Icon from "../ui/Icon";
import { Brand, IconButton } from "../ui/foundations";

const TOTAL_QUOTA_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB Quota

export default function Sidebar({ onCloseMobileMenu, collapsed = false, onToggleCollapse }) {
  const [renameTarget, setRenameTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [allFolders, setAllFolders] = useState([]);
  const [totalStorageBytes, setTotalStorageBytes] = useState(0);
  const { run, cancel, loading, error } = useLatestRequest();
  const location = useLocation();
  const navigate = useNavigate();
  const navigationMotionId = useId();
  const reducedMotion = useReducedMotion();
  const pointerNavigation = typeof document !== "undefined" && document.documentElement.dataset.motionInput === "pointer";
  const indicatorTransition = { layout: reducedMotion || !pointerNavigation ? { duration: 0 } : { type: "spring", duration: 0.2, bounce: 0 } };
  // A mobile selection closes the whole drawer. Keep its marker static so a
  // newly selected shared-layout child cannot hold the drawer's exit open.
  const activeIndicator = () => onCloseMobileMenu
    ? <span className="vd-nav-link__indicator" aria-hidden="true" />
    : <motion.span className="vd-nav-link__indicator" layoutId="sidebar-active" initial={false} transition={indicatorTransition} aria-hidden="true" />;

  const loadStatsAndFolders = useCallback(() => run(async (signal) => Promise.all([
    foldersApi.list(null, { signal }), filesApi.getStorageStats({ signal }),
  ]), ([folderRes, statsRes]) => {
    setAllFolders(folderRes.data.data.folders || []);
    setTotalStorageBytes(statsRes.data.data.totalBytes);
  }), [run]);
  useEffect(() => {
    loadStatsAndFolders();
    window.addEventListener("vault:files-changed", loadStatsAndFolders);
    return () => { cancel(); window.removeEventListener("vault:files-changed", loadStatsAndFolders); };
  }, [loadStatsAndFolders, cancel]);

  const handleRenameSubmit = async (folderId, newName) => {
    await foldersApi.update(folderId, { name: newName });
    window.dispatchEvent(new CustomEvent("vault:files-changed"));
  };

  const handleDeleteSubmit = async () => {
    if (!deleteTarget) return;
    const deletedId = deleteTarget.id;
    await foldersApi.delete(deletedId);
    window.dispatchEvent(new CustomEvent("vault:files-changed"));

    // Extract current active folder ID from URL /folder/:activeFolderId
    const folderMatch = location.pathname.match(/\/folder\/([^/]+)/);
    const activeFolderId = folderMatch ? folderMatch[1] : null;

    if (activeFolderId) {
      let isCurrentOrDescendant = activeFolderId === deletedId;
      if (!isCurrentOrDescendant && allFolders.length > 0) {
        const foldersById = new Map(allFolders.map((folder) => [folder.id, folder]));
        const visited = new Set();
        let curr = foldersById.get(activeFolderId);
        while (curr && curr.parentId && !visited.has(curr.id)) {
          visited.add(curr.id);
          if (curr.parentId === deletedId) {
            isCurrentOrDescendant = true;
            break;
          }
          curr = foldersById.get(curr.parentId);
        }
      }
      if (isCurrentOrDescendant) {
        navigate("/dashboard");
      }
    }
    setDeleteTarget(null);
  };

  const usedPercentage = Math.min(
    100,
    parseFloat(((totalStorageBytes / TOTAL_QUOTA_BYTES) * 100).toFixed(1))
  );

  const tooltipId = useId();
  const folderPopoverRef = useRef(null);
  const folderTriggerRef = useRef(null);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [tooltip, setTooltip] = useState(null);

  useEffect(() => {
    if (!foldersOpen) return;
    folderPopoverRef.current?.querySelector("a, button")?.focus();
    const dismiss = (event) => {
      if (!folderPopoverRef.current?.contains(event.target) && !folderTriggerRef.current?.contains(event.target)) setFoldersOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape" && !document.querySelector('[role="dialog"][aria-modal="true"]')) {
        event.preventDefault(); setFoldersOpen(false); folderTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [foldersOpen]);

  useEffect(() => {
    if (!tooltip) return;
    // Dismiss only the hint; dialogs and menus keep ownership of Escape.
    const dismissHint = (event) => { if (event.key === "Escape") setTooltip(null); };
    document.addEventListener("keydown", dismissHint, true);
    return () => document.removeEventListener("keydown", dismissHint, true);
  }, [tooltip]);

  const hint = (label) => ({
    "aria-describedby": collapsed && tooltip?.label === label ? tooltipId : undefined,
    onMouseEnter: (event) => collapsed && setTooltip({ label, top: event.currentTarget.getBoundingClientRect().top + 22 }),
    onFocus: (event) => collapsed && setTooltip({ label, top: event.currentTarget.getBoundingClientRect().top + 22 }),
    onMouseLeave: () => setTooltip(null),
    onBlur: () => setTooltip(null),
  });
  const closeNavigation = () => { setFoldersOpen(false); setTooltip(null); onCloseMobileMenu?.(); };
  const links = [
    ["/dashboard", "My files", "folder"],
    ["/favourites", "Favourites", "star"],
    ["/shared", "Shared with me", "incoming"],
    ["/shared-by-me", "Shared by me", "outgoing"],
    ["/recent", "Recent uploads", "clock"],
    ["/trash", "Trash", "trash"],
  ];
  const folderTree = <FolderSidebar folders={allFolders} onSelectFolder={closeNavigation} onRenameFolder={setRenameTarget} onDeleteFolder={setDeleteTarget} />;

  return (
    <LayoutGroup id={navigationMotionId}><aside className={`vd-sidebar ${collapsed ? "vd-sidebar--collapsed" : ""}`} aria-label="Vault navigation">
      <div className="vd-sidebar__brand">
        <Link to="/dashboard" onClick={closeNavigation} aria-label="VaultDrive home"><Brand compact={collapsed} /></Link>
        {onCloseMobileMenu && <IconButton label="Close navigation menu" icon="close" onClick={onCloseMobileMenu} />}
      </div>
      {onToggleCollapse && <div className="vd-sidebar__collapse">
        {!collapsed && <span>Your workspace</span>}
        <button {...hint(collapsed ? "Expand sidebar" : "Collapse sidebar")} type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} onClick={() => { setTooltip(null); setFoldersOpen(false); onToggleCollapse(); }}>
          <ShellIcon name={collapsed ? "expand" : "collapse"} />
        </button>
      </div>}
      <div className="vd-sidebar__scroll">
        <nav className="vd-sidebar__nav" aria-label="Main navigation">
          {links.map(([to, label, icon]) => <NavLink key={to} to={to} {...hint(label)} aria-label={collapsed ? label : undefined} onClick={closeNavigation} className={({ isActive }) => `vd-nav-link ${isActive || (to === "/dashboard" && location.pathname.startsWith("/folder/")) ? "vd-nav-link--active" : ""}`}>
            {({ isActive }) => <>{(isActive || (to === "/dashboard" && location.pathname.startsWith("/folder/"))) && activeIndicator()}<ShellIcon name={icon} />{!collapsed && <span>{label}</span>}</>}
          </NavLink>)}
        </nav>
        <RequestError message={error} onRetry={loadStatsAndFolders} />
        {collapsed ? <button ref={folderTriggerRef} type="button" {...hint("Folders")} className="vd-nav-link vd-sidebar__folder-trigger" aria-label="Folders" aria-expanded={foldersOpen} aria-controls="vault-folder-popover" onClick={() => { setTooltip(null); setFoldersOpen((open) => !open); }}><Icon name="folder" /></button> : <section className="vd-sidebar__folders" aria-label="Folders">
          <div className="vd-sidebar__section-label"><span>Folders</span><span>{loading && !allFolders.length ? "…" : allFolders.length}</span></div>
          {folderTree}
          {!loading && !error && !allFolders.length && <p className="vd-sidebar__empty">Your folders will appear here.</p>}
        </section>}
      </div>
      {collapsed && foldersOpen && <section ref={folderPopoverRef} id="vault-folder-popover" className="vd-sidebar__folder-popover" aria-label="Folders">
        <div className="vd-sidebar__section-label"><strong>Folders</strong><IconButton label="Close folders" icon="close" onClick={() => { setFoldersOpen(false); folderTriggerRef.current?.focus(); }} /></div>
        {folderTree}
        {!allFolders.length && <p className="vd-sidebar__empty">{loading ? "Loading folders…" : error ? "Folders could not be loaded." : "Create a folder in My files to get started."}</p>}
      </section>}
      <div className="vd-sidebar__footer">
        <NavLink to="/storage" {...hint("Storage")} onClick={closeNavigation} className={({ isActive }) => `vd-sidebar__storage ${isActive ? "vd-sidebar__storage--active" : ""}`} aria-label={collapsed ? `Storage: ${loading ? "loading" : error ? "unavailable" : `${formatBytes(totalStorageBytes)} of 1 GB used`}` : undefined}>
          <div className="vd-sidebar__storage-title"><ShellIcon name="storage" />{!collapsed && <span>Storage</span>}</div>
          {!collapsed && <>
            <div className="vd-sidebar__storage-copy">{loading ? "Loading usage…" : error ? "Usage unavailable" : <><span><strong>{formatBytes(totalStorageBytes)}</strong> of 1 GB used</span><span>{usedPercentage}%</span></>}</div>
            <div className="vd-sidebar__meter" aria-hidden="true"><span style={{ width: `${error || loading ? 0 : usedPercentage}%` }} /></div>
          </>}
        </NavLink>
        <NavLink to="/profile" {...hint("Account settings")} onClick={closeNavigation} className={({ isActive }) => `vd-nav-link ${isActive ? "vd-nav-link--active" : ""}`} aria-label={collapsed ? "Account settings" : undefined}>{({ isActive }) => <>{isActive && activeIndicator()}<ShellIcon name="settings" />{!collapsed && <span>Account settings</span>}</>}</NavLink>
      </div>
      {collapsed && tooltip && <span id={tooltipId} role="tooltip" className="vd-sidebar__tooltip" style={{ top: tooltip.top }}>{tooltip.label}</span>}
      <RenameFolderModal isOpen={!!renameTarget} onClose={() => setRenameTarget(null)} folder={renameTarget} onRenameFolder={handleRenameSubmit} />
      <DeleteConfirmModal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Move Folder to Trash" description="This folder and its contents will move to Trash. You can restore them until they are permanently deleted." itemName={deleteTarget?.name || ""} confirmText="Move to Trash" onConfirm={handleDeleteSubmit} />
    </aside></LayoutGroup>
  );
}

function ShellIcon({ name }) {
  if (["folder", "trash", "star"].includes(name)) return <Icon name={name} />;
  const paths = {
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    incoming: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2m3-15a3 3 0 0 1 0 6m1 4 3 3-3 3m-3-3h6" /></>,
    outgoing: <><path d="m21 3-7 18-3-8-8-3 18-7Zm0 0L11 13" /></>,
    storage: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v7c0 4 16 4 16 0V5M4 12v7c0 4 16 4 16 0v-7" /></>,
    settings: <><path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z" /><circle cx="12" cy="12" r="3" /></>,
    expand: <><path d="m10 8 4 4-4 4" /><rect x="3" y="4" width="18" height="16" rx="3" /></>,
    collapse: <><path d="m14 8-4 4 4 4" /><rect x="3" y="4" width="18" height="16" rx="3" /></>,
  };
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
