import { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Icon from "./Icon";
import { IconButton } from "./foundations";

const ToastContext = createContext(null);

function ToastItem({ toast, dismiss }) {
  const reduced = useReducedMotion();
  const clock = useRef({ remaining: toast.duration, start: 0, timer: null });
  const pause = () => {
    clearTimeout(clock.current.timer);
    if (clock.current.start) clock.current.remaining = Math.max(0, clock.current.remaining - (performance.now() - clock.current.start));
    clock.current.start = 0;
  };
  const resume = useCallback(() => {
    if (!toast.duration || clock.current.start) return;
    clock.current.start = performance.now();
    clock.current.timer = setTimeout(() => dismiss(toast.id), clock.current.remaining);
  }, [dismiss, toast.duration, toast.id]);
  useEffect(() => {
    const timerState = clock.current;
    resume();
    return () => {
      clearTimeout(timerState.timer);
      if (timerState.start) timerState.remaining = Math.max(0, timerState.remaining - (performance.now() - timerState.start));
      timerState.start = 0;
    };
  }, [resume]);
  const tone = toast.type === "error" ? "danger" : toast.type === "success" ? "success" : toast.type === "warning" ? "warning" : "info";
  return <motion.div layout={!reduced} className={`vd-toast vd-toast--${tone}`} initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 4 }} transition={{ duration: reduced ? 0 : .18 }} onPointerEnter={pause} onPointerLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) resume(); }} onFocus={pause} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) resume(); }}>
    <Icon name={toast.type === "success" ? "check" : toast.type === "error" ? "warning" : "info"} size={20} />
    <p role={toast.type === "error" ? "alert" : "status"} aria-atomic="true">{toast.message}</p>
    <IconButton label="Dismiss notification" icon="close" onClick={() => dismiss(toast.id)} />
  </motion.div>;
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const nextId = useRef(0);
  // Defer global announcements while a modal has isolated its background.
  useEffect(() => {
    const update = () => setModalOpen(Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')));
    const observer = new window.MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role", "aria-modal"] });
    update();
    return () => observer.disconnect();
  }, []);
  const addToast = useCallback((message, type = "info", duration) => {
    const id = ++nextId.current;
    const lifetime = duration ?? (type === "error" ? 0 : type === "success" ? 4000 : 5000);
    setToasts((prev) => prev.some((item) => item.message === message && item.type === type) ? prev : [...prev, { id, message, type, duration: lifetime }]);
    return id;
  }, []);
  const removeToast = useCallback((id) => setToasts((prev) => prev.filter((item) => item.id !== id)), []);
  return <ToastContext.Provider value={{ addToast, removeToast }}>
    {children}
    {!modalOpen && <div className="vd-design vd-toasts" role="region" aria-label="Notifications"><AnimatePresence>{toasts.slice(0, 3).map((toast) => <ToastItem key={toast.id} toast={toast} dismiss={removeToast} />)}</AnimatePresence></div>}
  </ToastContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
