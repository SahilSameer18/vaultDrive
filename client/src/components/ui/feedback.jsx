import Icon from "./Icon";

export function EmptyState({ title, description, icon = "folder", children }) {
  return <div className="vd-empty">
    <Icon name={icon} size={32} />
    <h3>{title}</h3>
    <p>{description}</p>
    {children}
  </div>;
}

export function Skeleton({ label = "Loading", lines = 2 }) {
  return <div className="vd-stack" role="status" aria-label={label}>
    {Array.from({ length: Math.max(1, Math.min(10, lines)) }, (_, index) => <span key={index} aria-hidden="true" className="vd-skeleton" style={{ width: index % 2 ? "70%" : "100%" }} />)}
  </div>;
}
