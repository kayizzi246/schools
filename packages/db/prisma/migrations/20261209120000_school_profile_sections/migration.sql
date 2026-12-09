-- CreateEnum
CREATE TYPE "SchoolOwnership" AS ENUM ('PRIVATE', 'GOVERNMENT', 'GOVERNMENT_AIDED', 'COMMUNITY');

-- CreateEnum
CREATE TYPE "ExamKind" AS ENUM ('PLE', 'UCE', 'UACE');

-- CreateEnum
CREATE TYPE "ActivityKind" AS ENUM ('ACTIVITY', 'GAME');

-- AlterTable
ALTER TABLE "School" ADD COLUMN     "combinationsALevel" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "ownership" "SchoolOwnership",
ADD COLUMN     "profileDocKey" TEXT,
ADD COLUMN     "profileDocName" TEXT,
ADD COLUMN     "subjectsOLevel" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "vocationalSubjects" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Photo" ADD COLUMN     "facilityId" TEXT;

-- CreateTable
CREATE TABLE "SchoolPersonnel" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "caption" TEXT,
    "photoKey" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SchoolPersonnel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolActivity" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "kind" "ActivityKind" NOT NULL,
    "name" TEXT NOT NULL,
    "feeUGX" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SchoolActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolResult" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "exam" "ExamKind" NOT NULL,
    "year" INTEGER NOT NULL,
    "candidates" INTEGER,
    "firstGrades" INTEGER NOT NULL,

    CONSTRAINT "SchoolResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SchoolPersonnel_schoolId_sortOrder_idx" ON "SchoolPersonnel"("schoolId", "sortOrder");

-- CreateIndex
CREATE INDEX "SchoolActivity_schoolId_sortOrder_idx" ON "SchoolActivity"("schoolId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolResult_schoolId_exam_year_key" ON "SchoolResult"("schoolId", "exam", "year");

-- AddForeignKey
ALTER TABLE "SchoolPersonnel" ADD CONSTRAINT "SchoolPersonnel_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolActivity" ADD CONSTRAINT "SchoolActivity_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolResult" ADD CONSTRAINT "SchoolResult_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Facilities from the school page template (fixed ids; skipped where the slug already exists)
INSERT INTO "Facility" ("id", "slug", "name") VALUES
  ('fac_classrooms', 'classrooms', 'Classrooms'),
  ('fac_dormitories', 'dormitories', 'Dormitories'),
  ('fac_kitchen', 'kitchen', 'Kitchen & dining'),
  ('fac_school_farm', 'school-farm', 'School farm')
ON CONFLICT ("slug") DO NOTHING;
