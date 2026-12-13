ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "canceled_at" timestamp;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "late_payment_checked_at" timestamp;--> statement-breakpoint
UPDATE "order"
SET "canceled_at" = "created_at"
WHERE "status" = 'canceled' AND "canceled_at" IS NULL;