-- CreateEnum
CREATE TYPE "SchoolType" AS ENUM ('DAYCARE_NURSERY', 'DAYCARE_NURSERY_PRIMARY', 'INTERNATIONAL_SCHOOL', 'JUNIOR_SCHOOL', 'NURSERY_PRIMARY', 'NURSERY_SCHOOL', 'NURSERY_PRIMARY_SECONDARY', 'PRIMARY_SCHOOL', 'SECONDARY_SCHOOL', 'SECONDARY_A_LEVEL', 'SECONDARY_O_A_LEVEL', 'SECONDARY_O_LEVEL', 'SPECIAL_NEEDS_SCHOOL', 'VOCATIONAL_SCHOOL');

-- CreateEnum
CREATE TYPE "Country" AS ENUM ('UGANDA', 'KENYA', 'RWANDA', 'TANZANIA');

-- CreateEnum
CREATE TYPE "CombType" AS ENUM ('ARTS_SCIENCES', 'ARTS_ONLY', 'NOT_APPLICABLE', 'SCIENCES_ONLY');

-- CreateEnum
CREATE TYPE "VocationalStatus" AS ENUM ('NON_VOCATIONAL', 'NOT_APPLICABLE', 'VOCATIONAL');

-- AlterEnum
ALTER TYPE "Curriculum" ADD VALUE 'OXFORD';

-- AlterEnum
ALTER TYPE "Religion" ADD VALUE 'CHRISTIAN';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SchoolOwnership" ADD VALUE 'CHURCH_OWNED';
ALTER TYPE "SchoolOwnership" ADD VALUE 'CULTURAL_INSTITUTION';
ALTER TYPE "SchoolOwnership" ADD VALUE 'PUBLIC';

-- School numbers start after the owner's Access file (its last SchoolID is 15370).
CREATE SEQUENCE "School_schoolNo_seq" AS INTEGER START 20001;

-- AlterTable
ALTER TABLE "School" ADD COLUMN     "bursarPhone" TEXT,
ADD COLUMN     "bursariesNote" TEXT,
ADD COLUMN     "combType" "CombType",
ADD COLUMN     "country" "Country" NOT NULL DEFAULT 'UGANDA',
ADD COLUMN     "directorPhone" TEXT,
ADD COLUMN     "schoolNo" INTEGER NOT NULL DEFAULT nextval('"School_schoolNo_seq"'),
ADD COLUMN     "type" "SchoolType",
ADD COLUMN     "unebCentre" TEXT,
ADD COLUMN     "unebRanking" TEXT,
ADD COLUMN     "vocationalStatus" "VocationalStatus";

ALTER SEQUENCE "School_schoolNo_seq" OWNED BY "School"."schoolNo";

-- CreateIndex
CREATE UNIQUE INDEX "School_schoolNo_key" ON "School"("schoolNo");

-- CreateIndex
CREATE INDEX "School_type_idx" ON "School"("type");

-- The type of the schools already saved, from their levels (as typeOfLevels in packages/shared/src/school-fields.ts).
-- Mixes no type stands for (e.g. primary with O-Level) stay empty: the school chooses.
UPDATE "School" SET "type" = CASE
  WHEN levels @> '{KINDERGARTEN,PRIMARY,O_LEVEL}' THEN 'NURSERY_PRIMARY_SECONDARY'::"SchoolType"
  WHEN levels @> '{KINDERGARTEN,PRIMARY}' AND NOT levels && '{A_LEVEL}' THEN 'NURSERY_PRIMARY'::"SchoolType"
  WHEN levels <@ '{KINDERGARTEN}' AND levels <> '{}' THEN 'NURSERY_SCHOOL'::"SchoolType"
  WHEN levels <@ '{PRIMARY}' AND levels <> '{}' THEN 'PRIMARY_SCHOOL'::"SchoolType"
  WHEN levels <@ '{O_LEVEL,A_LEVEL}' AND levels @> '{O_LEVEL,A_LEVEL}' THEN 'SECONDARY_O_A_LEVEL'::"SchoolType"
  WHEN levels <@ '{O_LEVEL}' AND levels <> '{}' THEN 'SECONDARY_O_LEVEL'::"SchoolType"
  WHEN levels <@ '{A_LEVEL}' AND levels <> '{}' THEN 'SECONDARY_A_LEVEL'::"SchoolType"
END;
