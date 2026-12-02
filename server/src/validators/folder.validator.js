import { z } from "zod";
import { id, name } from "./common.validator.js";

// Validation schema for creating a new folder
export const createFolderSchema = z.object({
  body: z.object({
    name: name.refine((value) => value.length <= 100, "Folder name too long"),
    parentId: id.nullable().optional(),
  }),
});

// Validation schema for updating or moving a folder
export const updateFolderSchema = z.object({
  body: z.object({
    name: name.refine((value) => value.length <= 100, "Folder name too long").optional(),
    parentId: id.nullable().optional(),
  }),
});
