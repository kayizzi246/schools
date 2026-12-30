-- Listings without a map pin get a point from their name, village, sub-county or district (owner, 2026-12-30), so
-- "near me" and a place on the map find them. The worker fills these in; "lat"/"lng" stay for the real pin only.
ALTER TABLE "School" ADD COLUMN "placeLat" DOUBLE PRECISION, ADD COLUMN "placeLng" DOUBLE PRECISION, ADD COLUMN "placeLevel" TEXT,
  ADD COLUMN "examRank" INTEGER, ADD COLUMN "examRankIn" TEXT;
ALTER TABLE "Institution" ADD COLUMN "placeLat" DOUBLE PRECISION, ADD COLUMN "placeLng" DOUBLE PRECISION, ADD COLUMN "placeLevel" TEXT;

ALTER TABLE "School" DROP COLUMN "location";
ALTER TABLE "School" ADD COLUMN "location" geography(Point,4326) GENERATED ALWAYS AS (
  CASE WHEN "lat" IS NOT NULL AND "lng" IS NOT NULL THEN ST_SetSRID(ST_MakePoint("lng", "lat"), 4326)::geography
       WHEN "placeLat" IS NOT NULL AND "placeLng" IS NOT NULL THEN ST_SetSRID(ST_MakePoint("placeLng", "placeLat"), 4326)::geography END) STORED;
CREATE INDEX "School_location_gist" ON "School" USING GIST ("location");
ALTER TABLE "Institution" DROP COLUMN "location";
ALTER TABLE "Institution" ADD COLUMN "location" geography(Point,4326) GENERATED ALWAYS AS (
  CASE WHEN "lat" IS NOT NULL AND "lng" IS NOT NULL THEN ST_SetSRID(ST_MakePoint("lng", "lat"), 4326)::geography
       WHEN "placeLat" IS NOT NULL AND "placeLng" IS NOT NULL THEN ST_SetSRID(ST_MakePoint("placeLng", "placeLat"), 4326)::geography END) STORED;
CREATE INDEX "Institution_location_gist" ON "Institution" USING GIST ("location");

-- A new name, address, district or pin: the point is worked out again.
CREATE FUNCTION forget_place() RETURNS trigger AS $$
BEGIN
  IF (NEW."name", NEW."address", NEW."districtId", NEW."lat", NEW."lng")
     IS DISTINCT FROM (OLD."name", OLD."address", OLD."districtId", OLD."lat", OLD."lng") THEN
    NEW."placeLat" := NULL; NEW."placeLng" := NULL; NEW."placeLevel" := NULL;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER "School_forget_place" BEFORE UPDATE ON "School" FOR EACH ROW EXECUTE FUNCTION forget_place();
CREATE TRIGGER "Institution_forget_place" BEFORE UPDATE ON "Institution" FOR EACH ROW EXECUTE FUNCTION forget_place();

-- National exam ranks of the schools of the old site ("UACE 2025: 22 of 2,400"). Never from what a school typed itself.
UPDATE "School" SET
  "examRank" = replace(substring("unebRanking" FROM ': ([0-9,]+) of'), ',', '')::int,
  "examRankIn" = substring("unebRanking" FROM '^((?:UACE|UCE|PLE) 20[0-9]{2}):')
WHERE "needsClaim" AND "unebRanking" ~ '^(UACE|UCE|PLE) 20[0-9]{2}: [0-9,]{1,7} of [0-9,]+$'
  AND NOT EXISTS (SELECT 1 FROM "Membership" m WHERE m."schoolId" = "School".id);
