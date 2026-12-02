import prisma from "../lib/prisma.js";
import ApiError from "./ApiError.js";

// A real row lock serializes account mutations across server instances, not just promises.
export function withUserLock(userId, work) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    if (!rows.length) throw new ApiError(401, "Account is no longer available");
    return work(tx);
  }, { maxWait: 10_000, timeout: 30_000 });
}
