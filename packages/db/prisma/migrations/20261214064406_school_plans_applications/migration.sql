-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('NEW', 'IN_REVIEW', 'ACCEPTED', 'REJECTED');

-- AlterTable
ALTER TABLE "School" ADD COLUMN "videoUrl" TEXT;

-- CreateTable
CREATE TABLE "SchoolApplication" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "parentName" TEXT NOT NULL,
    "parentPhone" TEXT NOT NULL,
    "childName" TEXT NOT NULL,
    "childDob" DATE,
    "childGender" TEXT,
    "classLabel" TEXT NOT NULL,
    "boarding" "BoardingType",
    "previousSchool" TEXT,
    "note" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'NEW',
    "schoolNote" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SchoolApplication_schoolId_status_createdAt_idx" ON "SchoolApplication"("schoolId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "SchoolApplication_parentId_createdAt_idx" ON "SchoolApplication"("parentId", "createdAt");

-- AddForeignKey
ALTER TABLE "SchoolApplication" ADD CONSTRAINT "SchoolApplication_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolApplication" ADD CONSTRAINT "SchoolApplication_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Owner subscription model (2026-12-14): Basic (free) / Standard 50,000 / Premium 100,000 per term.
-- Codes stay FREE / STANDARD / FEATURED so current subscriptions carry over (Featured schools become Premium).
UPDATE "Plan" SET "name" = 'Basic', "features" = '["Contact info","Fees structure","School facilities","Up to 2 photos"]'::jsonb WHERE "code" = 'FREE';
UPDATE "Plan" SET "name" = 'Standard', "priceUGX" = 50000, "periodDays" = 120, "features" = '["Contact info","Fees structure","School facilities","Subjects / combinations","UNEB results","Live chat (WhatsApp)","Online application","Up to 5 photos"]'::jsonb WHERE "code" = 'STANDARD';
UPDATE "Plan" SET "name" = 'Premium', "priceUGX" = 100000, "periodDays" = 120, "features" = '["Contact info","Fees structure","School facilities","Subjects / combinations","UNEB results","Live chat (WhatsApp)","Online application","Up to 20 photos","Video","Flier upload","Google Map location","Featured placement in matching searches"]'::jsonb WHERE "code" = 'FEATURED';
