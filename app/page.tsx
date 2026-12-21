import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { ChatProvider } from "@/components/chat/chat-provider";
import { ChatShell } from "@/components/chat/chat-shell";
import { prefetchConfig } from "@/features/config/server";
import { getQueryClient } from "@/lib/query-client";

// Regenerate every 5 min even when the config call never got as far as fetch.
export const revalidate = 300;

export default async function ChatPage() {
  const queryClient = getQueryClient();
  await prefetchConfig(queryClient);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ChatProvider>
        <ChatShell />
      </ChatProvider>
    </HydrationBoundary>
  );
}
