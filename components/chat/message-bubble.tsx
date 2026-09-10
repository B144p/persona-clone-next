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

// `continued`: this bubble follows another bubble of the same reply. It sits
// closer and squares its top corner so a reply reads as one run of texts,
// the way messaging apps group consecutive messages from one sender.
export function MessageBubble({
  bubble,
  continued = false,
}: {
  bubble: Bubble;
  continued?: boolean;
}) {
  const isUser = bubble.role === "user";
  return (
    <div
      className={cn(
        "flex",
        isUser ? "justify-end" : "justify-start",
        continued && "-mt-2",
      )}
    >
      <div
        className={cn(
          "max-w-[85%] px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%]",
          isUser
            ? "rounded-2xl rounded-br-sm border border-border/60 bg-secondary text-secondary-foreground"
            : "rounded-2xl rounded-bl-sm bg-muted text-foreground",
          continued && !isUser && "rounded-tl-sm",
          bubble.error && "border border-destructive/40",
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
