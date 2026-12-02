import { useEffect, useRef } from "react";
const dialogs = [];
const inertNodes = new Map();
let originalOverflow;
const selector = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialog(isOpen, onClose, label) {
  const ref = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!isOpen || !ref.current) return;
    const dialog = ref.current;
    const previous = document.activeElement;
    // Walk sibling branches so nested drawers isolate the app without disabling their backdrop.
    const background = [];
    let branch = dialog.closest("[data-dialog-root]") || dialog.parentElement;
    while (branch && branch !== document.body) {
      background.push(...[...branch.parentElement.children].filter((node) => node !== branch));
      branch = branch.parentElement;
    }
    for (const node of background) {
      const state = inertNodes.get(node) || { count: 0, previous: node.inert };
      state.count++; inertNodes.set(node, state); node.inert = true;
    }
    if (!dialogs.length) originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogs.push(dialog);
    const controls = () => [...dialog.querySelectorAll(selector)].filter((node) => !node.closest('[hidden], [inert]') && getComputedStyle(node).display !== 'none');
    (controls()[0] || dialog).focus();
    const keydown = (event) => {
      if (dialogs.at(-1) !== dialog) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); close.current?.(); }
      if (event.key === "Tab") {
        const items = controls(); const first = items[0] || dialog; const last = items.at(-1) || dialog;
        if (!items.length || !dialog.contains(document.activeElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault(); (event.shiftKey ? last : first).focus();
        }
      }
    };
    const focusin = (event) => { if (dialogs.at(-1) === dialog && !dialog.contains(event.target)) (controls()[0] || dialog).focus(); };
    document.addEventListener("keydown", keydown, true);
    document.addEventListener("focusin", focusin);
    return () => {
      dialogs.splice(dialogs.indexOf(dialog), 1);
      for (const node of background) {
        const state = inertNodes.get(node);
        if (--state.count === 0) { node.inert = state.previous; inertNodes.delete(node); }
      }
      if (!dialogs.length) document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", keydown, true);
      document.removeEventListener("focusin", focusin);
      if (previous?.isConnected) previous.focus();
    };
  }, [isOpen]);
  return { ref, role: "dialog", "aria-modal": true, "aria-label": label, tabIndex: -1 };
}
