-- More numbers parents may call, after "phone" (owner, 2026-12-30).
ALTER TABLE "School" ADD COLUMN "otherPhones" TEXT[] DEFAULT ARRAY[]::TEXT[];
