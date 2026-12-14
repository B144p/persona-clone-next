"use client";

import { SquarePen } from "lucide-react";
import { useChat } from "@/components/chat/chat-provider";
import { cn } from "@/lib/utils";

// New chat plus the list of this visit's conversations. Shown in the left
// column on wide screens and in a sheet below lg; `onPick` closes the sheet.
export function Recents({ onPick }: { onPick?: () => void }) {
  const { conversations, activeId, newChat, selectChat } = useChat();

  return (
    <nav aria-label="Conversations" className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => {
          newChat();
          onPick?.();
        }}
        className="flex h-10 items-center gap-2 rounded-[8px] border border-input bg-panel2 px-3 text-sm transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <SquarePen className="size-4" />
        New chat
      </button>

      <h2 className="px-1 pt-1 font-mono text-[11px] font-medium text-muted-foreground">
        recents<span aria-hidden>/</span>
      </h2>
      <ul className="flex flex-col gap-1">
        {conversations.map((conv) => {
          const isActive = conv.id === activeId;
          return (
            <li key={conv.id}>
              <button
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  selectChat(conv.id);
                  onPick?.();
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  isActive
                    ? "bg-panel2 text-foreground"
                    : "text-muted-foreground hover:bg-panel2 hover:text-foreground",
                )}
              >
                <span className="truncate">{conv.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
