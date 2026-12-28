-- The fields of the owner's Access forms FrmInstitutes and FrmPrograms (packages/shared/src/institute-fields.ts).
ALTER TYPE "StudyMode" ADD VALUE 'HOLIDAY';
ALTER TYPE "StudyMode" ADD VALUE 'PART_TIME';
ALTER TYPE "StudyMode" ADD VALUE 'SELF_STUDY';
ALTER TYPE "StudyMode" ADD VALUE 'ON_SITE';

ALTER TABLE "Institution" ADD COLUMN "instituteType" TEXT,
ADD COLUMN "category" TEXT,
ADD COLUMN "ownership" "SchoolOwnership",
ADD COLUMN "country" "Country" NOT NULL DEFAULT 'UGANDA',
ADD COLUMN "academicUnits" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "awards" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "registrarPhone" TEXT,
ADD COLUMN "vcPhone" TEXT,
ADD COLUMN "deanPhone" TEXT;

ALTER TABLE "Programme" ADD COLUMN "category" TEXT,
ADD COLUMN "award" TEXT,
ADD COLUMN "duration" TEXT,
ADD COLUMN "keySubjects" TEXT,
ADD COLUMN "remarks" TEXT;
