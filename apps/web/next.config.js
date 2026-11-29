/* global process */
// Where API calls are forwarded to. Accepts the full tRPC URL (".../trpc") or just the API origin.
const apiTrpcUrl = (process.env.NEXT_PUBLIC_API_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/trpc")
  .replace(/\/+$/, "")
  .replace(/(?<!\/trpc)$/, "/trpc");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The browser only ever calls "/trpc" on this site; Next.js forwards it to the API.
  // Same-origin requests mean no CORS, and the login cookie is first-party, so browsers
  // that block third-party cookies (Safari, incognito, Brave…) keep users logged in.
  async rewrites() {
    return [{ source: "/trpc/:path*", destination: `${apiTrpcUrl}/:path*` }];
  },
};

export default nextConfig;
