import "server-only";
import type { QueryClient } from "@tanstack/react-query";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { API_URL, proxyAuthHeaders } from "@/lib/backend";
import { configKeys } from "../keys";
import { isPublicConfig, type PublicConfig } from "../types";

// Cached for 5 min so a cold Render backend doesn't block every page view,
// and time-boxed so it can't hang a render or a build either. It throws on a
// timeout, a bad status or a wrong shape: a failed regeneration then keeps the last good
// page instead of caching one without the header.
export async function getConfig(): Promise<PublicConfig> {
  try {
    const res = await fetch(`${API_URL}/config`, {
      headers: proxyAuthHeaders(),
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`config failed: ${res.status}`);
    const body: unknown = await res.json();
    if (!isPublicConfig(body))
      throw new Error("config has an unexpected shape");
    return body;
  } catch (err) {
    console.error(`[config] ${reason(err)}`);
    throw err;
  }
}

// Why the call to Nest failed, for the server log. A refused connection has
// an empty message; its detail is in the error code (ECONNREFUSED).
export function reason(err: unknown): string {
  if (err instanceof DOMException && err.name === "TimeoutError") {
    return "timeout";
  }
  if (err instanceof Error) {
    const cause = (err as { cause?: unknown }).cause;
    if (cause instanceof Error) {
      const code = (cause as { code?: unknown }).code;
      return `connection: ${cause.message || String(code ?? "unknown")}`;
    }
    return err.message;
  }
  return String(err);
}

// Called from app/page.tsx (a Server Component) before rendering, so the
// client reads this from the hydrated cache — see ../client.
//
// On a running production server a failure must reach Next.js, so the last
// good page stays. At build time and in dev it must not: a sleeping backend
// would fail the deploy or crash the page, so that page renders without the
// config and the browser fetches it instead.
export async function prefetchConfig(queryClient: QueryClient): Promise<void> {
  const options = { queryKey: configKeys.all, queryFn: getConfig };
  const strict =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD;
  if (strict) await queryClient.fetchQuery(options);
  else await queryClient.prefetchQuery(options);
}
