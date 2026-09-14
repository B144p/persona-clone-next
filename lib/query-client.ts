import { QueryClient, isServer } from "@tanstack/react-query";

// A fresh client per request on the server (no cross-request cache sharing),
// but one shared client in the browser so the cache survives re-renders.
function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}
