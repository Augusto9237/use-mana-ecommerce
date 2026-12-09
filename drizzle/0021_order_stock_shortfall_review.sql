CREATE TYPE "public"."order_stock_review_status" AS ENUM('not_required', 'insufficient_stock', 'resolved');--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "stock_review_status" "order_stock_review_status" DEFAULT 'not_required' NOT NULL;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "stock_shortfall" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "stock_shortfall_items" jsonb DEFAULT '[]'::jsonb NOT NULL;