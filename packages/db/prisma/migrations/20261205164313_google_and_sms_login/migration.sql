-- AlterEnum
ALTER TYPE "OtpPurpose" ADD VALUE 'LOGIN';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "googleId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
