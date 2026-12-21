import { useQuery } from "@tanstack/react-query";
import { configKeys } from "../keys";
import { isPublicConfig, type PublicConfig } from "../types";

export type { PublicConfig };

async function fetchConfig(): Promise<PublicConfig> {
  const res = await fetch("/api/config");
  if (!res.ok) throw new Error(`config failed: ${res.status}`);
  const body: unknown = await res.json();
  if (!isPublicConfig(body)) throw new Error("config has an unexpected shape");
  return body;
}

// Normally this only reads the config the server already prefetched and
// dehydrated — see ../server — and never fetches (staleTime: Infinity). When
// the page was built while the backend was asleep it arrives without it, and
// this asks for it, 2 s, 4 s, 8 s, then every 15 s, about 45 s in all: enough
// for a free-tier backend to wake up.
export function useConfig() {
  return useQuery<PublicConfig>({
    queryKey: configKeys.all,
    queryFn: fetchConfig,
    staleTime: Infinity,
    retry: 5,
    retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 15_000),
  });
}
