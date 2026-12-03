import { Button } from "../ui/foundations";
import Icon from "../ui/Icon";
import { EMPTY_FILE_FILTERS } from "./fileFilterQuery.js";

const groups = [
  { key: "type", label: "Type", options: [["image", "Images"], ["video", "Videos"], ["audio", "Audio"], ["pdf", "PDFs"], ["document", "Documents"], ["archive", "Archives"], ["other", "Other files"]] },
  { key: "date", label: "Uploaded", options: [["7", "Last 7 days"], ["30", "Last 30 days"]] },
  { key: "size", label: "Size", options: [["small", "Under 1 MB"], ["medium", "1–10 MB"], ["large", "Over 10 MB"]] },
  { key: "sharing", label: "Access", options: [["private", "Private"], ["public", "Public link"], ["shared", "Shared with accounts"]] },
];

export default function FileFilters({ value, onChange }) {
  const active = groups.filter(({ key }) => value[key]);
  return <section className="vd-file-filters" aria-label="File filters">
    <div className="vd-file-filters__controls"><span className="vd-file-filters__label">File filters</span>
      {groups.map(({ key, label, options }) => <label key={key} className="vd-file-filter"><span className="sr-only">{label}</span><select aria-label={`Filter files by ${label.toLowerCase()}`} value={value[key]} onChange={(event) => onChange({ ...value, [key]: event.target.value })}><option value="">{label}: Any</option>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>)}
      {active.length > 0 && <Button variant="quiet" size="sm" onClick={() => onChange({ ...EMPTY_FILE_FILTERS })}>Clear all</Button>}
    </div>
    {active.length > 0 && <div className="vd-file-filters__chips" aria-label="Active file filters">{active.map(({ key, label, options }) => <button type="button" key={key} onClick={() => onChange({ ...value, [key]: "" })} aria-label={`Remove ${label.toLowerCase()} filter`}><span>{options.find(([id]) => id === value[key])?.[1]}</span><Icon name="close" size={14} /></button>)}</div>}
    <p>File filters apply to files. Folders follow your search and favourites selection.</p>
  </section>;
}
