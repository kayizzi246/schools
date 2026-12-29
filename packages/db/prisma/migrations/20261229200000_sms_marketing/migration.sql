-- News by SMS to schools (owner, 2026-12-29). A number gets news only after somebody there agreed (SmsContact), and
-- never again after "stop".
CREATE TYPE "SmsCampaignStatus" AS ENUM ('SENDING', 'PAUSED', 'DONE', 'CANCELLED');
CREATE TYPE "SmsRecipientStatus" AS ENUM ('QUEUED', 'SENDING', 'SENT', 'FAILED', 'STOPPED');

CREATE TABLE "SmsContact" (
    "phone" TEXT NOT NULL,
    "agreedAt" TIMESTAMP(3),
    "agreedHow" TEXT,
    "agreedById" TEXT,
    "stoppedAt" TIMESTAMP(3),
    "token" TEXT NOT NULL,
    CONSTRAINT "SmsContact_pkey" PRIMARY KEY ("phone")
);
CREATE UNIQUE INDEX "SmsContact_token_key" ON "SmsContact"("token");

CREATE TABLE "SmsCampaign" (
    "id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "audience" JSONB NOT NULL,
    "status" "SmsCampaignStatus" NOT NULL DEFAULT 'SENDING',
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    CONSTRAINT "SmsCampaign_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SmsCampaign_status_idx" ON "SmsCampaign"("status");

CREATE TABLE "SmsRecipient" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "parts" INTEGER NOT NULL,
    "status" "SmsRecipientStatus" NOT NULL DEFAULT 'QUEUED',
    "costUGX" INTEGER,
    "error" TEXT,
    "sentAt" TIMESTAMP(3),
    CONSTRAINT "SmsRecipient_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SmsRecipient_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "SmsCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SmsRecipient_campaignId_phone_key" ON "SmsRecipient"("campaignId", "phone");
CREATE INDEX "SmsRecipient_campaignId_status_idx" ON "SmsRecipient"("campaignId", "status");
