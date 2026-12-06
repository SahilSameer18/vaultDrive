import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import "../../styles/motion.css";

// This stays above account-bound providers: session resolution must not replay
// page entrances. Only a real pathname change can start a route transition.
export default function NavigationMotion() {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const input = useRef("keyboard");
  const activeAnimation = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    const pointer = () => { input.current = "pointer"; root.dataset.motionInput = "pointer"; };
    const keyboard = () => { input.current = "keyboard"; root.dataset.motionInput = "keyboard"; activeAnimation.current?.cancel(); };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => { if (reduced.matches) activeAnimation.current?.cancel(); };
    root.dataset.motionInput = input.current;
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", keyboard, true);
    reduced.addEventListener("change", preference);
    return () => {
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("keydown", keyboard, true);
      reduced.removeEventListener("change", preference);
      activeAnimation.current?.cancel();
      delete root.dataset.motionInput;
    };
  }, []);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    activeAnimation.current?.cancel();
    let observer, timer, frame;
    let finished = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    function enter() {
      if (finished) return;
      const target = document.querySelector(".vd-shell__content, .vd-auth__content, .lp-page main, #public-main");
      if (!target || document.querySelector(".vd-loading-screen, .vd-workspace-loading")) return;
      finished = true; observer?.disconnect(); clearTimeout(timer);
      if (input.current !== "pointer") {
        const focusTarget = target.hasAttribute("tabindex") ? target : target.closest("main[tabindex]");
        focusTarget?.focus({ preventScroll: true });
        return;
      }
      if (reduced.matches || !target.animate) return;
      const animation = target.animate([
        { opacity: .86, transform: "translateY(6px)" },
        { opacity: 1, transform: "translateY(0px)" },
      ], { id: "vd-route-enter", duration: 180, easing: getComputedStyle(target).getPropertyValue("--vd-ease").trim() || "ease-out" });
      activeAnimation.current = animation;
      animation.finished.catch(() => {}).finally(() => { if (activeAnimation.current === animation) activeAnimation.current = null; });
    }
    // Lazy routes may initially render Suspense. Observe only until the actual
    // destination arrives; never animate the loading fallback or old route.
    observer = new MutationObserver(enter);
    observer.observe(document.getElementById("root"), { childList: true, subtree: true });
    frame = requestAnimationFrame(enter);
    timer = setTimeout(() => { finished = true; observer.disconnect(); }, 3500);
    return () => { finished = true; cancelAnimationFrame(frame); clearTimeout(timer); observer.disconnect(); activeAnimation.current?.cancel(); };
  }, [pathname]);
  return null;
}
