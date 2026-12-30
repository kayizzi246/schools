-- A deleted person whose payments, sales or answers must stay: the row is kept without name, phone or login.
ALTER TABLE "User" ADD COLUMN "deletedAt" TIMESTAMP(3);
