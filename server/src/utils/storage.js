import ApiError from "./ApiError.js";

export const STORAGE_QUOTA = 1024 ** 3;
export const FILE_SIZE_LIMIT = 100 * 1024 ** 2;
export const AVATAR_SIZE_LIMIT = 5 * 1024 ** 2;

export async function storageUsage(tx, userId) {
  const [files, pending, cleanup, user, trash] = await Promise.all([
    tx.file.aggregate({ where: { userId }, _sum: { size: true }, _count: { id: true } }),
    tx.pendingUpload.aggregate({ where: { userId, consumedAt: null }, _sum: { size: true }, _count: { id: true } }),
    tx.assetDeletion.aggregate({ where: { userId }, _sum: { size: true } }),
    tx.user.findUnique({ where: { id: userId }, select: { avatarSize: true } }),
    tx.file.aggregate({ where: { userId, deletedAt: { not: null } }, _sum: { size: true } }),
  ]);
  const fileBytes = files._sum.size || 0;
  const pendingBytes = pending._sum.size || 0;
  const cleanupBytes = cleanup._sum.size || 0;
  const avatarBytes = user?.avatarSize || 0;
  const trashBytes = trash._sum.size || 0;
  return { totalBytes: fileBytes + pendingBytes + cleanupBytes + avatarBytes, fileBytes,
    activeBytes: fileBytes - trashBytes, trashBytes, pendingBytes, cleanupBytes, avatarBytes,
    pendingCount: pending._count.id, fileCount: files._count.id };
}

export function assertQuota(bytes) {
  if (bytes > STORAGE_QUOTA) throw new ApiError(409, "Storage quota exceeded. Empty Trash or finish pending upload cleanup to free space.");
}

export async function requireActiveFolder(tx, id, userId) {
  if (!id) return;
  const folder = await tx.folder.findUnique({ where: { id } });
  if (!folder || folder.userId !== userId || folder.deletedAt || folder.purgeRequestedAt) {
    throw new ApiError(404, "Target folder is not available");
  }
}

const FORMATS = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
  avif: "image/avif", svg: "image/svg+xml", pdf: "application/pdf", mp4: "video/mp4", webm: "video/webm",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg" };
export function verifiedMime(asset) {
  return FORMATS[String(asset.format).toLowerCase()] || "application/octet-stream";
}

export function validateAsset(asset, pending, deliveryType) {
  if (!asset || !Number.isSafeInteger(asset.bytes) || asset.bytes <= 0 || asset.public_id !== pending.publicId ||
      asset.type !== deliveryType || !["image", "video", "raw"].includes(asset.resource_type)) {
    throw new ApiError(503, "Unable to verify uploaded asset. Please retry.");
  }
  let url;
  try { url = new URL(asset.secure_url); } catch { throw new ApiError(503, "Storage returned an invalid asset URL"); }
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") throw new ApiError(503, "Storage returned an invalid asset URL");
  const avatar = pending.purpose === "avatar";
  if (asset.bytes > (avatar ? AVATAR_SIZE_LIMIT : FILE_SIZE_LIMIT) || asset.bytes > pending.size) {
    throw new ApiError(400, "Verified file size exceeds the upload reservation or file limit");
  }
  if (avatar && (asset.resource_type !== "image" || !["jpeg", "jpg", "png", "webp"].includes(asset.format))) {
    throw new ApiError(400, "Avatar must be a verified JPEG, PNG, or WebP image");
  }
}
