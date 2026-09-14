import { AppSidebar } from "@/components/app-sidebar";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ChatProvider } from "@/components/chat/chat-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getPublicConfig } from "@/lib/config";

export default async function ChatPage() {
  const config = await getPublicConfig();

  return (
    <ChatProvider initialConfig={config}>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <ChatPanel />
        </SidebarInset>
      </SidebarProvider>
    </ChatProvider>
  );
}
