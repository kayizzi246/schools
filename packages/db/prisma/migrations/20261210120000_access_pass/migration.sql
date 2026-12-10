-- CreateEnum
CREATE TYPE "PassPlan" AS ENUM ('DAY', 'WEEK', 'MONTH');

-- AlterEnum
ALTER TYPE "OrderType" ADD VALUE 'ACCESS_PASS';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "accessPassId" TEXT;

-- CreateTable
CREATE TABLE "AccessPass" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plan" "PassPlan" NOT NULL,
    "priceUGX" INTEGER NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessPass_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AccessPass_userId_status_endsAt_idx" ON "AccessPass"("userId", "status", "endsAt");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_accessPassId_fkey" FOREIGN KEY ("accessPassId") REFERENCES "AccessPass"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessPass" ADD CONSTRAINT "AccessPass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

