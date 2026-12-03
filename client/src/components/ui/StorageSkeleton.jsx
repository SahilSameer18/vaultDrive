import { Skeleton } from "./feedback";

export default function StorageSkeleton() {
  return <div className="vd-storage-skeleton">
    <div className="vd-surface vd-management-workbench vd-storage-overview" data-surface="charcoal"><Skeleton label="Loading storage usage" lines={4} /></div>
    <div className="vd-storage-category-grid">{[0, 1, 2, 3].map((key) => <div className="vd-management-card" key={key}><Skeleton label="Loading storage category" lines={2} /></div>)}</div>
  </div>;
}
