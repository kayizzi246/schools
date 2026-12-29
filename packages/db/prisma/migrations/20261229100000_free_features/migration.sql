-- Plan features the super admin filled in for free: shown to parents on any plan.
ALTER TABLE "School" ADD COLUMN "freeFeatures" TEXT[] DEFAULT ARRAY[]::TEXT[];
