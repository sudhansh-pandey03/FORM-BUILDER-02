import { NonRetriableError } from "inngest";
import FormService, { toFormThemeId } from "@repo/services/form";
import { inngest } from "../client";
import { aiFormGenerateRequested } from "../events";
import { aiFormJobService } from "../../jobs";
import { generateFormDraft, DraftParseError } from "../../form-generator";
import { NimError } from "../../nim/client";

const formService = new FormService();

/** What the user sees when a job fails; details go to the Inngest dashboard and logs. */
function userFacingError(err: unknown): string {
  if (err instanceof NimError) {
    if (err.status === 401 || err.status === 403) return "The AI service rejected our API key. Please contact the site owner.";
    if (err.status === 429) return "The AI service is busy right now. Please try again in a minute.";
    if (err.message === "NVIDIA_API_KEY is not set") return "AI form generation isn't set up on this server yet.";
    return "The AI service couldn't be reached. Please try again.";
  }
  if (err instanceof DraftParseError) return "The AI couldn't produce a usable form for that description. Try describing it differently.";
  return "Something went wrong while creating your form. Please try again.";
}

/**
 * Workflow: ai/form.generate.requested
 *   1. load-job        read the prompt and owner
 *   2. mark-running    so the UI can show progress
 *   3. generate-draft  call NVIDIA NIM (retried by Inngest on rate limits / outages)
 *   4. save-form       create the form + questions in one transaction
 *   5. mark-completed  hand the new form id to the UI
 * If every retry fails, onFailure marks the job FAILED with a readable message.
 */
export const generateFormWithAi = inngest.createFunction(
  {
    id: "generate-form-with-ai",
    name: "Generate form with AI",
    triggers: [aiFormGenerateRequested],
    retries: 3,
    // Free NIM keys have tight rate limits; don't fire too many requests at once.
    concurrency: { limit: 5 },
    onFailure: async ({ event, error }) => {
      const jobId = (event.data.event.data as { jobId?: string }).jobId;
      if (!jobId) return;
      // The error arrives serialized, so class checks don't work here. NonRetriableErrors
      // carry a message already written for users (see below); anything else ran out of retries.
      const message =
        error?.name === "NonRetriableError" && error.message
          ? error.message
          : "The AI service didn't respond after several tries. Please try again in a minute.";
      await aiFormJobService.markFailed(jobId, message);
    },
  },
  async ({ event, step, logger }) => {
    const { jobId } = event.data;

    const job = await step.run("load-job", async () => {
      const found = await aiFormJobService.get(jobId);
      if (!found) throw new NonRetriableError(`AI form job ${jobId} not found`);
      return { userId: found.userId, prompt: found.prompt, theme: found.theme, status: found.status, formId: found.formId };
    });

    // A duplicate event for a job that already finished: nothing to do.
    if (job.status === "COMPLETED" && job.formId) return { formId: job.formId, skipped: true };

    await step.run("mark-running", () => aiFormJobService.markRunning(jobId));

    const draft = await step.run("generate-draft", async () => {
      try {
        return await generateFormDraft(job.prompt);
      } catch (err) {
        logger.warn("AI form generation attempt failed", { jobId, error: String(err) });
        // Bad key / bad request / unusable output won't get better by retrying.
        if ((err instanceof NimError && !err.retryable) || err instanceof DraftParseError) {
          throw new NonRetriableError(userFacingError(err), { cause: err });
        }
        throw err;
      }
    });

    const form = await step.run("save-form", () =>
      formService.createFormWithFields({
        title: draft.title,
        description: draft.description ?? undefined,
        createdBy: job.userId,
        theme: toFormThemeId(job.theme),
        fields: draft.fields,
      }),
    );

    await step.run("mark-completed", () => aiFormJobService.markCompleted(jobId, form.id));

    return { formId: form.id, questions: draft.fields.length };
  },
);
