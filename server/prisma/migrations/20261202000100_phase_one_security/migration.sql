-- IF NOT EXISTS also supports installations that previously used prisma db push.
ALTER TABLE "File" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "Folder" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "File" ADD COLUMN IF NOT EXISTS "deliveryType" TEXT NOT NULL DEFAULT 'upload';
CREATE INDEX IF NOT EXISTS "File_userId_deletedAt_idx" ON "File"("userId", "deletedAt");
CREATE INDEX IF NOT EXISTS "Folder_userId_deletedAt_idx" ON "Folder"("userId", "deletedAt");

-- Fail safely instead of silently deleting existing duplicate file records.
DO $$ BEGIN
  IF EXISTS (SELECT "publicId" FROM "File" GROUP BY "publicId" HAVING COUNT(*) > 1) THEN
    RAISE EXCEPTION 'Duplicate File.publicId values exist. Reconcile references before applying this migration.';
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "File_publicId_key" ON "File"("publicId");

CREATE TABLE "PendingUpload" (
  "id" TEXT NOT NULL,
  "publicId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  CONSTRAINT "PendingUpload_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PendingUpload_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PendingUpload_publicId_key" ON "PendingUpload"("publicId");
CREATE INDEX "PendingUpload_expiresAt_idx" ON "PendingUpload"("expiresAt");
