import { env } from "../env";

/**
 * Minimal client for NVIDIA NIM's hosted, OpenAI-compatible chat API
 * (POST {NVIDIA_BASE_URL}/chat/completions, Bearer auth).
 */

export type NimRole = "system" | "user" | "assistant";

export interface NimMessage {
  role: NimRole;
  content: string;
}

export interface NimChatOptions {
  messages: NimMessage[];
  /** 0–1 on NIM. Low values give more consistent JSON. */
  temperature?: number;
  /** NIM caps this at 4096. */
  maxTokens?: number;
  timeoutMs?: number;
}

export interface NimChatResult {
  content: string;
  finishReason: string | null;
  model: string;
}

/** `retryable` tells the workflow whether trying again could help (rate limits, outages, timeouts). */
export class NimError extends Error {
  readonly status?: number;
  readonly retryable: boolean;

  constructor(message: string, opts: { status?: number; retryable: boolean }) {
    super(message);
    this.name = "NimError";
    this.status = opts.status;
    this.retryable = opts.retryable;
  }
}

export function isNimConfigured() {
  return Boolean(env.NVIDIA_API_KEY);
}

export async function nimChat(options: NimChatOptions): Promise<NimChatResult> {
  if (!env.NVIDIA_API_KEY) {
    throw new NimError("NVIDIA_API_KEY is not set", { retryable: false });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? env.NVIDIA_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${env.NVIDIA_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.NVIDIA_API_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: env.NVIDIA_MODEL,
        messages: options.messages,
        temperature: options.temperature ?? 0.2,
        max_tokens: Math.min(options.maxTokens ?? 2048, 4096),
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    throw new NimError(timedOut ? "NVIDIA NIM request timed out" : `Could not reach NVIDIA NIM: ${String(err)}`, {
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // 408/409/429 and 5xx are worth retrying; 400/401/403/404/422 are not (bad key, bad model, bad request).
    const retryable = res.status === 408 || res.status === 409 || res.status === 429 || res.status >= 500;
    throw new NimError(`NVIDIA NIM returned ${res.status}: ${body.slice(0, 300)}`, { status: res.status, retryable });
  }

  const data = (await res.json().catch(() => null)) as {
    model?: string;
    choices?: { message?: { content?: string | null }; finish_reason?: string | null }[];
  } | null;

  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== "string" || content.trim() === "") {
    throw new NimError("NVIDIA NIM returned an empty response", { retryable: true });
  }

  return { content, finishReason: choice?.finish_reason ?? null, model: data?.model ?? env.NVIDIA_MODEL };
}
