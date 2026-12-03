import { z } from "zod";
import { id, name, queryBoolean, positiveQuery } from "./common.validator.js";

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

const fileType = z.enum(["image", "video", "audio", "pdf", "document", "archive", "other"]);
const typeQuery = z.string().transform((value) => value.split(",")).pipe(z.array(fileType).min(1).max(7).refine((values) => new Set(values).size === values.length, "Duplicate file types"));
const sizeQuery = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(2147483647));
export const listFilesSchema = z.object({ query: z.object({
  folderId: id.optional(), search: z.string().trim().max(200).optional(),
  favourite: queryBoolean.optional(),
  type: typeQuery.optional(),
  dateFrom: z.iso.datetime({ offset: true }).optional(), dateTo: z.iso.datetime({ offset: true }).optional(),
  minSize: sizeQuery.optional(), maxSize: sizeQuery.optional(),
  sharing: z.enum(["private", "public", "shared"]).optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "name", "size", "mimeType"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  page: positiveQuery(100000, 1), limit: positiveQuery(100, 20),
}).strict().refine((query) => query.minSize === undefined || query.maxSize === undefined || query.minSize <= query.maxSize,
  { message: "Minimum size must not exceed maximum size", path: ["maxSize"] })
.refine((query) => !query.dateFrom || !query.dateTo || new Date(query.dateFrom) < new Date(query.dateTo),
  { message: "Start date must precede end date", path: ["dateTo"] }) });

export const batchTrashSchema = z.object({ body: z.object({
  fileIds: z.array(id).max(100).default([]), folderIds: z.array(id).max(100).default([]),
}).refine((body) => body.fileIds.length + body.folderIds.length > 0 && body.fileIds.length + body.folderIds.length <= 100,
  "Select between 1 and 100 items") });

