ALTER TABLE "User" ADD COLUMN "avatarPublicId" TEXT, ADD COLUMN "avatarSize" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "User_avatarPublicId_key" ON "User"("avatarPublicId");
ALTER TABLE "PendingUpload" ADD COLUMN "size" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "purpose" TEXT NOT NULL DEFAULT 'file';
-- Reserve the maximum file size for legacy outstanding signatures until reconciled.
UPDATE "PendingUpload" SET "size" = 104857600 WHERE "consumedAt" IS NULL;
CREATE INDEX "PendingUpload_userId_consumedAt_idx" ON "PendingUpload"("userId", "consumedAt");
ALTER TABLE "File" ADD COLUMN "deletionBatchId" TEXT, ADD COLUMN "purgeRequestedAt" TIMESTAMP(3);
ALTER TABLE "Folder" ADD COLUMN "deletionBatchId" TEXT, ADD COLUMN "purgeRequestedAt" TIMESTAMP(3);
-- Existing recursive deletions used one identical timestamp for the whole operation.
UPDATE "File" SET "deletionBatchId" = 'legacy:' || "deletedAt"::text WHERE "deletedAt" IS NOT NULL;
UPDATE "Folder" SET "deletionBatchId" = 'legacy:' || "deletedAt"::text WHERE "deletedAt" IS NOT NULL;
CREATE TABLE "AssetDeletion" (
  "id" TEXT NOT NULL, "publicId" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "size" INTEGER NOT NULL, "resourceType" TEXT NOT NULL, "deliveryType" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssetDeletion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AssetDeletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AssetDeletion_publicId_key" ON "AssetDeletion"("publicId");
CREATE INDEX "AssetDeletion_userId_idx" ON "AssetDeletion"("userId");
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");
CREATE INDEX "RefreshToken_expiresAt_idx" ON "RefreshToken"("expiresAt");
