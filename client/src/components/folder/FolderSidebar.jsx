import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

// Helper function to build folder hierarchy tree from flat array
function buildFolderTree(flatFolders = []) {
  const map = new Map();
  const roots = [];

  flatFolders.forEach((f) => {
    map.set(f.id, { ...f, children: [] });
  });

  flatFolders.forEach((f) => {
    if (f.parentId && map.get(f.parentId)) {
      map.get(f.parentId).children.push(map.get(f.id));
    } else {
      roots.push(map.get(f.id));
    }
  });

  return roots;
}

export default function FolderSidebar({ folders = [], onSelectFolder, onRenameFolder, onDeleteFolder }) {
  const [expanded, setExpanded] = useState({});
  const location = useLocation();

  // Extract current folder ID from path /folder/:folderId
  const folderMatch = location.pathname.match(/\/folder\/([^/]+)/);
  const activeFolderId = folderMatch ? folderMatch[1] : null;

  // Auto-expand parent folders of active folder
  useEffect(() => {
    if (activeFolderId && folders.length > 0) {
      const activeFolder = folders.find((f) => f.id === activeFolderId);
      if (activeFolder && activeFolder.parentId) {
        const parents = new Map(folders.map((folder) => [folder.id, folder.parentId]));
        const visited = new Set();
        let parentId = activeFolder.parentId;
        const newExpanded = {};
        while (parentId && !visited.has(parentId)) {
          visited.add(parentId);
          newExpanded[parentId] = true;
          parentId = parents.get(parentId);
        }
        setExpanded((prev) => ({ ...prev, ...newExpanded }));
      }
    }
  }, [activeFolderId, folders]);

  const toggleExpand = (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRenameClick = (folder, e) => {
    e.preventDefault();
    e.stopPropagation();
    onRenameFolder && onRenameFolder(folder);
  };

  const handleDeleteClick = (folder, e) => {
    e.preventDefault();
    e.stopPropagation();
    onDeleteFolder && onDeleteFolder(folder);
  };

  const tree = buildFolderTree(folders);

  if (!tree.length) return null;

  const renderNodes = (nodes, depth = 0) => (
    <div className={`space-y-0.5 text-xs font-mono ${depth > 0 ? "pl-2.5 border-l border-[var(--theme-border)]/60 ml-2.5 mt-0.5" : ""}`}>
      {nodes.map((folder) => {
        const isActive = activeFolderId === folder.id;
        const isExpanded = !!expanded[folder.id];
        const hasChildren = folder.children && folder.children.length > 0;

        return (
          <div key={folder.id} className="space-y-0.5">
            <div
              className={`group flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-all ${
                isActive
                  ? "bg-[var(--theme-panel)] text-[var(--theme-text)] border border-white/15 font-semibold shadow-sm"
                  : "text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-panel)]/60 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {/* Expand / Collapse Arrow (Tree Chevron) */}
                {hasChildren ? (
                  <button
                    type="button"
                    onClick={(e) => toggleExpand(folder.id, e)}
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
                    className="p-0.5 rounded text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors cursor-pointer shrink-0"
                  >
                    <svg
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isExpanded ? "rotate-90 text-[var(--theme-text)]" : "text-[var(--theme-text-muted)]"
                      }`}
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                ) : (
                  <span className="w-3.5 h-3.5 shrink-0" />
                )}

                {/* Folder Link & Icon */}
                <Link
                  to={`/folder/${folder.id}`}
                  onClick={() => onSelectFolder && onSelectFolder(folder.id)}
                  className="flex items-center gap-2 min-w-0 flex-1 truncate"
                >
                  <svg
                    className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                      isActive ? "text-[var(--theme-text)]" : "text-[var(--theme-text-muted)]"
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <path d="M3 7h5l2 3h11v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                  <span className="truncate text-[11px]">{folder.name}</span>
                </Link>
              </div>

              {/* Hover Actions: Rename & Delete */}
              <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0 ml-1">
                {onRenameFolder && (
                  <button
                    type="button"
                    onClick={(e) => handleRenameClick(folder, e)}
                    className="p-1 rounded text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface)] transition-colors cursor-pointer"
                    title="Rename Folder"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="1.75" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="1.75" />
                    </svg>
                  </button>
                )}

                {onDeleteFolder && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteClick(folder, e)}
                    className="p-1 rounded text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] hover:bg-[var(--theme-surface)] transition-colors cursor-pointer"
                    title="Move Folder to Trash"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none">
                      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {/* Subfolders Recursive Branch */}
            {isExpanded && hasChildren && (
              <div className="animate-accordion-down overflow-hidden">
                {renderNodes(folder.children, depth + 1)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-1.5">
      <p className="px-2.5 text-[11px] font-medium text-[var(--theme-text-muted)]">
        Folders
      </p>
      {renderNodes(tree)}
    </div>
  );
}
