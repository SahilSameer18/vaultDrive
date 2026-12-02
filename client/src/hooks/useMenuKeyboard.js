import { useEffect } from "react";
export function useMenuKeyboard(ref, open, close) {
  useEffect(() => {
    if (!open || !ref.current) return;
    const container = ref.current;
    const trigger = container.querySelector("button");
    const getItems = () => [...container.querySelectorAll("button:not([disabled]), a[href], [data-menu-item]")].filter((node) => node !== trigger);
    getItems()[0]?.focus();
    const keydown = (event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(false); trigger?.focus(); }
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const items = getItems();
        const index = items.indexOf(document.activeElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    container.addEventListener("keydown", keydown);
    return () => container.removeEventListener("keydown", keydown);
  }, [ref, open, close]);
}
