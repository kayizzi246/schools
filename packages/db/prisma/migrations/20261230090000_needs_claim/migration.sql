-- Taken over from the owner's old site and not looked at by anybody: no "Verified" badge until the school has a team
ALTER TABLE "School" ADD COLUMN "needsClaim" BOOLEAN NOT NULL DEFAULT false;
