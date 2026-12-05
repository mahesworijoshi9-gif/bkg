ALTER TABLE "order_items" ADD COLUMN "original_unit_price" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "discount_percent" integer DEFAULT 0 NOT NULL;