// Nest's base URL as this app's server sees it. Server-side only — the
// browser never talks to Nest directly.
export const API_URL =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:3001";
