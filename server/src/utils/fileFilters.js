const documentTypes = [
  "text/", "application/json", "application/javascript", "application/msword",
  "application/vnd.openxmlformats-officedocument", "application/vnd.ms-",
  "application/vnd.oasis.opendocument", "application/rtf",
];
const archiveTypes = ["application/zip", "application/x-zip", "application/x-rar", "application/vnd.rar", "application/x-7z", "application/x-tar", "application/gzip", "application/x-gzip", "application/x-bzip"];
const prefix = (value) => ({ mimeType: { startsWith: value, mode: "insensitive" } });
const typeFilters = {
  image: prefix("image/"), video: prefix("video/"), audio: prefix("audio/"), pdf: { mimeType: { equals: "application/pdf", mode: "insensitive" } },
  document: { OR: documentTypes.map(prefix) }, archive: { OR: archiveTypes.map(prefix) },
};

/** Build once so page results and their count use the identical owner-bound scope. */
export function ownedFileWhere(userId, query) {
  const { folderId, search, favourite, type, dateFrom, dateTo, minSize, maxSize, sharing } = query;
  const types = type ? (Array.isArray(type) ? type : [type]) : [];
  return {
    userId, deletedAt: null, purgeRequestedAt: null,
    ...(folderId ? { folderId: ["root", "null"].includes(folderId) ? null : folderId } : {}),
    ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
    ...(favourite !== undefined ? { isFavourite: favourite } : {}),
    ...(types.length ? { OR: types.map((value) => value === "other" ? { NOT: { OR: Object.values(typeFilters) } } : typeFilters[value]) } : {}),
    ...(dateFrom || dateTo ? { createdAt: { ...(dateFrom ? { gte: new Date(dateFrom) } : {}), ...(dateTo ? { lt: new Date(dateTo) } : {}) } } : {}),
    ...(minSize !== undefined || maxSize !== undefined ? { size: { ...(minSize !== undefined ? { gte: minSize } : {}), ...(maxSize !== undefined ? { lte: maxSize } : {}) } } : {}),
    ...(sharing === "public" ? { isPublic: true } : sharing === "shared" ? { sharedWith: { some: {} } } : sharing === "private" ? { isPublic: false, sharedWith: { none: {} } } : {}),
  };
}
