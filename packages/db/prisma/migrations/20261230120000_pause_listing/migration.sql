-- What a paused page (SUSPENDED) was before, so "Resume" puts it back
ALTER TABLE "School" ADD COLUMN "pausedFrom" "ListingStatus";
ALTER TABLE "Institution" ADD COLUMN "pausedFrom" "ListingStatus";
