export const EMPTY_FILE_FILTERS = { type: "", date: "", size: "", sharing: "" };

/** Calendar date limits are inclusive at the start and exclusive at the end. */
export function fileFilterQuery(filters, now = new Date()) {
  const query = {};
  if (filters.type) query.type = filters.type;
  if (filters.sharing) query.sharing = filters.sharing;
  if (filters.size === "small") query.maxSize = 1048575;
  if (filters.size === "medium") { query.minSize = 1048576; query.maxSize = 10485760; }
  if (filters.size === "large") query.minSize = 10485761;
  if (["7", "30"].includes(filters.date)) {
    const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - Number(filters.date) + 1);
    const end = new Date(now); end.setHours(0, 0, 0, 0); end.setDate(end.getDate() + 1);
    query.dateFrom = start.toISOString(); query.dateTo = end.toISOString();
  }
  return query;
}
