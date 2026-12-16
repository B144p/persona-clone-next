import "server-only";

// Nest's base URL as this app's server sees it. Server-side only — the
// browser never talks to Nest directly. The server-only import above turns
// an accidental client import into a build error instead of a leak.
export const API_URL = process.env.API_URL ?? "http://localhost:3001";

const PROXY_SECRET_HEADER = "x-proxy-secret";

// Auth header for calls to Nest. Throws when PROXY_SECRET is unset, so a
// misconfigured deploy shows up in the log.
export function proxyAuthHeaders(): Record<string, string> {
  const secret = process.env.PROXY_SECRET;
  if (!secret) throw new Error("PROXY_SECRET is not set");
  return { [PROXY_SECRET_HEADER]: secret };
}
