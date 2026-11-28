ALTER TABLE "product_variant" ADD COLUMN "barcode" text;--> statement-breakpoint
CREATE UNIQUE INDEX "product_variant_barcode_unique" ON "product_variant" USING btree ("barcode");