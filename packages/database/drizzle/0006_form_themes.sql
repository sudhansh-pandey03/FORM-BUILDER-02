ALTER TABLE "forms" ADD COLUMN "theme" varchar(40) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_form_jobs" ADD COLUMN "theme" varchar(40) DEFAULT 'default' NOT NULL;