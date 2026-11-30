export { inngest } from "./client";
export { aiFormGenerateRequested } from "./events";

import { generateFormWithAi } from "./functions/generate-form";

/** Every Inngest function the API serves at /api/inngest. Add new workflows here. */
export const functions = [generateFormWithAi];
