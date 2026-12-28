-- When a code was typed in right (consumedAt is also set when a newer code replaces it).
ALTER TABLE "OtpCode" ADD COLUMN "provenAt" TIMESTAMP(3);
