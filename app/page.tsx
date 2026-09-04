"use client";

import { ChatPanel } from "@/components/chat/chat-panel";
import { ChatProvider } from "@/components/chat/chat-provider";

export default function ChatPage() {
  return (
    <ChatProvider>
      <ChatPanel />
    </ChatProvider>
  );
}
