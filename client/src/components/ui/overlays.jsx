import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, LayoutGroup, motion, useIsPresent, useReducedMotion } from "motion/react";
import { useDialog } from "../../hooks/useDialog";
import { useMenuKeyboard } from "../../hooks/useMenuKeyboard";
import { Button, IconButton } from "./foundations";

const ease = [.22, 1, .36, 1];

function DialogFrame({ title, children, onClose, surface }) {
  const props = useDialog(true, onClose, title);
  const reduced = useReducedMotion();
  return (
    <motion.div data-dialog-root className="vd-design vd-dialog-root" initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: reduced ? 1 : 0 }} transition={{ duration: reduced ? 0 : .15 }}>
      <div className="vd-dialog-backdrop" onClick={onClose} />
      <motion.section {...props} className="vd-surface vd-dialog" data-surface={surface} initial={{ transform: reduced ? "none" : "translateY(8px) scale(.985)" }} animate={{ transform: "translateY(0px) scale(1)" }} exit={{ transform: reduced ? "none" : "translateY(4px) scale(.99)" }} transition={{ duration: reduced ? 0 : .22, ease }}>
        {children}
      </motion.section>
    </motion.div>
  );
}

/** Keep the focus trap active throughout exit; cleanup runs when the frame unmounts. */
export function Dialog({ open, onClose, title, children, surface = "light" }) {
  return createPortal(<AnimatePresence>{open && <DialogFrame key="dialog" title={title} onClose={onClose} surface={surface}>{children}</DialogFrame>}</AnimatePresence>, document.body);
}

function MenuBody({ children, id }) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  return <motion.div id={id} role="menu" inert={!present} className="vd-menu" initial={{ opacity: reduced ? 1 : 0, transform: reduced ? "none" : "translateY(-4px)" }} animate={{ opacity: 1, transform: "translateY(0px)" }} exit={{ opacity: reduced ? 1 : 0 }} transition={{ duration: reduced ? 0 : .14, ease }}>{children}</motion.div>;
}

export function Menu({ label, items, onAction }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  useMenuKeyboard(ref, open, setOpen);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const keydown = (event) => { if (event.key === "Tab") setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", keydown);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", keydown); };
  }, [open]);
  return <div className="vd-menu-wrap" ref={ref}>
    <Button variant="secondary" ref={trigger} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((value) => !value)} icon="more">{label}</Button>
    <AnimatePresence>{open && <MenuBody id={id}>{items.map((item) => <button key={item.value} type="button" role="menuitem" className="vd-menu-item" disabled={item.disabled} onClick={() => { setOpen(false); trigger.current?.focus(); onAction?.(item.value); }}>{item.label}</button>)}</MenuBody>}</AnimatePresence>
  </div>;
}

export function Tooltip({ label, icon }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const id = useId();
  const hide = () => { clearTimeout(timer.current); setOpen(false); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return <span className="vd-tooltip-wrap" onPointerEnter={(event) => { if (event.pointerType !== "touch") { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(true), 350); } }} onPointerLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) hide(); }} onFocus={() => setOpen(true)} onBlur={hide} onKeyDown={(event) => { if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); hide(); } }}>
    <IconButton label={label} title="" icon={icon} aria-describedby={open ? id : undefined} />
    {open && <span className="vd-tooltip" id={id} role="tooltip">{label}</span>}
  </span>;
}

export function Tabs({ label, items }) {
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();
  const id = useId();
  const tabs = useRef([]);
  return <div>
    <LayoutGroup id={id}><div className="vd-tabs" role="tablist" aria-label={label} onKeyDown={(event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (active + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
      setActive(next); tabs.current[next]?.focus();
    }}>
      {items.map((item, index) => <button key={item.label} ref={(node) => { tabs.current[index] = node; }} type="button" className="vd-tab" role="tab" id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-selected={index === active} tabIndex={index === active ? 0 : -1} onClick={() => setActive(index)}>{index === active && <motion.span className="vd-tab__indicator" layoutId="selected-tab" initial={false} transition={{ duration: reduced || document.documentElement.dataset.motionInput !== "pointer" ? 0 : .18, ease }} />}{item.label}</button>)}
    </div></LayoutGroup>
    {items.map((item, index) => <div key={item.label} role="tabpanel" id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`} hidden={index !== active} tabIndex={0} className="vd-tab-panel">{item.content}</div>)}
  </div>;
}
