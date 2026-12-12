import { RotateCw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface Bubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
  // On an error bubble: the backend's log ref, if it sent one, and whether
  // sending the same message again could help (not for a rate limit).
  errorRef?: string;
  retryable?: boolean;
  // Shared by every bubble of one assistant reply — a reply now arrives as
  // several bubbles, and history folds them back into a single turn.
  replyId?: string;
}

// `continued`: this bubble follows another bubble of the same reply. It sits
// closer and squares its top corner so a reply reads as one run of texts,
// the way messaging apps group consecutive messages from one sender.
// `onRetry`: set only on the latest error bubble while nothing is pending.
export function MessageBubble({
  bubble,
  continued = false,
  onRetry,
}: {
  bubble: Bubble;
  continued?: boolean;
  onRetry?: () => void;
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
        {bubble.error && (onRetry || bubble.errorRef) && (
          <div className="mt-1.5 flex items-center justify-between gap-3">
            {bubble.errorRef ? (
              <span className="font-mono text-[11px] text-muted-foreground">
                ref {bubble.errorRef}
              </span>
            ) : (
              <span />
            )}
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={onRetry}
              >
                <RotateCw data-icon="inline-start" />
                Retry
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
