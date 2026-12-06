import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import Icon from "./Icon";
import "../../styles/select.css";

const ease = [.22, 1, .36, 1];

function SelectPopup({ popupRef, id, label, caption, options, active, value, position, surface, onActive, onCommit, reduced }) {
  const present = useIsPresent();
  return <motion.div ref={popupRef} className="vd-design vd-surface vd-select-popup" data-surface={surface}
    data-placement={position?.placement || "bottom"} inert={!present}
    style={{ top: position?.top ?? 0, left: position?.left ?? 0, width: position?.width ?? 260, maxHeight: position?.maxHeight ?? 360, visibility: position ? "visible" : "hidden", pointerEvents: present ? undefined : "none" }}
    initial={{ opacity: reduced ? 1 : 0, transform: reduced ? "none" : "translateY(-4px) scale(.985)" }}
    animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
    exit={{ opacity: reduced ? 1 : 0, transform: reduced ? "none" : "translateY(-2px) scale(.99)", transition: { duration: reduced ? 0 : .12, ease } }}
    transition={{ duration: reduced ? 0 : .16, ease }}>
    {caption && <div className="vd-select-caption">{caption}</div>}
    <div id={id} className="vd-select-options" role="listbox" aria-label={label}>
      {options.map((option, index) => <div key={String(option.value)} id={`${id}-option-${index}`} role="option"
        aria-selected={String(option.value) === String(value)} data-active={index === active || undefined}
        data-value={String(option.value)} className="vd-select-option"
        onPointerDown={event => event.preventDefault()}
        onPointerMove={event => { if (event.pointerType !== "touch") onActive(index); }}
        onClick={() => { if (present) onCommit(index); }}>
        {option.icon && <span className="vd-select-option__icon" aria-hidden="true">{typeof option.icon === "string" ? <Icon name={option.icon} size={18} /> : option.icon}</span>}
        <span className="vd-select-option__copy"><span className="vd-select-option__label">{option.label}</span>{option.description && <span className="vd-select-option__description">{option.description}</span>}</span>
        <span className="vd-select-option__check" aria-hidden="true">{String(option.value) === String(value) && <Icon name="check" size={17} />}</span>
      </div>)}
    </div>
  </motion.div>;
}

/** Select-only combobox: focus stays on the trigger while options are explored. */
export default function Select({ label, value, options, onChange, prefix, caption, disabled = false, className = "" }) {
  const id = useId();
  const listId = `${id}-listbox`;
  const trigger = useRef(null);
  const popup = useRef(null);
  const search = useRef({ value: "", time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState(null);
  const [surface, setSurface] = useState("light");
  const reduced = useReducedMotion();
  const selectedIndex = options.findIndex(option => String(option.value) === String(value));
  const selected = options[selectedIndex];
  const activeIndex = Math.min(Math.max(active, 0), options.length - 1);

  function show(index = selectedIndex >= 0 ? selectedIndex : 0) {
    if (disabled || !options.length) return;
    setSurface(trigger.current?.closest("[data-surface]")?.dataset.surface === "charcoal" ? "charcoal" : "light");
    setPosition(null); setActive(index); setOpen(true); search.current = { value: "", time: 0 };
  }
  function commit(index) {
    const option = options[index];
    if (!option || disabled) return;
    setOpen(false); trigger.current?.focus({ preventScroll: true });
    if (String(option.value) !== String(value)) onChange?.(String(option.value));
  }

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!trigger.current?.contains(event.target) && !popup.current?.contains(event.target)) setOpen(false); };
    // Window capture closes this list before a containing dialog handles Escape.
    const keyboard = event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus({ preventScroll: true }); }
      else if (event.key === "Tab") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", keyboard, true);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", keyboard, true); };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !trigger.current || !popup.current) return;
    let frame;
    const measure = () => {
      const button = trigger.current, panel = popup.current;
      if (!button?.isConnected || !panel) return;
      const bounds = button.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight;
      if (bounds.bottom < 0 || bounds.top > viewportHeight) { setOpen(false); return; }
      const width = Math.min(Math.max(bounds.width, 260), viewportWidth - 16);
      const contentHeight = (panel.querySelector("[role='listbox']")?.scrollHeight || 0) + (panel.querySelector(".vd-select-caption")?.offsetHeight || 0) + 16;
      const desiredHeight = Math.min(360, contentHeight);
      const below = Math.max(0, viewportHeight - bounds.bottom - 16);
      const above = Math.max(0, bounds.top - 16);
      const placement = below >= Math.min(desiredHeight, 180) || below >= above ? "bottom" : "top";
      const maxHeight = Math.min(360, Math.max(44, placement === "bottom" ? below : above));
      const height = Math.min(desiredHeight, maxHeight);
      const next = {
        left: Math.max(8, Math.min(bounds.left, viewportWidth - width - 8)), width, maxHeight, placement,
        top: Math.max(8, Math.min(placement === "bottom" ? bounds.bottom + 8 : bounds.top - height - 8, viewportHeight - height - 8)),
      };
      setPosition(previous => previous && Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
    };
    const schedule = event => {
      if (event && popup.current?.contains(event.target)) return;
      cancelAnimationFrame(frame); frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => schedule()) : null;
    observer?.observe(trigger.current); observer?.observe(popup.current);
    window.addEventListener("resize", schedule); window.addEventListener("scroll", schedule, true);
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener("resize", schedule); window.removeEventListener("scroll", schedule, true); };
  }, [open, options.length, caption]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-option-${activeIndex}`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [open, activeIndex, listId]);

  function keyDown(event) {
    if (disabled || !options.length || event.altKey || event.ctrlKey || event.metaKey) return;
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
        : open ? (activeIndex + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length
        : selectedIndex >= 0 ? selectedIndex : event.key === "ArrowDown" ? 0 : options.length - 1;
      if (open) setActive(next); else show(next);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) commit(activeIndex); else show();
    } else if (event.key.length === 1) {
      event.preventDefault();
      const now = Date.now(), key = event.key.toLocaleLowerCase();
      let query = now - search.current.time < 700 ? search.current.value + key : key;
      if ([...query].every(character => character === key)) query = key;
      search.current = { value: query, time: now };
      const start = open ? activeIndex : selectedIndex;
      const index = Array.from({ length: options.length }, (_, offset) => (start + offset + 1 + options.length) % options.length)
        .find(candidate => String(options[candidate].label).toLocaleLowerCase().startsWith(query));
      if (index !== undefined) { if (!open) show(index); else setActive(index); search.current = { value: query, time: now }; }
    }
  }

  return <div className={`vd-select ${className}`.trim()}>
    <button ref={trigger} type="button" role="combobox" aria-label={label} aria-describedby={`${id}-value`}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
      disabled={disabled || !options.length} className="vd-select-trigger vd-select__trigger" onKeyDown={keyDown} onClick={() => { if (open) setOpen(false); else show(); }}>
      <span className="vd-select-trigger__value" aria-hidden="true">{prefix && <span className="vd-select-trigger__prefix">{prefix}:</span>}<span>{selected?.label || "Choose"}</span></span><Icon name="chevron" size={16} />
    </button>
    <span id={`${id}-value`} className="vd-select-sr">Current selection: {selected?.label || "None"}</span>
    {createPortal(<AnimatePresence>{open && <SelectPopup key={listId} popupRef={popup} id={listId} label={label} caption={caption} options={options} active={activeIndex} value={value} position={position} surface={surface} onActive={setActive} onCommit={commit} reduced={reduced} />}</AnimatePresence>, document.body)}
  </div>;
}
