import type { PublicConfig } from "@/lib/api";
import { API_URL } from "@/lib/backend";

// Cached for 5 min so a cold Render backend doesn't block every page view,
// and time-boxed so it can't hang a render or a build either. Null means
// the page renders without intro/chips — the UI already handles that.
export async function getPublicConfig(): Promise<PublicConfig | null> {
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
