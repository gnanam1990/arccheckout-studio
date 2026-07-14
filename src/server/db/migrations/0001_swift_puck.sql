ALTER TABLE "checkout_session" ADD COLUMN "public_token" text;--> statement-breakpoint
ALTER TABLE "checkout_session" ADD CONSTRAINT "checkout_session_public_token_unique" UNIQUE("public_token");