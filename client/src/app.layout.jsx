import { useDialog } from "./hooks/useDialog";
import { Suspense, useState, useEffect } from "react";
import { useAuth } from "./context/AuthContext";
import "./styles/workspace-shell.css";
import { Outlet, useLocation } from "react-router-dom";
import WorkspaceLoading from "./components/ui/WorkspaceLoading";
import Topbar from "./components/layout/Topbar";
import Sidebar from "./components/layout/Sidebar";
import DropzoneOverlay from "./components/file/DropzoneOverlay";
import { useToast } from "./components/ui/Toast";
import {
  createQueueItems,
  processUploadBatch,
  MAX_BATCH_FILES,
  MAX_FILE_SIZE_BYTES,
} from "./utils/uploadQueue";

export default function AppLayout() {
  const { user } = useAuth();
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const drawerProps = useDialog(mobileMenuOpen && !isDesktop, () => setMobileMenuOpen(false), "Navigation");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("vault:sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const location = useLocation();
  const { addToast } = useToast();

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("vault:sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Keyboard shortcut Ctrl+B or Cmd+B to toggle sidebar on desktop
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]') || e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      if (window.matchMedia("(min-width: 1024px)").matches && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Extract folderId from URL if user is inside /folder/:folderId
  const folderMatch = location.pathname.match(/\/folder\/([^/]+)/);
  const currentFolderId = folderMatch ? folderMatch[1] : null;
  const isExplorerRoute = /^\/dashboard\/?$/.test(location.pathname) || location.pathname.startsWith("/folder/");

  const handleDroppedFiles = (filesList) => {
    if (!filesList || filesList.length === 0) return;

    const filesArray = Array.from(filesList).slice(0, MAX_BATCH_FILES);
    const validFiles = [];

    for (const f of filesArray) {
      if (f.size > MAX_FILE_SIZE_BYTES) {
        addToast(`"${f.name}" exceeds 100MB limit`, "error");
      } else {
        validFiles.push(f);
      }
    }

    if (validFiles.length === 0) return;

    const queueItems = createQueueItems(validFiles);
    addToast(`Uploading batch of ${validFiles.length} ${validFiles.length === 1 ? "file" : "files"}...`, "info");

    processUploadBatch(queueItems, currentFolderId, {
      onBatchComplete: (summary) => {
        window.dispatchEvent(new CustomEvent("vault:files-changed"));

        if (summary.failed === 0) {
          addToast(`All ${summary.completed} files uploaded successfully!`, "success");
        } else {
          addToast(`${summary.completed} uploaded, ${summary.failed} failed`, "warning");
        }
      },
    });
  };

  return (
    <div className="vd-design vd-shell">
      <a className="vd-shell__skip" href="#vault-main">Skip to files</a>
      <DropzoneOverlay onFileDropped={handleDroppedFiles} />
      <div className={`vd-shell__sidebar ${sidebarCollapsed ? "vd-shell__sidebar--collapsed" : ""}`}>
        {isDesktop && <Sidebar key={user?.id} collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} />}
      </div>
      <div className="vd-shell__workspace">
        <Topbar key={user?.id} onToggleMobileMenu={() => setMobileMenuOpen((value) => !value)} mobileMenuOpen={mobileMenuOpen} />
        <main id="vault-main" className="vd-shell__main" tabIndex={-1}>
          <div className="vd-shell__content"><Suspense fallback={<WorkspaceLoading />}>{isExplorerRoute ? <Outlet /> : <div className="legacy-ui vd-shell__legacy-page"><Outlet /></div>}</Suspense></div>
        </main>
      </div>
      {mobileMenuOpen && !isDesktop && (
        <div data-dialog-root className="vd-shell__drawer-root">
          <div className="vd-shell__backdrop" onClick={() => setMobileMenuOpen(false)} />
          <div {...drawerProps} id="vault-navigation-drawer" className="vd-shell__drawer">
            <Sidebar key={user?.id} onCloseMobileMenu={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
