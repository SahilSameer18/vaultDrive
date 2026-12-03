import FileSkeleton from "./FileSkeleton";
import { Skeleton } from "./feedback";

/** Local route fallback: the surrounding shell remains available. */
export default function WorkspaceLoading() {
  return <div className="vd-design vd-workspace-loading">
    <Skeleton label="Loading page" lines={1} />
    <div className="vd-surface vd-workspace-loading__content" data-surface="charcoal"><FileSkeleton viewMode="list" /></div>
  </div>;
}
