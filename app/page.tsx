import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { AppSidebar } from "@/components/app-sidebar";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ChatProvider } from "@/components/chat/chat-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { prefetchConfig } from "@/features/config/get.server";
import { getQueryClient } from "@/lib/query-client";

export default async function ChatPage() {
  const queryClient = getQueryClient();
  await prefetchConfig(queryClient);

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
