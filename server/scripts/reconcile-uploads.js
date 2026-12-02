import "dotenv/config";
import prisma from "../src/lib/prisma.js";
import { deleteFromCloudinary } from "../src/utils/cloudinary.upload.js";
import { drainAvatarDeletions } from "../src/utils/trash.js";

const apply = process.argv.includes("--apply");
try {
  const uploads = await prisma.pendingUpload.findMany({
    where: { consumedAt: null, expiresAt: { lt: new Date() } }, take: 100, orderBy: { expiresAt: "asc" },
  });
  for (const upload of uploads) {
    if (!apply) { console.log(`Would reconcile upload ${upload.id}`); continue; }
    // Lock the pending row against a concurrent confirmation before deleting anything.
    const removed = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PendingUpload" WHERE id = ${upload.id} FOR UPDATE`;
      const current = await tx.pendingUpload.findUnique({ where: { id: upload.id } });
      if (!current || current.consumedAt || current.expiresAt >= new Date()) return false;
      const file = await tx.file.findUnique({ where: { publicId: current.publicId } });
      if (file) return false;
      for (const type of ["image", "video", "raw"]) {
        await deleteFromCloudinary(current.publicId, type, current.purpose === "avatar" ? "upload" : "authenticated");
      }
      await tx.pendingUpload.delete({ where: { id: current.id } });
      return true;
    }, { timeout: 30_000 });
    console.log(`${removed ? "Reconciled" : "Skipped referenced or changed"} upload ${upload.id}`);
  }
  if (apply) await drainAvatarDeletions();
} catch (error) {
  console.error("Upload reconciliation failed:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
