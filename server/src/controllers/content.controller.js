import jwt from "jsonwebtoken";
import prisma from "../lib/prisma.js";
import ApiError from "../utils/ApiError.js";
import { contentSecret } from "../utils/fileDelivery.js";
import { streamFile } from "../utils/streamFile.js";
import { requireSession } from "../utils/sessions.js";

// Media elements use a scoped bearer ticket; permissions are rechecked for every request.
export async function streamOwnedOrSharedFile(req, res, next) {
  try {
    let ticket;
    try {
      ticket = jwt.verify(req.query.access, contentSecret(), { algorithms: ["HS256"] });
    } catch {
      throw new ApiError(401, "File access ticket is missing, invalid, or expired");
    }
    if (ticket.type !== "file_access" || ticket.fileId !== req.params.id || typeof ticket.viewerId !== "string") {
      throw new ApiError(403, "File access ticket does not match this file");
    }
    await requireSession(prisma, ticket.sessionId, ticket.viewerId);
    const [viewer, file] = await Promise.all([
      prisma.user.findUnique({ where: { id: ticket.viewerId }, select: { id: true } }),
      prisma.file.findUnique({
        where: { id: req.params.id },
        include: { sharedWith: { where: { userId: ticket.viewerId }, select: { id: true } } },
      }),
    ]);
    if (!viewer || !file || file.purgeRequestedAt) throw new ApiError(404, "File not found");
    const owner = file.userId === viewer.id;
    if (!owner && (file.deletedAt || (!file.isPublic && !file.sharedWith.length))) {
      throw new ApiError(404, "File is no longer available to you");
    }
    return await streamFile(req, res, file);
  } catch (error) {
    next(error);
  }
}
