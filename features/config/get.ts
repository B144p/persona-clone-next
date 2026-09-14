import { skipToken, useQuery } from "@tanstack/react-query";
import { configKeys } from "./keys";
import type { PublicConfig } from "./types";

// skipToken: this never fetches on the client. It only reads the config
// the server already prefetched and dehydrated (see get.server.ts).
export function useConfig() {
  return useQuery<PublicConfig | null>({
    queryKey: configKeys.all,
    queryFn: skipToken,
  });
}
