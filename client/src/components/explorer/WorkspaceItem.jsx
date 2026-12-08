import { useEffect, useRef, useState } from "react";
import { useMenuKeyboard } from "../../hooks/useMenuKeyboard";
import { useToast } from "../ui/Toast";
import Icon from "../ui/Icon";
import { FileCategoryIcon } from "../../utils/fileIcons";
import { formatBytes, formatDate } from "../../utils/formatters";
import { handleFileDownload } from "../../utils/download";
import { workspaceItemAction } from "./workspaceInteractions";

function ActionMenu({ item, type, selected, onToggle, onInspect, onOpen, onRename, onTrash, onShare, onPrivacy, onFavourite, favouritePending }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [upward, setUpward] = useState(false);
  const [menuHeight, setMenuHeight] = useState(360);
  const ref = useRef(null);
  const trigger = useRef(null);
  const { addToast } = useToast();
  useMenuKeyboard(ref, open, setOpen);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  const actions = [
    ["Open", onOpen], ["Details", onInspect],
    [selected ? "Deselect" : "Select", onToggle],
    ...(type === "file" ? [["Download", async () => { try { await handleFileDownload(item.url, item.name); } catch (error) { addToast(error.message || "Unable to download file", "error"); } }], ["Share", onShare], [item.isPublic ? "Turn off public link" : "Create public link", onPrivacy]] : []),
    [item.isFavourite ? "Remove from favourites" : "Add to favourites", favouritePending ? null : onFavourite],
    ["Rename", onRename], ["Move to Trash", onTrash],
  ];
  return <div className="vd-item-menu" ref={ref} onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Tab") setOpen(false); }}>
    <button ref={trigger} type="button" className="vd-item-options" aria-label={`Options for ${item.name}`} aria-haspopup="menu" aria-expanded={open} disabled={busy} aria-busy={busy || undefined} onClick={() => { const rect = trigger.current.getBoundingClientRect(); const below = window.innerHeight - rect.bottom; const up = below < 360 && rect.top > below; setUpward(up); setMenuHeight(Math.max(80, Math.min(360, (up ? rect.top : below) - 16))); setOpen(!open); }}><Icon name="more" /></button>
    {open && <div role="menu" aria-label={`Actions for ${item.name}`} className={`vd-item-menu-panel ${upward ? "vd-item-menu-panel--up" : ""}`} style={{ maxHeight: menuHeight }}>{actions.filter(([, action]) => action).map(([label, action]) => <button key={label} type="button" role="menuitem" className={label === "Move to Trash" ? "vd-item-menu-danger" : ""} onClick={async () => { setOpen(false); trigger.current?.focus(); setBusy(true); try { await action(); } catch (error) { addToast(error.message || "Unable to complete action", "error"); } finally { setBusy(false); } }}>{label}</button>)}</div>}
  </div>;
}

export default function WorkspaceItem(props) {
  const { item, type, viewMode, isInspected, selected, selectionMode, onToggle, onInspect, onOpen, onFavourite, favouritePending } = props;
  const timer = useRef(null);
  const origin = useRef(null);
  const held = useRef(false);
  const pointerType = useRef("mouse");
  const clearTimer = () => { clearTimeout(timer.current); timer.current = null; };
  useEffect(() => () => clearTimeout(timer.current), []);
  const [imageFailed, setImageFailed] = useState(false);
  const isFolder = type === "folder";
  const showImage = !isFolder && viewMode === "grid" && item.mimeType?.startsWith("image/") && item.mimeType !== "image/svg+xml" && item.size <= 10 * 1024 * 1024 && !imageFailed;
  const ext = item.name?.includes(".") ? item.name.split(".").pop().slice(0, 6).toUpperCase() : "FILE";
  const actionFor = (event, double = false) => workspaceItemAction({
    folder: isFolder,
    touch: pointerType.current === "touch", narrow: window.matchMedia("(max-width: 767px)").matches,
    selecting: selectionMode, modified: event.ctrlKey || event.metaKey || event.shiftKey, held: held.current, double,
  });
  const activate = (event) => {
    if (event.target.closest("button, input, a")) return;
    if (isFolder && event.detail > 1) return;
    const action = actionFor(event);
    held.current = false;
    if (action === "toggle") onToggle();
    if (action === "open") onOpen();
    if (action === "inspect") { event.currentTarget.focus(); onInspect(); }
  };
  return <div
    className={`vd-workspace-item ${isFolder ? "vd-workspace-folder" : `vd-workspace-file vd-workspace-file--${viewMode}`} ${isInspected ? "is-inspected" : ""} ${selected ? "is-selected" : ""}`}
    role="group" tabIndex={0} aria-label={`${item.name}${selected ? ", selected" : ""}`} data-inspected={isInspected || undefined}
    onClick={activate}
    onDoubleClick={(event) => { if (!event.target.closest("button, input, a") && actionFor(event, true) === "open") onOpen(); }}
    onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === "Enter") { event.preventDefault(); onOpen(); } if (event.key === " ") { event.preventDefault(); onToggle(); } }}
    onPointerDown={(event) => {
      pointerType.current = event.pointerType;
      if (event.pointerType !== "touch" || event.target.closest("button, input, a")) return;
      held.current = false; origin.current = { x: event.clientX, y: event.clientY };
      clearTimer(); timer.current = setTimeout(() => { held.current = true; onToggle(); }, 450);
    }}
    onPointerMove={(event) => { if (origin.current && (Math.abs(event.clientX - origin.current.x) > 10 || Math.abs(event.clientY - origin.current.y) > 10)) clearTimer(); }}
    onPointerUp={clearTimer} onPointerCancel={clearTimer} onPointerLeave={clearTimer}
    onContextMenu={(event) => { if (held.current) event.preventDefault(); }}
  >
    <div className="vd-item-name">
      {selectionMode && <input type="checkbox" aria-label={`Select ${item.name}`} checked={selected} onChange={onToggle} onClick={(event) => event.stopPropagation()} />}
      <span className="vd-item-file-icon">{isFolder ? <Icon name="folder" size={34} /> : showImage ? <img src={item.url} alt="" loading="lazy" decoding="async" onError={() => setImageFailed(true)} /> : <FileCategoryIcon mimetype={item.mimeType} className="vd-file-category-icon" />}</span>
      <div><div className="vd-item-title"><strong title={item.name}>{item.name}</strong>{onFavourite && <button type="button" className="vd-item-star" aria-label={`${item.isFavourite ? "Remove" : "Add"} ${item.name} ${item.isFavourite ? "from" : "to"} favourites`} aria-pressed={!!item.isFavourite} disabled={favouritePending} aria-busy={favouritePending || undefined} onClick={(event) => { event.stopPropagation(); onFavourite(); }}><Icon name="star" size={16} /></button>}</div><small>{isFolder ? item._count?.files === undefined ? "Folder" : `${item._count.files} files` : formatBytes(item.size)}</small></div>
    </div>
    {!isFolder && <><span className="vd-item-type">{ext}</span><span className="vd-item-size vd-numeric">{formatBytes(item.size)}</span><span className="vd-item-date vd-numeric">{formatDate(item.createdAt)}</span><span className="vd-item-access">{item.isPublic ? "Public link" : "Link off"}{(item.accountShared || item.sharedWith?.length > 0) && " · Shared"}</span></>}
    <ActionMenu {...props} />
  </div>;
}
