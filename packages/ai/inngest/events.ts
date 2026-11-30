import { eventType } from "inngest";
import { z } from "zod";

/** Sent when a user asks for a form to be generated. The prompt lives on the job row, not in the event. */
export const aiFormGenerateRequested = eventType("ai/form.generate.requested", {
  schema: z.object({
    jobId: z.string().uuid(),
  }),
});
