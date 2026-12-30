-- Facilities a school typed itself, not in the shared list
ALTER TABLE "School" ADD COLUMN "otherFacilities" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- The owner's list (2026-12-30), and those the server may still miss; skipped where the slug or the name is there
INSERT INTO "Facility" ("id", "slug", "name")
SELECT 'fac_' || replace(v.slug, '-', '_'), v.slug, v.name
FROM (VALUES
  ('brass-band', 'Brass band'),
  ('jazz-band', 'Jazz band'),
  ('swimming-pool', 'Swimming pool'),
  ('school-farm', 'School farm'),
  ('school-bus', 'School bus'),
  ('school-vans', 'School vans'),
  ('bakery', 'Bakery'),
  ('football-pitch', 'Football pitch'),
  ('basketball-pitch', 'Basketball pitch'),
  ('volleyball-pitch', 'Volleyball pitch'),
  ('sick-bay', 'Sick bay'),
  ('standby-generator', 'Standby generator'),
  ('science-labs', 'Science labs'),
  ('computer-lab', 'Computer lab'),
  ('school-canteen', 'School canteen'),
  ('hostel', 'Hostel'),
  ('perimeter-wall-fence', 'Perimeter wall / fence'),
  ('purified-drinking-water', 'Purified drinking water'),
  ('flushing-toilets', 'Flushing toilets')
) AS v(slug, name)
WHERE NOT EXISTS (SELECT 1 FROM "Facility" f WHERE f.slug = v.slug OR lower(f.name) = lower(v.name));
