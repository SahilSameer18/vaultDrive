const positive = (value) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;

/** Keep the authoritative usage total; incomplete category data never lowers it. */
export function storagePresentation(stats) {
  const used = positive(stats?.totalBytes);
  const quota = positive(stats?.totalQuotaBytes) || 1024 ** 3;
  const categorized = Object.values(stats?.categories || {}).reduce((total, category) => total + positive(category.bytes), 0);
  return { used, quota, free: Math.max(0, quota - used), percent: used / quota * 100, over: Math.max(0, used - quota), unclassified: Math.max(0, used - categorized) };
}
