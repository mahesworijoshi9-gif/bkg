CREATE TYPE "public"."guest_request_type" AS ENUM('waiter_call', 'bill_request');--> statement-breakpoint
CREATE TABLE "guest_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" "guest_request_type" NOT NULL,
	"table_id" integer,
	"table_name" text NOT NULL,
	"order_id" integer,
	"payment_method" "payment_method",
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "wifi_ssid" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "wifi_password" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "review_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "guest_requests" ADD CONSTRAINT "guest_requests_table_id_dining_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guest_requests" ADD CONSTRAINT "guest_requests_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guest_requests_resolved_idx" ON "guest_requests" USING btree ("resolved_at");--> statement-breakpoint
CREATE INDEX "guest_requests_table_idx" ON "guest_requests" USING btree ("table_id");