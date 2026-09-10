"use client";

import { AppSidebar } from "@/components/app-sidebar";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ChatProvider } from "@/components/chat/chat-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default function ChatPage() {
  return (
    <ChatProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <ChatPanel />
        </SidebarInset>
      </SidebarProvider>
    </ChatProvider>
  );
}
