// Query keys shared between server (prefetch) and client (read the
// hydrated cache). Client-safe: must not import anything that reaches Nest
// (lib/backend.ts, lib/config.ts) — see app/page.tsx for the actual fetch.
export const configQueryKey = ["config"] as const;
