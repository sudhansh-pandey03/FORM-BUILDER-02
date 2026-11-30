import { z } from "zod";

const envSchema = z.object({
  // AI is optional: without a key, "Create with AI" reports that it isn't configured.
  NVIDIA_API_KEY: z.string().trim().min(1).optional().describe("NVIDIA NIM API key from build.nvidia.com"),
  // Llama 3.3 70B was retired on NIM in Aug 2026. Override with any chat model your key can use
  // (list them: GET https://integrate.api.nvidia.com/v1/models).
  NVIDIA_MODEL: z.string().trim().min(1).default("nvidia/nemotron-3.5-lightning-30b-a3b").describe("NIM chat model id"),
  NVIDIA_BASE_URL: z
    .string()
    .trim()
    .default("https://integrate.api.nvidia.com/v1")
    .transform((v) => v.replace(/\/+$/, ""))
    .describe("NIM OpenAI-compatible base URL"),
  NVIDIA_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),
});

function createEnv(env: NodeJS.ProcessEnv) {
  const result = envSchema.safeParse(env);
  if (!result.success) throw new Error(result.error.message);
  return result.data;
}

export const env = createEnv(process.env);
