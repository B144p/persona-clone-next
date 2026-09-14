import { skipToken, useQuery } from "@tanstack/react-query";
import { configKeys } from "../keys";
import type { PublicConfig } from "../types";

export type { PublicConfig };

// skipToken: this never fetches on the client. It only reads the config
// the server already prefetched and dehydrated — see ../server.
export function useConfig() {
  return useQuery<PublicConfig | null>({
    queryKey: configKeys.all,
    queryFn: skipToken,
  });
}
