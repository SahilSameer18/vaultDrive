import prisma from "../lib/prisma.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import { withUserLock } from "../utils/userTransaction.js";
import { trashItems } from "../utils/trash.js";

// Helper function to check if targetParentId is a subfolder/descendant of folderId (prevents circular loops)
const checkCircularDependency = async (folderId, targetParentId, userId, db) => {
  const folders = await db.folder.findMany({ where: { userId }, select: { id: true, parentId: true } });
  const parents = new Map(folders.map((folder) => [folder.id, folder.parentId]));
  const seen = new Set([folderId]);
  let current = targetParentId;
  while (current) {
    if (seen.has(current)) return true;
    seen.add(current); current = parents.get(current);
  }
  return false;
};

// Create a new folder under root or inside a parent folder
export const createFolder = async (req, res, next) => {
  try {
    const { name, parentId } = req.body;
    const userId = req.user.id;
    const folder = await withUserLock(userId, async (tx) => {
      const trimmedName = name ? name.trim() : "";
      if (!trimmedName) {
        throw new ApiError(400, "Folder name cannot be empty");
      }

      // Normalize parentId string ("root" or "null" -> null)
      const normalizedParentId =
        parentId === "root" || parentId === "null" || !parentId
          ? null
          : parentId;

      // Validate parent folder ownership if parentId is provided
      if (normalizedParentId) {
        const parentFolder = await tx.folder.findUnique({
          where: { id: normalizedParentId },
        });
        if (!parentFolder || parentFolder.userId !== userId || parentFolder.deletedAt || parentFolder.purgeRequestedAt) {
          throw new ApiError(404, "Parent folder not found or in trash");
        }
      }

      // Prevent duplicate folder names under the same active parent directory
      const existingFolder = await tx.folder.findFirst({
        where: {
          userId,
          parentId: normalizedParentId,
          deletedAt: null,
          name: {
            equals: trimmedName,
            mode: "insensitive",
          },
        },
      });

      if (existingFolder) {
        throw new ApiError(
          400,
          `A folder named "${trimmedName}" already exists in this directory`
        );
      }

      const folder = await tx.folder.create({
        data: {
          name: trimmedName,
          userId,
          parentId: normalizedParentId,
        },
      });
      return folder;
    });

    return res
      .status(201)
      .json(new ApiResponse(201, { folder }, "Folder created successfully"));
  } catch (error) {
    next(error);
  }
};

// List active folders owned by the user (supports parentId query filter)
export const getFolders = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { parentId, favourite, search, page, limit } = req.validated.query;

    const whereClause = { userId, deletedAt: null, purgeRequestedAt: null,
      ...(favourite !== undefined ? { isFavourite: favourite } : {}),
      ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
    };
    if (parentId === "root" || parentId === "null") {
      whereClause.parentId = null;
    } else if (parentId) {
      whereClause.parentId = parentId;
    }

    const folders = await prisma.folder.findMany({
      where: whereClause,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      ...(favourite !== undefined ? { skip: (page - 1) * limit, take: limit } : {}),
      include: {
        _count: {
          select: {
            files: { where: { deletedAt: null } },
            children: { where: { deletedAt: null } },
          },
        },
      },
    });

    const totalCount = favourite !== undefined ? await prisma.folder.count({ where: whereClause }) : folders.length;
    return res.status(200).json(new ApiResponse(200, {
      folders,
      ...(favourite !== undefined ? { pagination: { page, limit, totalCount, totalPages: Math.ceil(totalCount / limit) } } : {}),
    }, "Folders retrieved successfully"));
  } catch (error) {
    next(error);
  }
};

// Fetch folder details including contained files, subfolders, and parent breadcrumbs
export const getFolderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const folder = await prisma.folder.findUnique({
      where: { id },
      include: {
        children: {
          where: { deletedAt: null },
          select: {
            id: true,
            name: true,
            createdAt: true,
            isFavourite: true,
            _count: {
              select: {
                files: { where: { deletedAt: null } },
                children: { where: { deletedAt: null } },
              },
            },
          },
          orderBy: { name: "asc" },
        },
        files: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!folder || folder.userId !== userId || folder.deletedAt) {
      throw new ApiError(404, "Folder not found or in trash");
    }

    // High-speed in-memory breadcrumb construction (single database query for all user folders)
    const allUserFolders = await prisma.folder.findMany({
      where: { userId, deletedAt: null },
      select: { id: true, name: true, parentId: true },
    });

    const folderMap = new Map(allUserFolders.map((f) => [f.id, f]));
    const breadcrumbs = [];
    let currId = folder.parentId;

    const seen = new Set();
    while (currId && folderMap.has(currId) && !seen.has(currId)) {
      seen.add(currId);
      const p = folderMap.get(currId);
      breadcrumbs.unshift({ id: p.id, name: p.name });
      currId = p.parentId;
    }
    breadcrumbs.push({ id: folder.id, name: folder.name });

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { folder: { ...folder, breadcrumbs } },
          "Folder details retrieved successfully"
        )
      );
  } catch (error) {
    next(error);
  }
};

// Rename or move a folder (includes cycle guard against circular folder structures)
export const updateFolder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const updatedFolder = await withUserLock(userId, async (tx) => {
      const { name, parentId } = req.body;

      const folder = await tx.folder.findUnique({ where: { id } });
      if (!folder || folder.userId !== userId || folder.deletedAt || folder.purgeRequestedAt) {
        throw new ApiError(404, "Folder not found or in trash");
      }

      const targetName = name !== undefined ? name.trim() : folder.name;
      if (!targetName) {
        throw new ApiError(400, "Folder name cannot be empty");
      }

      const targetParentId =
        parentId !== undefined
          ? parentId === "root" || parentId === "null" || !parentId
            ? null
            : parentId
          : folder.parentId;

      // If moving to a new parent folder, validate parent and check for circular dependency
      if (parentId !== undefined && targetParentId !== folder.parentId) {
        if (targetParentId === id) {
          throw new ApiError(400, "A folder cannot be its own parent");
        }
        if (targetParentId !== null) {
          const targetParent = await tx.folder.findUnique({
            where: { id: targetParentId },
          });
          if (!targetParent || targetParent.userId !== userId || targetParent.deletedAt || targetParent.purgeRequestedAt) {
            throw new ApiError(404, "Target parent folder not found or in trash");
          }
          // Check if targetParent is a descendant of folder (cycle prevention)
          const isCycle = await checkCircularDependency(id, targetParentId, userId, tx);
          if (isCycle) {
            throw new ApiError(
              400,
              "Cannot move a folder into one of its own subfolders (circular dependency)"
            );
          }
        }
      }

      // Prevent duplicate folder names under the target parent directory
      const existingFolder = await tx.folder.findFirst({
        where: {
          userId,
          parentId: targetParentId,
          deletedAt: null,
          name: {
            equals: targetName,
            mode: "insensitive",
          },
          id: { not: id }, // Exclude current folder being updated
        },
      });

      if (existingFolder) {
        throw new ApiError(
          400,
          `A folder named "${targetName}" already exists in the target directory`
        );
      }

      const updatedFolder = await tx.folder.update({
        where: { id },
        data: {
          ...(name !== undefined && { name: targetName }),
          ...(parentId !== undefined && { parentId: targetParentId }),
        },
      });
      return updatedFolder;
    });

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { folder: updatedFolder },
          "Folder updated successfully"
        )
      );
  } catch (error) {
    next(error);
  }
};

// Soft delete a folder and all its descendant subfolders & files (moves entire tree to Trash together!)
export const deleteFolder = async (req, res, next) => {
  try {
    const result = await trashItems(req.user.id, [], [req.params.id]);
    return res.json(new ApiResponse(200, result, "Folder and active contents moved to Trash"));
  } catch (error) { next(error); }
};

export const setFolderFavourite = async (req, res, next) => {
  try {
    const folder = await withUserLock(req.user.id, async (tx) => {
      const current = await tx.folder.findUnique({ where: { id: req.params.id } });
      if (!current || current.userId !== req.user.id || current.deletedAt || current.purgeRequestedAt) throw new ApiError(404, "Active folder not found");
      return tx.folder.update({ where: { id: current.id }, data: { isFavourite: req.body.isFavourite } });
    });
    return res.json(new ApiResponse(200, { folder }, "Favourite updated"));
  } catch (error) { next(error); }
};
