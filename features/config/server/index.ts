import "server-only";
import type { QueryClient } from "@tanstack/react-query";
import { API_URL } from "@/lib/backend";
import { configKeys } from "../keys";
import type { PublicConfig } from "../types";

// Cached for 5 min so a cold Render backend doesn't block every page view,
// and time-boxed so it can't hang a render or a build either. Null means
// the page renders without intro/chips — the UI already handles that.
export async function getConfig(): Promise<PublicConfig | null> {
  try {
    const res = await fetch(`${API_URL}/config`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`config failed: ${res.status}`);
    return (await res.json()) as PublicConfig;
  } catch (err) {
    console.error(err);
    return null;
  }
}

// Called from app/page.tsx (a Server Component) before rendering, so the
// client only ever reads this from the hydrated cache — see ../client.
export function prefetchConfig(queryClient: QueryClient): Promise<void> {
  return queryClient.prefetchQuery({
    queryKey: configKeys.all,
    queryFn: getConfig,
  });
}
