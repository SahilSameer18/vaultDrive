import crypto from "node:crypto";
import prisma from "../lib/prisma.js";
import ApiError from "./ApiError.js";
import { withUserLock } from "./userTransaction.js";
import { descendantIds } from "./folderTree.js";
import { deleteFromCloudinary } from "./cloudinary.upload.js";

export function trashItems(userId, fileIds = [], folderIds = []) {
  return withUserLock(userId, async (tx) => {
    fileIds = [...new Set(fileIds)]; folderIds = [...new Set(folderIds)];
    const folders = await tx.folder.findMany({ where: { userId } });
    const files = fileIds.length ? await tx.file.findMany({ where: { userId, id: { in: fileIds } } }) : [];
    const ownedFolders = new Set(folders.map((folder) => folder.id));
    if (files.length !== fileIds.length || folderIds.some((id) => !ownedFolders.has(id))) {
      throw new ApiError(404, "Selected item not found");
    }
    const descendants = descendantIds(folders, folderIds);
    const data = { deletedAt: new Date(), deletionBatchId: crypto.randomUUID() };
    const changedFiles = await tx.file.updateMany({ where: { userId, deletedAt: null, purgeRequestedAt: null,
      OR: [{ id: { in: fileIds } }, { folderId: { in: descendants } }] }, data });
    const changedFolders = await tx.folder.updateMany({ where: { userId, deletedAt: null, purgeRequestedAt: null,
      id: { in: descendants } }, data });
    return { trashedFiles: changedFiles.count, trashedFolders: changedFolders.count };
  });
}

export function restoreTrashedItem(userId, id, type) {
  return withUserLock(userId, async (tx) => {
    const model = type === "folder" ? tx.folder : tx.file;
    const item = await model.findUnique({ where: { id } });
    if (!item || item.userId !== userId || !item.deletedAt) throw new ApiError(404, "Trashed item not found");
    if (item.purgeRequestedAt) throw new ApiError(409, "Permanent deletion has started. Retry deletion to finish it.");
    const parentId = type === "folder" ? item.parentId : item.folderId;
    const parent = parentId ? await tx.folder.findUnique({ where: { id: parentId } }) : null;
    const target = parent && parent.userId === userId && !parent.deletedAt && !parent.purgeRequestedAt ? parentId : null;
    if (type === "folder") {
      const folders = await tx.folder.findMany({ where: { userId } });
      const allowed = folders.filter((f) => !f.deletedAt || f.deletionBatchId === item.deletionBatchId);
      const ids = descendantIds(allowed, [id]);
      const selectedIds = new Set(ids);
      if (folders.some((f) => selectedIds.has(f.id) && f.purgeRequestedAt)) throw new ApiError(409, "Contents are being permanently deleted");
      await tx.folder.update({ where: { id }, data: { parentId: target } });
      const sameDeletion = { userId, deletionBatchId: item.deletionBatchId, purgeRequestedAt: null, deletedAt: { not: null } };
      await tx.folder.updateMany({ where: { ...sameDeletion, id: { in: ids } }, data: { deletedAt: null, deletionBatchId: null } });
      await tx.file.updateMany({ where: { ...sameDeletion, folderId: { in: ids } }, data: { deletedAt: null, deletionBatchId: null } });
      return { id, type, restoredTo: target ? "folder" : "root" };
    }
    const file = await tx.file.update({ where: { id }, data: { folderId: target, deletedAt: null, deletionBatchId: null } });
    return { file, type, restoredTo: target ? "folder" : "root" };
  });
}

// Mark first, then call storage outside the transaction. Failed work remains visible and retryable.
export async function purgeTrashedItems(userId, id, type) {
  const selection = await withUserLock(userId, async (tx) => {
    const allFolders = await tx.folder.findMany({ where: { userId } });
    let folderIds = [], files;
    if (id && type === "folder") {
      const root = allFolders.find((f) => f.id === id && f.deletedAt);
      if (!root) throw new ApiError(404, "Trashed folder not found");
      folderIds = descendantIds(allFolders, [id]);
      const selectedIds = new Set(folderIds);
      if (allFolders.some((f) => selectedIds.has(f.id) && !f.deletedAt)) throw new ApiError(409, "Folder contains active items");
      files = await tx.file.findMany({ where: { userId, folderId: { in: folderIds } } });
    } else if (id) {
      const file = await tx.file.findUnique({ where: { id } });
      if (!file || file.userId !== userId || !file.deletedAt) throw new ApiError(404, "Trashed file not found");
      files = [file];
    } else {
      folderIds = allFolders.filter((f) => f.deletedAt).map((f) => f.id);
      const selectedIds = new Set(folderIds);
      if (allFolders.some((f) => !f.deletedAt && selectedIds.has(f.parentId))) throw new ApiError(409, "Trash contains active folders");
      const active = await tx.file.count({ where: { userId, deletedAt: null, folderId: { in: folderIds } } });
      if (active) throw new ApiError(409, "Trash contains active files");
      files = await tx.file.findMany({ where: { userId, deletedAt: { not: null } } });
    }
    if (files.some((f) => !f.deletedAt)) throw new ApiError(409, "Folder contains active files");
    const when = new Date();
    await tx.file.updateMany({ where: { userId, id: { in: files.map((f) => f.id) } }, data: { purgeRequestedAt: when } });
    await tx.folder.updateMany({ where: { userId, id: { in: folderIds } }, data: { purgeRequestedAt: when } });
    return { files, folderIds };
  });
  const succeeded = [], failed = [];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(3, selection.files.length) }, async () => {
    while (cursor < selection.files.length) {
      const file = selection.files[cursor++];
      try { await deleteFromCloudinary(file.publicId, file.resourceType, file.deliveryType); succeeded.push(file.id); }
      catch { failed.push(file.id); }
    }
  }));
  const result = await withUserLock(userId, async (tx) => {
    const deleted = await tx.file.deleteMany({ where: { userId, id: { in: succeeded }, purgeRequestedAt: { not: null } } });
    let purgedFolders = 0;
    if (!failed.length && selection.folderIds.length) {
      const remaining = await tx.file.count({ where: { userId, folderId: { in: selection.folderIds } } });
      if (!remaining) {
        const folders = await tx.folder.deleteMany({ where: { userId, id: { in: selection.folderIds }, purgeRequestedAt: { not: null } } });
        purgedFolders = folders.count;
      }
    }
    return { purgedFiles: deleted.count, purgedFolders, failedFiles: failed.length, failedFileIds: failed };
  });
  return result;
}

export async function drainAvatarDeletions(userId) {
  const rows = await prisma.assetDeletion.findMany({ where: userId ? { userId } : {}, take: 20, orderBy: { createdAt: "asc" } });
  for (const asset of rows) {
    try {
      await deleteFromCloudinary(asset.publicId, asset.resourceType, asset.deliveryType);
      await prisma.assetDeletion.deleteMany({ where: { id: asset.id } });
    } catch { /* Keep the durable record, including its quota charge, for retry. */ }
  }
}
