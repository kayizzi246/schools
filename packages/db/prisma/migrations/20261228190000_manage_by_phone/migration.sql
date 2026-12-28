-- "Manage my school": finding the listing that has a person's number.
CREATE INDEX "School_phone_idx" ON "School"("phone");
CREATE INDEX "School_bursarPhone_idx" ON "School"("bursarPhone");
CREATE INDEX "School_directorPhone_idx" ON "School"("directorPhone");

-- Uploading the owner's Access file.
ALTER TABLE "School" ADD COLUMN "categoryKnown" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Institution" ADD COLUMN "instituteNo" INTEGER;
CREATE UNIQUE INDEX "Institution_instituteNo_key" ON "Institution"("instituteNo");
