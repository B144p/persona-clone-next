import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

export interface Bubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
  // Shared by every bubble of one assistant reply — a reply now arrives as
  // several bubbles, and history folds them back into a single turn.
  replyId?: string;
}

export function MessageBubble({ bubble }: { bubble: Bubble }) {
  const isUser = bubble.role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%]",
          isUser
            ? "rounded-2xl rounded-br-sm border border-border/60 bg-secondary text-secondary-foreground"
            : "text-foreground",
          bubble.error && "rounded-2xl border border-destructive/40",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{bubble.content}</p>
        ) : (
          <div className="prose-chat">
            <ReactMarkdown>{bubble.content}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}
