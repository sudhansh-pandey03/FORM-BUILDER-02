import { httpLink, httpBatchStreamLink } from "@repo/trpc/client";
import { env } from "~/env.js";

interface CreateTRPCHttpBatchClientClientOpts {
  enableStreaming?: boolean;
}

export const createTRPCHttpBatchClientClient = (opts?: CreateTRPCHttpBatchClientClientOpts) => {
  const c = opts?.enableStreaming ? httpBatchStreamLink : httpLink;
  // In the browser, call this site's own "/trpc", which next.config.js forwards to the API.
  // Same-origin requests avoid CORS and keep the auth cookie first-party.
  // On the server (SSR) there is no origin to be relative to, so call the API directly.
  const apiUrl =
    typeof window !== "undefined"
      ? "/trpc"
      : (env.NEXT_PUBLIC_API_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/trpc");

  return c({
    url: apiUrl,
    fetch(url, options) {
      return fetch(url, {
        ...options,
        credentials: "include",
      });
    },
  });
};
