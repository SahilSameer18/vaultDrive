import { z } from "zod";
import { id, name } from "./common.validator.js";

// Validation schema for requesting Cloudinary direct upload signature
export const signUploadSchema = z.object({
  body: z.object({
    filename: name,
    mimeType: z.string().min(1).max(150),
    size: z.number().int().positive().max(100 * 1024 ** 2),
    folderId: id.nullable().optional(),
    purpose: z.enum(["file", "avatar"]).default("file"),
  }),
});

// Validation schema for confirming completed Cloudinary upload
export const confirmUploadSchema = z.object({
  body: z.object({
    name,
    size: z.number().int().positive().max(100 * 1024 ** 2),
    mimeType: z.string().min(1).max(150),
    resourceType: z.enum(["image", "video", "raw"]).default("image"),
    url: z.string().url().max(2048),
    publicId: z.string().min(1).max(512),
    folderId: id.nullable().optional(),
  }),
});

// Validation schema for updating file metadata (name, public status, folder)
export const updateFileSchema = z.object({
  body: z.object({
    name: name.optional(),
    isPublic: z.boolean().optional(),
    folderId: id.nullable().optional(),
  }),
});

// Validation schema for sharing file with another user by email or username
export const shareUserSchema = z.object({
  body: z.object({
    targetIdentifier: z.string().trim().min(1).max(254),
  }),
});

const positiveQuery = (max, fallback) => z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(max)).default(fallback);
export const listFilesSchema = z.object({ query: z.object({
  folderId: id.optional(), search: z.string().trim().max(200).optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "name", "size", "mimeType"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  page: positiveQuery(100000, 1), limit: positiveQuery(100, 20),
}).strict() });

export const batchTrashSchema = z.object({ body: z.object({
  fileIds: z.array(id).max(100).default([]), folderIds: z.array(id).max(100).default([]),
}).refine((body) => body.fileIds.length + body.folderIds.length > 0 && body.fileIds.length + body.folderIds.length <= 100,
  "Select between 1 and 100 items") });

