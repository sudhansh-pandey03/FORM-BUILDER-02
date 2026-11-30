import { nimChat, isNimConfigured } from "../nim/client";
import { buildMessages, buildRepairMessages } from "./prompt";
import { DraftParseError, parseDraft, type FormDraft } from "./parse";

export { isNimConfigured as isAiFormGenerationEnabled };
export type { FormDraft } from "./parse";
export { DraftParseError } from "./parse";

/**
 * Asks the model for a form and returns a validated draft.
 * If the first reply can't be used, the model gets one chance to fix it.
 * Network/rate-limit errors are thrown as NimError (with `retryable`) for the caller to handle.
 */
export async function generateFormDraft(userPrompt: string): Promise<FormDraft> {
  const first = await nimChat({ messages: buildMessages(userPrompt), temperature: 0.2, maxTokens: 2048 });
  try {
    return parseDraft(first.content);
  } catch (err) {
    if (!(err instanceof DraftParseError)) throw err;

    const second = await nimChat({
      messages: buildRepairMessages(userPrompt, first.content, err.message),
      temperature: 0,
      maxTokens: 2048,
    });
    return parseDraft(second.content);
  }
}
