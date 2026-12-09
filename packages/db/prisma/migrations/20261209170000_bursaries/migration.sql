-- CreateEnum
CREATE TYPE "BursaryStatus" AS ENUM ('PENDING', 'PUBLISHED', 'REJECTED');

-- CreateEnum
CREATE TYPE "BursaryLevel" AS ENUM ('NURSERY', 'PRIMARY', 'SECONDARY', 'TERTIARY');

-- CreateEnum
CREATE TYPE "BursaryCover" AS ENUM ('FULL', 'PARTIAL');

-- CreateTable
CREATE TABLE "Bursary" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "schoolId" TEXT,
    "institutionId" TEXT,
    "levels" "BursaryLevel"[],
    "cover" "BursaryCover" NOT NULL,
    "percentOff" INTEGER,
    "amountUGX" INTEGER,
    "places" INTEGER,
    "deadline" TIMESTAMP(3),
    "eligibility" TEXT NOT NULL,
    "howToApply" TEXT NOT NULL,
    "status" "BursaryStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bursary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Bursary_slug_key" ON "Bursary"("slug");

-- CreateIndex
CREATE INDEX "Bursary_status_deadline_idx" ON "Bursary"("status", "deadline");

-- CreateIndex
CREATE INDEX "Bursary_schoolId_idx" ON "Bursary"("schoolId");

-- CreateIndex
CREATE INDEX "Bursary_institutionId_idx" ON "Bursary"("institutionId");

-- AddForeignKey
ALTER TABLE "Bursary" ADD CONSTRAINT "Bursary_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bursary" ADD CONSTRAINT "Bursary_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A bursary belongs to exactly one school or one institution.
ALTER TABLE "Bursary" ADD CONSTRAINT "Bursary_one_owner" CHECK (("schoolId" IS NULL) <> ("institutionId" IS NULL));
