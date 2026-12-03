import { z } from "zod";
export const id = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/, "Invalid identifier");
export const name = z.string().trim().min(1).max(255).regex(/^[^\x00-\x1f\x7f/\\]+$/, "Invalid name");
export const itemParamsSchema = z.object({ params: z.object({ id }) });
export const favouriteSchema = z.object({ body: z.object({ isFavourite: z.boolean() }).strict() });
export const queryBoolean = z.enum(["true", "false"]).transform((value) => value === "true");
export const positiveQuery = (max, fallback) => z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(max)).default(fallback);
export const folderListSchema = z.object({ query: z.object({
  parentId: id.optional(), favourite: queryBoolean.optional(), search: z.string().trim().max(200).optional(),
  page: positiveQuery(100000, 1), limit: positiveQuery(100, 20),
}).strict() });
export const restoreSchema = z.object({ params: z.object({ id }), body: z.object({ type: z.enum(["file", "folder"]) }) });
export const purgeSchema = z.object({ params: z.object({ id }), query: z.object({ type: z.enum(["file", "folder"]) }).strict() });
export const shareParamsSchema = z.object({ params: z.object({ shareToken: z.string().regex(/^[a-f0-9]{64}$/) }) });
export const unshareParamsSchema = z.object({ params: z.object({ id, targetUserId: id }) });
