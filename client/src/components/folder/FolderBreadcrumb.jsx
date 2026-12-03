import { Link } from "react-router-dom";
import Icon from "../ui/Icon";
import "../../styles/folder-breadcrumb.css";

export default function FolderBreadcrumb({ breadcrumbs = [] }) {
  const collapsed = breadcrumbs.length > 2;
  const visible = collapsed ? breadcrumbs.slice(-1) : breadcrumbs;
  return <nav aria-label="Directory navigation" className="vd-design vd-breadcrumb">
    <Link to="/dashboard" aria-current={breadcrumbs.length ? undefined : "page"}><Icon name="folder" size={18} /><span>My files</span></Link>
    {collapsed && <><span className="vd-breadcrumb__separator" aria-hidden="true">/</span><details className="vd-breadcrumb__overflow">
      <summary aria-label="Earlier folders" title="Earlier folders">…</summary>
      <div className="vd-breadcrumb__ancestors">{breadcrumbs.slice(0, -1).map((crumb) => <Link key={crumb.id} to={`/folder/${crumb.id}`} title={crumb.name} onClick={(event) => { event.currentTarget.closest("details").open = false; }}>{crumb.name}</Link>)}</div>
    </details></>}
    {visible.map((crumb, index) => <span className="vd-breadcrumb__part" key={crumb.id}>
      <span className="vd-breadcrumb__separator" aria-hidden="true">/</span>
      {index === visible.length - 1 ? <span className="vd-breadcrumb__current" aria-current="page" title={crumb.name}>{crumb.name}</span> : <Link to={`/folder/${crumb.id}`} title={crumb.name}>{crumb.name}</Link>}
    </span>)}
  </nav>;
}
