import { Inngest } from "inngest";

/**
 * Inngest client for the whole app.
 * - Local dev: set INNGEST_DEV=1 and run the Inngest Dev Server (`pnpm dev:inngest`).
 * - Production: set INNGEST_SIGNING_KEY and INNGEST_EVENT_KEY (from app.inngest.com).
 */
export const inngest = new Inngest({ id: "form-builder" });
