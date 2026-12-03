import { ownedFileWhere } from "../utils/fileFilters.js";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import prisma from "../lib/prisma.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import {
  generateUploadSignature,
  getCloudinaryResource,
} from "../utils/cloudinary.upload.js";
import { streamFile } from "../utils/streamFile.js";
import { withUserLock } from "../utils/userTransaction.js";
import { storageUsage, assertQuota, requireActiveFolder, validateAsset, verifiedMime,
  FILE_SIZE_LIMIT, AVATAR_SIZE_LIMIT, STORAGE_QUOTA } from "../utils/storage.js";
import { trashItems } from "../utils/trash.js";

const getShareSecret = () => {
  const secret = process.env.SHARE_ACCESS_TOKEN_SECRET;
  if (!secret) {
    throw new ApiError(500, "Server misconfiguration: SHARE_ACCESS_TOKEN_SECRET must be set");
  }
  return secret;
};

// Reserve storage before returning a signature. Trash and pending uploads retain their quota.
export const getSignUpload = async (req, res, next) => {
  try {
    const { filename, mimeType, size, folderId, purpose = "file" } = req.body;
    const userId = req.user.id;
    const limit = purpose === "avatar" ? AVATAR_SIZE_LIMIT : FILE_SIZE_LIMIT;
    if (!Number.isSafeInteger(size) || size <= 0 || size > limit) throw new ApiError(400, "Invalid upload size");
    if (purpose === "avatar" && !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      throw new ApiError(400, "Avatar must be JPEG, PNG, or WebP");
    }
    const signature = await withUserLock(userId, async (tx) => {
      await requireActiveFolder(tx, folderId, userId);
      const usage = await storageUsage(tx, userId);
      assertQuota(usage.totalBytes + size);
      if (usage.pendingCount >= 20) throw new ApiError(429, "Too many pending uploads. Complete or reconcile existing uploads first.");
      const id = crypto.randomUUID();
      const params = generateUploadSignature(userId, id, filename, mimeType, purpose);
      await tx.pendingUpload.create({ data: { id, userId, size, purpose,
        publicId: `${params.folder}/${params.publicId}`,
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000) } });
      return params;
    });
    return res.json(new ApiResponse(200, signature, "Upload reserved and signed"));
  } catch (error) { next(error); }
};

export const confirmUpload = async (req, res, next) => {
  try {
    const { name, resourceType, publicId, folderId } = req.body;
    const userId = req.user.id;
    if (!publicId.startsWith(`vaultDrive/${userId}/`)) throw new ApiError(403, "Asset does not belong to your vault");
    const existing = await prisma.file.findUnique({ where: { publicId } });
    if (existing) {
      if (existing.userId !== userId) throw new ApiError(403, "Asset does not belong to your vault");
      return res.json(new ApiResponse(200, { file: existing }, "Upload already confirmed"));
    }
    const pending = await prisma.pendingUpload.findUnique({ where: { publicId } });
    if (!pending || pending.userId !== userId || pending.purpose !== "file" || pending.consumedAt || pending.expiresAt <= new Date()) {
      throw new ApiError(409, "Upload signature is missing, consumed, or expired");
    }
    const asset = await getCloudinaryResource(publicId, resourceType || "image");
    validateAsset(asset, pending, "authenticated");
    const file = await withUserLock(userId, async (tx) => {
      const completed = await tx.file.findUnique({ where: { publicId } });
      if (completed) return completed;
      const current = await tx.pendingUpload.findUnique({ where: { publicId } });
      if (!current || current.userId !== userId || current.purpose !== "file" || current.consumedAt || current.expiresAt <= new Date()) {
        throw new ApiError(409, "Upload is no longer available for confirmation");
      }
      validateAsset(asset, current, "authenticated");
      await requireActiveFolder(tx, folderId, userId);
      const usage = await storageUsage(tx, userId);
      const newTotal = usage.totalBytes - current.size + asset.bytes;
      assertQuota(newTotal);
      await tx.pendingUpload.update({ where: { id: current.id }, data: { consumedAt: new Date() } });
      const created = await tx.file.create({ data: { name, size: asset.bytes, mimeType: verifiedMime(asset),
        resourceType: asset.resource_type, deliveryType: "authenticated", url: asset.secure_url,
        publicId, userId, folderId: folderId || null } });
      if (newTotal >= 800 * 1024 ** 2) {
        const recent = await tx.notification.findFirst({ where: { userId, type: "STORAGE_WARNING",
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
        if (!recent) await tx.notification.create({ data: { userId, type: "STORAGE_WARNING", title: "Vault Storage Alert",
          message: `You have used ${Math.round(newTotal / 1024 ** 2)} MB of your 1 GB storage quota.`, fileId: created.id } });
      }
      return created;
    });
    return res.status(201).json(new ApiResponse(201, { file }, "File upload confirmed"));
  } catch (error) { next(error); }
};

// List user's owned files with pagination, sorting, and folder filtering
export const getFiles = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      sortBy = "createdAt",
      sortOrder = "desc",
      page = 1,
      limit = 20,
    } = req.validated.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 20);
    const skip = (pageNum - 1) * limitNum;

    const where = ownedFileWhere(userId, req.validated.query);

    const [files, totalCount] = await Promise.all([
      prisma.file.findMany({
        where,
        orderBy: [{ [sortBy]: sortOrder }, { id: "asc" }],
        include: { _count: { select: { sharedWith: true } } },
        skip,
        take: limitNum,
      }),
      prisma.file.count({ where }),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          files: files.map(({ _count, ...file }) => ({ ...file, accountShared: (_count?.sharedWith || 0) > 0 })),
          pagination: {
            page: pageNum,
            limit: limitNum,
            totalCount,
            totalPages: Math.ceil(totalCount / limitNum),
          },
        },
        "Files retrieved successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

// Fetch single file by ID (allowed if owner, public, or shared with user)
export const getFileById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const file = await prisma.file.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, username: true, email: true },
        },
      },
    });

    // Declare isOwner before the guard to avoid use-before-declaration (ReferenceError in strict mode)
    const isOwner = file?.userId === userId;

    if (!file || file.purgeRequestedAt || (file.deletedAt && !isOwner)) {
      throw new ApiError(404, "File not found or has been moved to trash");
    }

    // Check authorization: Owner OR Public OR Shared with User
    const isPublic = file.isPublic;

    let isShared = false;
    if (!isOwner && !isPublic) {
      const shareRecord = await prisma.sharedFile.findUnique({
        where: {
          fileId_userId: { fileId: id, userId },
        },
      });
      isShared = !!shareRecord;
    }

    if (!isOwner && !isPublic && !isShared) {
      throw new ApiError(403, "Access denied: You do not have permission to view this file");
    }

    return res
      .status(200)
      .json(new ApiResponse(200, { file, accessType: isOwner ? "owner" : isPublic ? "public" : "shared" }, "File retrieved successfully"));
  } catch (error) {
    next(error);
  }
};

export const updateFile = async (req, res, next) => {
  try {
    const { name, isPublic, folderId } = req.body;
    const file = await withUserLock(req.user.id, async (tx) => {
      const current = await tx.file.findUnique({ where: { id: req.params.id } });
      if (!current || current.userId !== req.user.id || current.deletedAt || current.purgeRequestedAt) {
        throw new ApiError(404, "Active file not found");
      }
      await requireActiveFolder(tx, folderId, req.user.id);
      return tx.file.update({ where: { id: current.id }, data: {
        ...(name !== undefined && { name }), ...(isPublic !== undefined && { isPublic }),
        ...(folderId !== undefined && { folderId }) } });
    });
    return res.json(new ApiResponse(200, { file }, "File updated"));
  } catch (error) { next(error); }
};

// Favourite state is owner-only and survives rename, folder changes and Trash/restore.
export const setFileFavourite = async (req, res, next) => {
  try {
    const file = await withUserLock(req.user.id, async (tx) => {
      const current = await tx.file.findUnique({ where: { id: req.params.id } });
      if (!current || current.userId !== req.user.id || current.deletedAt || current.purgeRequestedAt) throw new ApiError(404, "Active file not found");
      return tx.file.update({ where: { id: current.id }, data: { isFavourite: req.body.isFavourite } });
    });
    return res.json(new ApiResponse(200, { file }, "Favourite updated"));
  } catch (error) { next(error); }
};

export const deleteFile = async (req, res, next) => {
  try {
    await trashItems(req.user.id, [req.params.id], []);
    return res.json(new ApiResponse(200, null, "File moved to Trash"));
  } catch (error) { next(error); }
};

export const batchTrashItems = async (req, res, next) => {
  try {
    const result = await trashItems(req.user.id, req.body.fileIds, req.body.folderIds);
    return res.json(new ApiResponse(200, result, "Selected items moved to Trash"));
  } catch (error) { next(error); }
};

// Generate public share token for file
export const generateShareLink = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file || file.deletedAt || file.purgeRequestedAt) {
      throw new ApiError(404, "File not found");
    }

    if (file.userId !== userId) {
      throw new ApiError(403, "Forbidden: Only file owner can generate share link");
    }

    // Generate random 64-char hex share token if not present
    const shareToken = file.shareToken || crypto.randomBytes(32).toString("hex");

    const updatedFile = await prisma.file.update({
      where: { id },
      data: { shareToken, isPublic: true },
    });

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    const shareUrl = `${clientUrl}/share/${updatedFile.shareToken}`;

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { shareToken: updatedFile.shareToken, shareUrl },
          "Share link generated successfully"
        )
      );
  } catch (error) {
    next(error);
  }
};

// Revoke public share link for file
export const revokeShareLink = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file || file.deletedAt || file.purgeRequestedAt) {
      throw new ApiError(404, "File not found");
    }

    if (file.userId !== userId) {
      throw new ApiError(403, "Forbidden: Only file owner can revoke share link");
    }

    await prisma.file.update({
      where: { id },
      data: { shareToken: null, isPublic: false },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, null, "Share link revoked successfully"));
  } catch (error) {
    next(error);
  }
};

// Share file with specific user by email or username
export const shareWithUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { targetIdentifier } = req.body;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file || file.deletedAt || file.purgeRequestedAt) {
      throw new ApiError(404, "File not found");
    }

    if (file.userId !== userId) {
      throw new ApiError(403, "Forbidden: Only file owner can share file");
    }

    const targetUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: targetIdentifier }, { username: targetIdentifier }],
      },
    });

    if (!targetUser) {
      throw new ApiError(404, "Target user not found");
    }

    if (targetUser.id === userId) {
      throw new ApiError(400, "Cannot share file with yourself");
    }

    // Upsert SharedFile record to prevent duplicate shares
    const sharedFile = await prisma.sharedFile.upsert({
      where: {
        fileId_userId: { fileId: id, userId: targetUser.id },
      },
      update: {},
      create: {
        fileId: id,
        userId: targetUser.id,
      },
      include: {
        user: {
          select: { id: true, username: true, email: true },
        },
      },
    });

    // Create FILE_SHARED notification for target user
    await prisma.notification.create({
      data: {
        userId: targetUser.id,
        actorId: userId,
        type: "FILE_SHARED",
        title: "New File Shared",
        message: `${req.user.username || "A user"} shared '${file.name}' with you`,
        fileId: id,
      },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, { sharedFile }, `File shared with ${targetUser.username}`));
  } catch (error) {
    next(error);
  }
};

// Unshare file from specific user
export const unshareWithUser = async (req, res, next) => {
  try {
    const { id, targetUserId } = req.params;
    const userId = req.user.id;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file || file.deletedAt || file.purgeRequestedAt) {
      throw new ApiError(404, "File not found");
    }

    if (file.userId !== userId) {
      throw new ApiError(403, "Forbidden: Only file owner can modify shares");
    }

    await prisma.sharedFile.delete({
      where: {
        fileId_userId: { fileId: id, userId: targetUserId },
      },
    });

    // Create ACCESS_REVOKED notification for target user
    await prisma.notification.create({
      data: {
        userId: targetUserId,
        actorId: userId,
        type: "ACCESS_REVOKED",
        title: "Access Revoked",
        message: `${req.user.username || "A user"} revoked your access to '${file.name}'`,
        fileId: id,
      },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, null, "File unshared successfully"));
  } catch (error) {
    next(error);
  }
};

// Get list of users a file is shared with (file owner only)
export const getFileSharedUsers = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file || file.deletedAt || file.purgeRequestedAt) {
      throw new ApiError(404, "File not found");
    }

    if (file.userId !== userId) {
      throw new ApiError(403, "Forbidden: Only file owner can view file shares");
    }

    const shares = await prisma.sharedFile.findMany({
      where: { fileId: id },
      include: {
        user: {
          select: { id: true, username: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const sharedUsers = shares.map((s) => ({
      shareId: s.id,
      userId: s.user.id,
      username: s.user.username,
      email: s.user.email,
      sharedAt: s.createdAt,
    }));

    return res
      .status(200)
      .json(new ApiResponse(200, { sharedUsers }, "Shared users retrieved successfully"));
  } catch (error) {
    next(error);
  }
};

// List files shared with current user
export const getSharedWithMe = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const sharedRecords = await prisma.sharedFile.findMany({
      where: {
        userId,
        file: { deletedAt: null },
      },
      include: {
        file: {
          include: {
            user: {
              select: { id: true, username: true, email: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const files = sharedRecords.map((record) => record.file);

    return res
      .status(200)
      .json(new ApiResponse(200, { files }, "Shared files retrieved successfully"));
  } catch (error) {
    next(error);
  }
};

// List files shared BY current user (either publicly active or shared with specific users)
export const getSharedByMe = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const files = await prisma.file.findMany({
      where: {
        userId,
        deletedAt: null,
        OR: [
          { isPublic: true },
          { sharedWith: { some: {} } },
        ],
      },
      include: {
        sharedWith: {
          include: {
            user: {
              select: { id: true, username: true, email: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, { files }, "Shared-by-me files retrieved successfully"));
  } catch (error) {
    next(error);
  }
};

// PUBLIC access to view file metadata using share token (no authentication required, never exposes raw CDN url)
export const getByShareToken = async (req, res, next) => {
  try {
    const { shareToken } = req.params;

    const file = await prisma.file.findUnique({
      where: { shareToken },
      include: {
        user: {
          select: { username: true },
        },
      },
    });

    if (!file || !file.isPublic || file.deletedAt || file.purgeRequestedAt) {
      throw new ApiError(404, "Share link not found, revoked, or file moved to trash");
    }

    // 1. Mint 1-hour short-lived access JWT scoped to this exact shareToken
    const accessToken = jwt.sign(
      { shareToken: file.shareToken, type: "share_access" },
      getShareSecret(),
      { expiresIn: "1h" }
    );

    // 2. Return sanitized metadata without raw Cloudinary URL or publicId
    const { url, publicId, deliveryType, isFavourite, ...safeFile } = file;
    const contentUrl = `/api/v1/files/share/${file.shareToken}/content?access=${accessToken}`;

    return res.status(200).json(
      new ApiResponse(
        200,
        { file: safeFile, contentUrl },
        "Public file retrieved successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

// GATEKEEPER ENDPOINT — Streams file bytes securely or returns HEAD status probe
export const streamSharedFileContent = async (req, res, next) => {
  try {
    const { shareToken } = req.params;
    const { access } = req.query;

    // 1. Token validation (runs identically for both GET and HEAD)
    if (!access) {
      throw new ApiError(401, "Access token required");
    }

    let decoded;
    try {
      decoded = jwt.verify(access, getShareSecret(), { algorithms: ["HS256"] });
    } catch {
      throw new ApiError(401, "Access token expired or invalid");
    }

    if (decoded.type !== "share_access" || decoded.shareToken !== shareToken) {
      throw new ApiError(403, "Invalid access token: token does not match this file");
    }

    // 2. File state validation in database (runs for both GET and HEAD)
    const file = await prisma.file.findUnique({ where: { shareToken } });
    if (!file || !file.isPublic || file.deletedAt || file.purgeRequestedAt) {
      throw new ApiError(404, "This file is no longer available, revoked, or moved to trash");
    }

    return await streamFile(req, res, file);
  } catch (error) {
    next(error);
  }
};

// Get aggregated storage usage stats (lightweight quota calculation)
export const getStorageStats = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const TOTAL_QUOTA_BYTES = STORAGE_QUOTA;

    const data = await withUserLock(userId, async (tx) => {
      const usage = await storageUsage(tx, userId);
      const { totalBytes, fileCount } = usage;
      const usedPercentage = Math.min(
        100,
        parseFloat(((totalBytes / TOTAL_QUOTA_BYTES) * 100).toFixed(1))
      );

      // Aggregate all retained files, including trash, in the same locked snapshot.
      const categoryRows = await tx.$queryRaw`
        SELECT
          CASE
            WHEN "mimeType" LIKE 'image/%' THEN 'image'
            WHEN "mimeType" LIKE 'video/%' OR "mimeType" LIKE 'audio/%' THEN 'media'
            WHEN lower("mimeType") LIKE '%pdf%'
              OR lower("mimeType") LIKE '%word%'
              OR lower("mimeType") LIKE '%document%'
              OR lower("mimeType") LIKE '%text%'
              OR lower("mimeType") LIKE '%sheet%'
              OR lower("mimeType") LIKE '%presentation%' THEN 'doc'
            ELSE 'archive'
          END AS category,
          COALESCE(SUM(size), 0)::bigint AS bytes,
          COUNT(id)::bigint AS count
        FROM "File"
        WHERE "userId" = ${userId}
        GROUP BY category
      `;

      const categories = {
        image: { bytes: 0, count: 0 },
        media: { bytes: 0, count: 0 },
        doc: { bytes: 0, count: 0 },
        archive: { bytes: 0, count: 0 },
      };

      // Prisma returns BigInt for SQL aggregates — convert to Number for JSON serialisation
      for (const row of categoryRows) {
        const key = row.category;
        if (categories[key] !== undefined) {
          categories[key].bytes = Number(row.bytes);
          categories[key].count = Number(row.count);
        }
      }

      categories.image.bytes += usage.avatarBytes + usage.cleanupBytes;
      categories.archive.bytes += usage.pendingBytes;
      return { ...usage, totalBytes, fileCount, totalQuotaBytes: TOTAL_QUOTA_BYTES, usedPercentage, categories };
    });
    return res.json(new ApiResponse(200, data, "Storage stats retrieved"));
  } catch (error) {
    next(error);
  }
};



