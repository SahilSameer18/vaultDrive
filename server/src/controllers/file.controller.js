import crypto from "crypto";
import jwt from "jsonwebtoken";
import prisma from "../lib/prisma.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import {
  generateUploadSignature,
  getCloudinaryResource,
} from "../utils/cloudinary.upload.js";
import { getAllDescendantFolderIds } from "./folder.controller.js";
import { streamFile } from "../utils/streamFile.js";

const getShareSecret = () => {
  const secret = process.env.SHARE_ACCESS_TOKEN_SECRET;
  if (!secret) {
    throw new ApiError(500, "Server misconfiguration: SHARE_ACCESS_TOKEN_SECRET must be set");
  }
  return secret;
};

const TOTAL_STORAGE_QUOTA_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB (1,073,741,824 bytes)

// Generate Cloudinary presigned upload parameters & HMAC signature for direct client uploads
export const getSignUpload = async (req, res, next) => {
  try {
    const { filename, mimeType, size, folderId, purpose } = req.body;
    const userId = req.user.id;
    const uploadSize = size || 0;

    // 1. Avatar-specific limitations (Max 5MB, Image types only)
    if (purpose === "avatar") {
      const allowedAvatarMimes = ["image/jpeg", "image/png", "image/webp"];
      if (!mimeType || !allowedAvatarMimes.includes(mimeType.toLowerCase())) {
        throw new ApiError(400, "Avatar must be a valid image file (JPEG, PNG, WebP)");
      }
      if (uploadSize > 5 * 1024 * 1024) {
        throw new ApiError(400, "Avatar image size cannot exceed 5 MB");
      }
    } else {
      // General file upload size limit (Max 100 MB per file)
      if (uploadSize > 100 * 1024 * 1024) {
        throw new ApiError(400, "Maximum file upload limit is 100 MB per file");
      }
    }

    // Enforce 1 GB storage quota check before issuing upload signature
    const storageSum = await prisma.file.aggregate({
      where: { userId, deletedAt: null },
      _sum: { size: true },
    });
    const currentUsedBytes = storageSum._sum.size || 0;

    if (currentUsedBytes + uploadSize > TOTAL_STORAGE_QUOTA_BYTES) {
      const usedMB = (currentUsedBytes / (1024 * 1024)).toFixed(1);
      throw new ApiError(
        400,
        `Storage quota exceeded! Your 1 GB vault storage limit is full (${usedMB} MB / 1024 MB used).`
      );
    }

    // Validate target folder ownership if folderId is provided
    if (folderId) {
      const folder = await prisma.folder.findUnique({
        where: { id: folderId },
      });
      if (!folder || folder.userId !== userId) {
        throw new ApiError(404, "Target folder not found");
      }
    }

    const tempFileId = crypto.randomUUID();

    const signParams = generateUploadSignature(
      userId,
      tempFileId,
      filename,
      mimeType,
      purpose
    );

    if (purpose !== "avatar") {
      await prisma.pendingUpload.create({
        data: {
          id: tempFileId,
          publicId: `${signParams.folder}/${signParams.publicId}`,
          userId,
          // Signatures remain usable for an hour; cleanup waits another hour.
          expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
        },
      });
    }

    return res.status(200).json(
      new ApiResponse(
        200,
        signParams,
        "Direct upload signature generated successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

// Confirm completed Cloudinary upload and record file metadata in database
export const confirmUpload = async (req, res, next) => {
  try {
    const { name, mimeType, resourceType, publicId, folderId } = req.body;
    const userId = req.user.id;

    // 1. Strict Trust Boundary: Ensure publicId strictly belongs to the user's vault namespace
    const expectedPrefix = `vaultDrive/${userId}/`;
    if (!publicId || !publicId.startsWith(expectedPrefix)) {
      throw new ApiError(403, "Invalid public ID: asset namespace does not belong to your vault directory");
    }

    const existingFile = await prisma.file.findUnique({ where: { publicId } });
    if (existingFile) {
      if (existingFile.userId !== userId) throw new ApiError(403, "Asset does not belong to your vault");
      return res.status(200).json(new ApiResponse(200, { file: existingFile }, "Upload already confirmed"));
    }
    const pending = await prisma.pendingUpload.findUnique({ where: { publicId } });
    if (!pending || pending.userId !== userId || pending.consumedAt || pending.expiresAt <= new Date()) {
      throw new ApiError(409, "Upload signature is missing, consumed, or expired");
    }

    // 2. Strict Trust Boundary: Verify asset directly against Cloudinary storage provider
    const verifiedAsset = await getCloudinaryResource(publicId, resourceType || "image");
    
    if (!verifiedAsset || !Number.isSafeInteger(verifiedAsset.bytes) || verifiedAsset.bytes <= 0 ||
        verifiedAsset.public_id !== publicId || verifiedAsset.type !== "authenticated" ||
        !["image", "video", "raw"].includes(verifiedAsset.resource_type) || !verifiedAsset.secure_url) {
      throw new ApiError(503, "Unable to verify uploaded asset. Please retry.");
    }
    const finalSize = verifiedAsset.bytes;
    const finalUrl = verifiedAsset.secure_url;
    const finalResourceType = verifiedAsset.resource_type;

    // 3. Strict Origin Check: Ensure asset URL originates from Cloudinary
    if (!finalUrl || !finalUrl.startsWith("https://res.cloudinary.com/")) {
      throw new ApiError(400, "Invalid asset URL: asset must originate from Cloudinary storage");
    }

    // 4. Enforce 1 GB storage quota check using VERIFIED file size
    const storageSum = await prisma.file.aggregate({
      where: { userId, deletedAt: null },
      _sum: { size: true },
    });
    const currentUsedBytes = storageSum._sum.size || 0;

    if (currentUsedBytes + (finalSize || 0) > TOTAL_STORAGE_QUOTA_BYTES) {
      // Retain the pending record for safe reconciliation; never delete an asset on a retry.
      const usedMB = (currentUsedBytes / (1024 * 1024)).toFixed(1);
      throw new ApiError(
        400,
        `Storage quota exceeded! Your 1 GB vault storage limit is full (${usedMB} MB / 1024 MB used).`
      );
    }

    // Validate target folder ownership if folderId is provided
    if (folderId) {
      const folder = await prisma.folder.findUnique({
        where: { id: folderId },
      });
      if (!folder || folder.userId !== userId) {
        throw new ApiError(404, "Target folder not found");
      }
    }

    const file = await prisma.$transaction(async (tx) => {
      const consumed = await tx.pendingUpload.updateMany({
        where: { id: pending.id, userId, consumedAt: null, expiresAt: { gt: new Date() } },
        data: { consumedAt: new Date() },
      });
      if (consumed.count !== 1) {
        const completed = await tx.file.findUnique({ where: { publicId } });
        if (completed?.userId === userId) return completed;
        throw new ApiError(409, "Upload is no longer available for confirmation");
      }
      return tx.file.create({ data: {
        name,
        size: finalSize,
        mimeType,
        resourceType: finalResourceType,
        deliveryType: "authenticated",
        url: finalUrl,
        publicId,
        userId,
        folderId: folderId || null,
      } });
    });

    // Check if total user storage has crossed 800 MB (80% of 1 GB quota)
    const WARNING_THRESHOLD_BYTES = 800 * 1024 * 1024; // 800 MB
    const newTotalBytes = currentUsedBytes + (finalSize || 0);

    if (newTotalBytes >= WARNING_THRESHOLD_BYTES) {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recentWarning = await prisma.notification.findFirst({
        where: {
          userId,
          type: "STORAGE_WARNING",
          createdAt: { gte: twentyFourHoursAgo },
        },
      });

      if (!recentWarning) {
        const usedMB = (newTotalBytes / (1024 * 1024)).toFixed(1);
        const usedPct = Math.min(100, Math.round((newTotalBytes / TOTAL_STORAGE_QUOTA_BYTES) * 100));
        await prisma.notification.create({
          data: {
            userId,
            actorId: null,
            type: "STORAGE_WARNING",
            title: "Vault Storage Alert",
            message: `You have used ${usedMB} MB (${usedPct}%) of your 1 GB storage quota.`,
            fileId: file.id,
          },
        });
      }
    }

    return res
      .status(201)
      .json(new ApiResponse(201, { file }, "File upload confirmed successfully"));
  } catch (error) {
    next(error);
  }
};


// List user's owned files with pagination, sorting, and folder filtering
export const getFiles = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      folderId,
      search,
      sortBy = "createdAt",
      sortOrder = "desc",
      page = 1,
      limit = 20,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 20);
    const skip = (pageNum - 1) * limitNum;

    // Build Prisma query filter for active (non-trashed) files
    const where = {
      userId,
      deletedAt: null,
      ...(folderId === "root" || folderId === "null"
        ? { folderId: null }
        : folderId
        ? { folderId }
        : {}),
      ...(search
        ? {
            name: {
              contains: search,
              mode: "insensitive",
            },
          }
        : {}),
    };

    const [files, totalCount] = await Promise.all([
      prisma.file.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limitNum,
      }),
      prisma.file.count({ where }),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          files,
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

    if (!file || (file.deletedAt && !isOwner)) {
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

// Update file properties (rename, move folder, or toggle public status)
export const updateFile = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { name, isPublic, folderId } = req.body;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file) {
      throw new ApiError(404, "File not found");
    }

    if (file.userId !== userId) {
      throw new ApiError(403, "Forbidden: Only file owner can modify file properties");
    }

    // Validate target folder if provided
    if (folderId !== undefined && folderId !== null) {
      const folder = await prisma.folder.findUnique({ where: { id: folderId } });
      if (!folder || folder.userId !== userId) {
        throw new ApiError(404, "Target folder not found");
      }
    }

    const updatedFile = await prisma.file.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(isPublic !== undefined && { isPublic }),
        ...(folderId !== undefined && { folderId }),
      },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, { file: updatedFile }, "File updated successfully"));
  } catch (error) {
    next(error);
  }
};

// Move file to Trash (soft delete)
export const deleteFile = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file) {
      throw new ApiError(404, "File not found");
    }

    if (file.userId !== userId) {
      throw new ApiError(403, "Forbidden: Only file owner can delete file");
    }

    // Soft delete file by setting deletedAt timestamp
    await prisma.file.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, null, "File moved to Trash successfully"));
  } catch (error) {
    next(error);
  }
};

// Batch move multiple files and/or folders to Trash
export const batchTrashItems = async (req, res, next) => {
  try {
    const { fileIds = [], folderIds = [] } = req.body;
    const userId = req.user.id;

    if (!Array.isArray(fileIds) || !Array.isArray(folderIds)) {
      throw new ApiError(400, "fileIds and folderIds must be arrays");
    }

    if (fileIds.length === 0 && folderIds.length === 0) {
      throw new ApiError(400, "No items selected to move to Trash");
    }

    const now = new Date();
    const transactionSteps = [];

    // 1. Soft-delete directly selected files
    if (fileIds.length > 0) {
      transactionSteps.push(
        prisma.file.updateMany({
          where: {
            id: { in: fileIds },
            userId,
            deletedAt: null,
          },
          data: { deletedAt: now },
        })
      );
    }

    // 2. Soft-delete directly selected folders + all descendant subfolders & files
    if (folderIds.length > 0) {
      const allTargetFolderIds = new Set();
      for (const fId of folderIds) {
        const descendantIds = await getAllDescendantFolderIds(fId, userId);
        descendantIds.forEach((id) => allTargetFolderIds.add(id));
      }
      const folderIdsArray = Array.from(allTargetFolderIds);

      transactionSteps.push(
        prisma.file.updateMany({
          where: {
            folderId: { in: folderIdsArray },
            userId,
            deletedAt: null,
          },
          data: { deletedAt: now },
        })
      );

      transactionSteps.push(
        prisma.folder.updateMany({
          where: {
            id: { in: folderIdsArray },
            userId,
            deletedAt: null,
          },
          data: { deletedAt: now },
        })
      );
    }

    await prisma.$transaction(transactionSteps);

    return res.status(200).json(
      new ApiResponse(
        200,
        { trashedFiles: fileIds.length, trashedFolders: folderIds.length },
        "Selected items moved to Trash successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

// Generate public share token for file
export const generateShareLink = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file) {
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
    if (!file) {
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
    if (!file) {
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
    if (!file) {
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
    if (!file) {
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

    if (!file || !file.isPublic || file.deletedAt) {
      throw new ApiError(404, "Share link not found, revoked, or file moved to trash");
    }

    // 1. Mint 1-hour short-lived access JWT scoped to this exact shareToken
    const accessToken = jwt.sign(
      { shareToken: file.shareToken, type: "share_access" },
      getShareSecret(),
      { expiresIn: "1h" }
    );

    // 2. Return sanitized metadata without raw Cloudinary URL or publicId
    const { url, publicId, deliveryType, ...safeFile } = file;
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
    if (!file || !file.isPublic || file.deletedAt) {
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
    const TOTAL_QUOTA_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB

    // 1. Fetch aggregate storage sum & count for active files
    const aggregate = await prisma.file.aggregate({
      where: {
        userId,
        deletedAt: null,
      },
      _sum: {
        size: true,
      },
      _count: {
        id: true,
      },
    });

    const totalBytes = aggregate._sum.size || 0;
    const fileCount = aggregate._count.id || 0;
    const usedPercentage = Math.min(
      100,
      parseFloat(((totalBytes / TOTAL_QUOTA_BYTES) * 100).toFixed(1))
    );

    // 2. Aggregate category breakdown via a single SQL GROUP BY (no JS iteration over all files)
    const categoryRows = await prisma.$queryRaw`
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
      WHERE "userId" = ${userId} AND "deletedAt" IS NULL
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

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          totalBytes,
          fileCount,
          totalQuotaBytes: TOTAL_QUOTA_BYTES,
          usedPercentage,
          categories,
        },
        "Storage stats retrieved successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};



