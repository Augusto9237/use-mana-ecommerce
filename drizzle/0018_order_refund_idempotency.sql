CREATE TYPE "public"."order_refund_status" AS ENUM('processing', 'failed', 'succeeded');--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "refund_status" "order_refund_status";--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "refund_idempotency_key" uuid;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "refund_attempt_id" uuid;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "refund_started_at" timestamp;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "refund_provider_id" text;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_refund_idempotency_key_unique" UNIQUE("refund_idempotency_key");