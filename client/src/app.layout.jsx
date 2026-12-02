import { useDialog } from "./hooks/useDialog";
import { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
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
    <div className="h-screen w-screen bg-[var(--theme-bg)] text-[var(--color-vault-text)] flex flex-col overflow-hidden font-sans selection:bg-vault-accent/30 selection:text-white">
      
      {/* Background Architectural Canvas for App Shell */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-grid-pattern opacity-15" />
        <div className="absolute top-0 right-1/4 w-[600px] h-[350px] bg-vault-accent/[0.025] blur-3xl" />
      </div>

      {/* Whole-page Drag & Drop Overlay */}
      <DropzoneOverlay onFileDropped={handleDroppedFiles} />

      {/* ── Top Navigation Bar ───────────────────────────────────────────── */}
      <Topbar
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
      />

      {/* ── Body: Sidebar + Main Content Viewport ────────────────────────── */}
      <div className="flex-1 flex overflow-hidden relative z-10">
        
        {/* Desktop Sidebar (Permanent Collapsible) */}
        <div
          className={`hidden lg:block h-full shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden ${
            sidebarCollapsed ? "w-[72px]" : "w-64 xl:w-72"
          }`}
        >
          {isDesktop && <Sidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
          />}
        </div>

        {/* Mobile Drawer Overlay (Slide in on mobile toggle) */}
        <div
          data-dialog-root
          className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
            mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          }`}
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity duration-300"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Sliding Drawer */}
          <div
            {...(!isDesktop && mobileMenuOpen ? drawerProps : {})}
            className={`relative w-72 sm:w-80 max-w-[85vw] h-full bg-[var(--theme-surface)] border-r border-[var(--theme-border)] shadow-2xl z-10 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            {!isDesktop && mobileMenuOpen && <Sidebar onCloseMobileMenu={() => setMobileMenuOpen(false)} />}
          </div>
        </div>

        {/* Main Content Area */}
        <main className="flex-1 h-full overflow-y-auto bg-[var(--theme-bg)] p-3.5 sm:p-5 lg:p-7">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>

      </div>

    </div>
  );
}



