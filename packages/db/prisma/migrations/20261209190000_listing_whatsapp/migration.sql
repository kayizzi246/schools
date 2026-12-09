-- WhatsApp number for the "Chat on WhatsApp" button on school and institution pages (E.164, optional).
ALTER TABLE "School" ADD COLUMN "whatsapp" TEXT;
ALTER TABLE "Institution" ADD COLUMN "whatsapp" TEXT;
