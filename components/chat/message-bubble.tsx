import { RotateCw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { useTypewriter } from "@/components/chat/use-typewriter";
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
// closer so a reply reads as one run of texts, the way messaging apps group
// consecutive messages from one sender.
// `onRetry`: set only on the latest error bubble while nothing is pending.
// `typing`: this bubble types itself out; `onTyped` fires when it's done.
export function MessageBubble({
  bubble,
  continued = false,
  onRetry,
  typing = false,
  onTyped,
}: {
  bubble: Bubble;
  continued?: boolean;
  onRetry?: () => void;
  typing?: boolean;
  onTyped?: () => void;
}) {
  const isUser = bubble.role === "user";
  const typed = useTypewriter(bubble.content, typing, () => onTyped?.());
  return (
    <div
      className={cn(
        "flex",
        isUser ? "justify-end" : "justify-start",
        // 3px apart inside a reply, 12px between turns (the column gap).
        continued && "-mt-[9px]",
      )}
    >
      <div
        className={cn(
          "px-[13px] text-[14.5px] leading-[1.55] md:text-[15px]",
          bubble.error ? "py-2.5" : "py-[9px]",
          // The board's widths: the visitor's bubbles stay narrower than
          // the clone's, on a phone and wider.
          isUser ? "max-w-[82%] md:max-w-[70%]" : "max-w-[90%] md:max-w-[82%]",
          isUser
            ? "cut-sm bg-primary font-medium text-primary-foreground"
            : bubble.error
              ? "rounded-[4px_12px_12px_4px] border border-l-[3px] border-error-line border-l-error bg-error-bg text-error-text"
              : cn(
                  "border bg-panel2 text-foreground",
                  // Joined to the bubble above it by a tight corner.
                  continued
                    ? "rounded-[3px_12px_12px_12px]"
                    : "rounded-[12px_12px_12px_3px]",
                ),
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{bubble.content}</p>
        ) : typed !== null ? (
          // Mid-reveal: plain text, so half-typed markdown like "**bold"
          // never flashes. Screen readers get the full text right away; the
          // typed copy is only for the eye.
          <>
            <div className="sr-only">
              <ReactMarkdown>{bubble.content}</ReactMarkdown>
            </div>
            <p aria-hidden className="whitespace-pre-wrap">
              {typed}
              <span className="ml-0.5 inline-block h-[1.1em] w-2 translate-y-[0.2em] bg-primary" />
            </p>
          </>
        ) : (
          <div className="prose-chat">
            <ReactMarkdown>{bubble.content}</ReactMarkdown>
          </div>
        )}
        {bubble.error && (onRetry || bubble.errorRef) && (
          <div className="mt-2 flex items-center justify-between gap-3">
            {bubble.errorRef ? (
              <span className="font-mono text-[11px] text-ref">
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
                className="rounded-[6px] border-error bg-transparent text-error-text hover:bg-error-line/40 hover:text-error-text focus-visible:ring-2 focus-visible:ring-error"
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
