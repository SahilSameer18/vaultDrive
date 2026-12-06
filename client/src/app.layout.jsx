import { useDialog } from "./hooks/useDialog";
import { Suspense, useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "./context/AuthContext";
import "./styles/workspace-shell.css";
import "./styles/management.css";
import { Outlet, useLocation } from "react-router-dom";
import WorkspaceLoading from "./components/ui/WorkspaceLoading";
import Topbar from "./components/layout/Topbar";
import Sidebar from "./components/layout/Sidebar";
import DropzoneOverlay from "./components/file/DropzoneOverlay";
import { foldersApi } from "./api/folders.api";
import { useUploads } from "./context/UploadContext";

function MobileNavigationDrawer({ userId, onClose }) {
  const dialog = useDialog(true, onClose, "Navigation");
  const reduced = useReducedMotion();
  return (
    <motion.div
      data-dialog-root
      data-motion-drawer
      className="vd-shell__drawer-root"
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: reduced ? 1 : 0 }}
      transition={{ duration: reduced ? 0 : 0.18 }}
    >
      <div className="vd-shell__backdrop" onClick={onClose} />
      <motion.div
        {...dialog}
        id="vault-navigation-drawer"
        className="vd-shell__drawer"
        initial={{ transform: reduced ? "none" : "translateX(-100%)" }}
        animate={{ transform: "translateX(0%)" }}
        exit={{ transform: reduced ? "none" : "translateX(-100%)" }}
        transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <Sidebar key={userId} onCloseMobileMenu={onClose} />
      </motion.div>
    </motion.div>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia("(min-width: 1024px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("vault:sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const location = useLocation();
  const uploads = useUploads();
  const [dropError, setDropError] = useState("");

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
      if (
        document.querySelector('[role="dialog"][aria-modal="true"]') ||
        e.target.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
        )
      )
        return;
      if (
        window.matchMedia("(min-width: 1024px)").matches &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "b"
      ) {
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

  const handleDroppedFiles = async (files) => {
    const capturedFiles = Array.from(files || []);
    const destinationId = currentFolderId;
    try {
      const folder = destinationId
        ? (await foldersApi.getById(destinationId)).data.data.folder
        : null;
      const label =
        folder?.breadcrumbs?.map((entry) => entry.name).join(" / ") ||
        folder?.name ||
        "My files";
      const result = uploads.admit(capturedFiles, destinationId, label);
      setDropError(result.error || "");
    } catch {
      setDropError(
        "This upload destination is unavailable. Open a valid folder and try again.",
      );
    }
  };

  return (
    <div className="vd-design vd-shell">
      <a className="vd-shell__skip" href="#vault-main">
        Skip to files
      </a>
      <DropzoneOverlay
        onFileDropped={handleDroppedFiles}
        destinationLabel={currentFolderId ? "Current folder" : "My files"}
      />
      <div
        className={`vd-shell__sidebar ${sidebarCollapsed ? "vd-shell__sidebar--collapsed" : ""}`}
      >
        {isDesktop && (
          <Sidebar
            key={user?.id}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
          />
        )}
      </div>
      <div className="vd-shell__workspace">
        <Topbar
          key={user?.id}
          onToggleMobileMenu={() => setMobileMenuOpen((value) => !value)}
          mobileMenuOpen={mobileMenuOpen}
        />
        <main id="vault-main" className="vd-shell__main" tabIndex={-1}>
          <div className="vd-shell__content">
            {dropError && (
              <div className="vd-feedback vd-feedback--error" role="alert">
                {dropError}
                <button type="button" onClick={() => setDropError("")}>
                  Dismiss
                </button>
              </div>
            )}
            <Suspense fallback={<WorkspaceLoading />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
      <AnimatePresence>
        {mobileMenuOpen && !isDesktop && (
          <MobileNavigationDrawer
            key="navigation-drawer"
            userId={user?.id}
            onClose={() => setMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
