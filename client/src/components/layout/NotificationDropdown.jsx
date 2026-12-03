import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMenuKeyboard } from "../../hooks/useMenuKeyboard";
import { useLatestRequest } from "../../hooks/useLatestRequest";
import { useToast } from "../ui/Toast";
import { Button, IconButton, Badge } from "../ui/foundations";
import { EmptyState, Skeleton } from "../ui/feedback";
import RequestError from "../ui/RequestError";
import Icon from "../ui/Icon";
import { notificationsApi } from "../../api/notifications.api";
import { filesApi } from "../../api/files.api";
import { formatDate } from "../../utils/formatters";
import FilePreviewModal from "../file/FilePreviewModal";
import "../../styles/notifications.css";

export default function NotificationDropdown() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState(null);
  const [mutationError, setMutationError] = useState("");
  const [preview, setPreview] = useState(null);
  const dropdown = useRef(null), bell = useRef(null), pending = useRef(null), previewRead = useRef(null), alive = useRef(false);
  const interaction = useRef(0);
  const closeDropdown = useCallback(() => { interaction.current++; previewRead.current?.abort(); if (!pending.current) setBusy(null); setOpen(false); }, []);
  const id = useId();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { run, cancel, loading, error } = useLatestRequest();
  useMenuKeyboard(dropdown, open, closeDropdown);
  const load = useCallback(() => {
    if (pending.current) return;
    return run(() => notificationsApi.getNotifications(), (res) => { setNotifications(res.data.data.notifications || []); setUnread(res.data.data.unreadCount || 0); });
  }, [run]);
  useEffect(() => {
    alive.current = true; load();
    const sync = () => { if (document.visibilityState === "visible") load(); };
    const timer = setInterval(sync, 15000);
    window.addEventListener("focus", sync); window.addEventListener("vault:notifications-changed", sync);
    return () => { alive.current = false; cancel(); previewRead.current?.abort(); clearInterval(timer); window.removeEventListener("focus", sync); window.removeEventListener("vault:notifications-changed", sync); };
  }, [load, cancel]);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => { if (!dropdown.current?.contains(event.target)) closeDropdown(); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open, closeDropdown]);
  const mutate = async (key, request, publish) => {
    if (pending.current) return false;
    pending.current = key; setBusy(key); setMutationError(""); cancel();
    try { await request(); if (!alive.current) return false; publish(); return true; }
    catch (reason) { if (alive.current) setMutationError(reason.response?.data?.message || "Couldn’t update this notification. Try again."); return false; }
    finally { pending.current = null; if (alive.current) { setBusy(null); load(); } }
  };
  const markAll = () => mutate("all", () => notificationsApi.markAllAsRead(), () => { setUnread(0); setNotifications((items) => items.map((item) => ({ ...item, isRead: true }))); });
  const dismiss = (notification) => mutate(notification.id, () => notificationsApi.deleteNotification(notification.id), () => { setNotifications((items) => items.filter((item) => item.id !== notification.id)); if (!notification.isRead) setUnread((count) => Math.max(0, count - 1)); bell.current?.focus(); });
  const openNotification = async (notification) => {
    if (pending.current || busy) return;
    const generation = ++interaction.current;
    if (!notification.isRead) {
      const marked = await mutate(notification.id, () => notificationsApi.markAsRead(notification.id), () => { setNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, isRead: true } : item)); setUnread((count) => Math.max(0, count - 1)); });
      if (!marked || interaction.current !== generation) return;
    }
    previewRead.current?.abort();
    const controller = new AbortController(); previewRead.current = controller;
    if (notification.fileId && notification.type !== "ACCESS_REVOKED") {
      setBusy(notification.id);
      try {
        const res = await filesApi.getById(notification.fileId, { signal: controller.signal });
        if (controller.signal.aborted || !alive.current) return;
        if (!res.data?.data?.file) throw new Error("File unavailable");
        setOpen(false); bell.current?.focus(); setPreview(res.data.data.file);
      } catch (reason) {
        if (!controller.signal.aborted && alive.current) { addToast(reason.response?.data?.message || "This file is unavailable or your access has changed.", "error"); setOpen(false); if (notification.type === "FILE_SHARED") navigate("/shared"); }
      } finally { if (!controller.signal.aborted && alive.current) setBusy(null); }
    } else {
      setOpen(false); bell.current?.focus();
      if (notification.type === "STORAGE_WARNING") navigate("/storage");
      else if (notification.type === "FILE_SHARED" || notification.type === "ACCESS_REVOKED") navigate("/shared");
    }
  };
  return <div className="vd-design vd-notifications" ref={dropdown}>
    <button ref={bell} type="button" className="vd-notifications__bell" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => { if (open) closeDropdown(); else { interaction.current++; previewRead.current?.abort(); if (!pending.current) setBusy(null); setOpen(true); load(); } }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M10 21h4" /></svg>
      {unread > 0 && <span className="vd-notifications__count" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
    </button>
    {open && <section id={id} className="vd-notifications__panel" aria-label="Notifications">
      <header><div><h2>Notifications</h2>{unread > 0 && <Badge tone="accent">{unread} unread</Badge>}</div><IconButton label="Close notifications" icon="close" onClick={() => { closeDropdown(); bell.current?.focus(); }} /></header>
      {unread > 0 && <Button size="sm" variant="quiet" disabled={!!busy} loading={busy === "all"} onClick={markAll}>Mark all read</Button>}
      <RequestError message={error} onRetry={load} />
      {mutationError && <p role="alert" className="vd-feedback vd-feedback--error">{mutationError}</p>}
      {loading && !notifications.length ? <Skeleton label="Loading notifications" lines={3} /> : !loading && !error && !notifications.length ? <EmptyState title="You’re all caught up" description="File sharing and storage updates will appear here." icon="check" /> : <div className="vd-notifications__list" aria-busy={loading}>
        {notifications.map((notification) => <article key={notification.id} className={`vd-notification ${notification.isRead ? "" : "vd-notification--unread"}`}>
          <div className="vd-notification__symbol"><Icon name={notification.type === "ACCESS_REVOKED" ? "warning" : notification.type === "STORAGE_WARNING" ? "info" : "document"} size={20} /></div>
          <button type="button" className="vd-notification__open" onClick={() => openNotification(notification)} disabled={!!busy} aria-label={`${notification.title}${notification.isRead ? "" : ", unread"}`}><strong>{notification.title}</strong><span>{notification.message}</span><time dateTime={notification.createdAt}>{formatDate(notification.createdAt)}</time></button>
          <IconButton label={`Dismiss ${notification.title}`} icon="close" disabled={!!busy} onClick={() => dismiss(notification)} />
        </article>)}
      </div>}
      <footer>Showing your latest 30 notifications.</footer>
    </section>}
    <FilePreviewModal isOpen={!!preview} onClose={() => { previewRead.current?.abort(); setPreview(null); bell.current?.focus(); }} file={preview} />
  </div>;
}
