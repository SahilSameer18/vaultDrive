import prisma from "../lib/prisma.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import { restoreTrashedItem, purgeTrashedItems } from "../utils/trash.js";

// Fetch top-level trashed items (hierarchical view: hides nested sub-items whose parent is also in Trash)
export const getTrashItems = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // 1. Fetch all trashed folders and files for user
    const [trashedFolders, trashedFiles] = await Promise.all([
      prisma.folder.findMany({
        where: { userId, deletedAt: { not: null } },
        orderBy: { deletedAt: "desc" },
        include: {
          _count: {
            select: { files: true, children: true },
          },
        },
      }),
      prisma.file.findMany({
        where: { userId, deletedAt: { not: null } },
        orderBy: { deletedAt: "desc" },
      }),
    ]);

    const trashedFolderIdSet = new Set(trashedFolders.map((f) => f.id));

    // 2. Filter top-level items: Only show items whose parent folder is NOT in trash
    const topLevelFolders = trashedFolders.filter(
      (f) => !f.parentId || !trashedFolderIdSet.has(f.parentId)
    );

    const topLevelFiles = trashedFiles.filter(
      (f) => !f.folderId || !trashedFolderIdSet.has(f.folderId)
    );

    const totalTrashedBytes = trashedFiles.reduce(
      (acc, f) => acc + (f.size || 0),
      0
    );

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          folders: topLevelFolders,
          files: topLevelFiles,
          totalTrashedItems: trashedFolders.length + trashedFiles.length,
          totalTrashedBytes,
        },
        "Trash items retrieved successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

// Fetch contents of a specific trashed folder (for read-only browsing inside Trash)
export const getTrashFolderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const folder = await prisma.folder.findUnique({
      where: { id },
      include: {
        children: {
          where: { deletedAt: { not: null } },
          orderBy: { name: "asc" },
          include: {
            _count: { select: { files: true, children: true } },
          },
        },
        files: {
          where: { deletedAt: { not: null } },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!folder || folder.userId !== userId || !folder.deletedAt) {
      throw new ApiError(404, "Trashed folder not found");
    }

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { folder },
          "Trashed folder contents retrieved successfully"
        )
      );
  } catch (error) {
    next(error);
  }
};

export const restoreItem = async (req, res, next) => {
  try {
    const result = await restoreTrashedItem(req.user.id, req.params.id, req.body.type);
    return res.json(new ApiResponse(200, result, `Item restored to ${result.restoredTo}`));
  } catch (error) { next(error); }
};

async function purge(req, res, next, empty = false) {
  try {
    const result = await purgeTrashedItems(req.user.id, empty ? null : req.params.id, empty ? null : req.validated.query.type);
    const partial = result.failedFiles > 0;
    return res.status(partial ? 503 : 200).json({ success: !partial, data: result,
      message: partial ? "Some files could not be deleted. Failed items remain in Trash; retry to finish deletion." : "Permanent deletion completed" });
  } catch (error) { next(error); }
}
export const deletePermanently = (req, res, next) => purge(req, res, next);
export const emptyTrash = (req, res, next) => purge(req, res, next, true);
