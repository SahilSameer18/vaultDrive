ALTER TABLE "File" ADD COLUMN "isFavourite" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Folder" ADD COLUMN "isFavourite" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "File_userId_deletedAt_isFavourite_idx" ON "File"("userId", "deletedAt", "isFavourite");
CREATE INDEX "Folder_userId_deletedAt_isFavourite_idx" ON "Folder"("userId", "deletedAt", "isFavourite");
