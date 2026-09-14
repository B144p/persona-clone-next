import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { AppSidebar } from "@/components/app-sidebar";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ChatProvider } from "@/components/chat/chat-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getPublicConfig } from "@/lib/config";
import { getQueryClient } from "@/lib/query-client";
import { configQueryKey } from "@/lib/queries";

export default async function ChatPage() {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: configQueryKey,
    queryFn: getPublicConfig,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ChatProvider>
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset>
            <ChatPanel />
          </SidebarInset>
        </SidebarProvider>
      </ChatProvider>
    </HydrationBoundary>
  );
}
