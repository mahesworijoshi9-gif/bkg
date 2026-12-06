ALTER TABLE "settings" ADD COLUMN IF NOT EXISTS "facebook_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN IF NOT EXISTS "instagram_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN IF NOT EXISTS "tiktok_url" text DEFAULT '' NOT NULL;