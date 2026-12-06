import { Button } from "./foundations";
import Select from "./Select";
import "../../styles/pagination.css";

export default function PaginationControls({ page, limit, totalCount, totalPages, onPageChange, onLimitChange }) {
  if (totalCount === 0) return null;
  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, totalCount);
  return <nav className="vd-pagination" aria-label="File pagination">
    <p>Showing <strong>{startItem}–{endItem}</strong> of <strong>{totalCount}</strong> files</p>
    <div className="vd-pagination__controls"><span>Per page</span><Select label="Files per page" caption="Files per page" value={String(limit)} onChange={selected => onLimitChange(Number(selected))} options={[10, 20, 50, 100].map(count => ({ value: String(count), label: String(count) }))} />
      <div className="vd-pagination__pages"><Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>← Prev</Button><span>{page} / {totalPages || 1}</span><Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next →</Button></div>
    </div>
  </nav>;
}
