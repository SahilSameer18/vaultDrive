import "dotenv/config";
import prisma from "../src/lib/prisma.js";
import cloudinary from "../src/config/cloudinary.js";

// Dry-run by default. This touches external assets only when explicitly invoked with --apply.
const apply = process.argv.includes("--apply");
try {
  const files = await prisma.file.findMany({ where: { deliveryType: "upload" } });
  console.log(`${files.length} legacy asset(s) require protection. Mode: ${apply ? "apply" : "dry-run"}.`);
  for (const file of files) {
    if (!apply) { console.log(`Would protect file ${file.id}`); continue; }
    let asset;
    try {
      // Recover safely if the provider move succeeded but a previous DB update failed.
      asset = await cloudinary.api.resource(file.publicId, { resource_type: file.resourceType, type: "authenticated" });
    } catch (error) {
      const detail = error?.error || error;
      if (detail.http_code !== 404) throw new Error(detail.message || "Unable to inspect storage asset");
      asset = await cloudinary.uploader.rename(file.publicId, file.publicId, {
        resource_type: file.resourceType,
        type: "upload",
        to_type: "authenticated",
        overwrite: false,
        invalidate: true,
      });
    }
    if (asset.public_id !== file.publicId || asset.type !== "authenticated") {
      throw new Error(`Provider did not confirm protection for file ${file.id}`);
    }
    await prisma.file.update({ where: { id: file.id }, data: { deliveryType: "authenticated", url: asset.secure_url } });
    console.log(`Protected file ${file.id}`);
  }
} catch (error) {
  console.error("Storage protection failed:", error?.error?.message || error.message || "Unknown provider failure");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
