import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { ChatProvider } from "@/components/chat/chat-provider";
import { ChatShell } from "@/components/chat/chat-shell";
import { prefetchConfig } from "@/features/config/server";
import { getQueryClient } from "@/lib/query-client";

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
