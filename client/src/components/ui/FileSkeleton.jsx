import { usePageVisibility } from "../../hooks/usePageVisibility";
import "../../styles/workspace-loading.css";

export default function FileSkeleton({ count = 6, viewMode = "grid" }) {
  const visible = usePageVisibility();
  const items = Array.from({ length: Math.max(1, Math.min(20, count)) });
  return <div className={`vd-design vd-file-skeleton vd-file-skeleton--${viewMode === "list" ? "list" : "grid"}`} role="status" aria-label="Loading files" aria-busy="true" data-motion-paused={!visible || undefined}>
    {items.map((_, index) => <div className="vd-file-skeleton__item" key={index} aria-hidden="true">
      <span className="vd-skeleton vd-file-skeleton__cover" />
      <div className="vd-file-skeleton__text"><span className="vd-skeleton" /><span className="vd-skeleton" /></div>
      <span className="vd-skeleton vd-file-skeleton__badge" />
    </div>)}
  </div>;
}
