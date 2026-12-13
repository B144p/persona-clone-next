"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { INPUT_CHAR_CAP, useChat } from "@/components/chat/chat-provider";
import { MessageBubble } from "@/components/chat/message-bubble";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// Same proportion of the cap the composer always warned at (originally
// 800/1000) — derived so it can't go stale again if INPUT_CHAR_CAP changes.
const COUNTER_THRESHOLD = Math.round(INPUT_CHAR_CAP * 0.8);

export function ChatPanel() {
  const { config, active, capReached, send, retry, setDraft, finishReveal } =
    useChat();
  const scrollRef = useRef<HTMLElement>(null);

  const busy = active.phase !== "idle";

  // Scrolls the transcript only. scrollIntoView() would also scroll every
  // scrollable ancestor, the page included, and shift the whole layout.
  useEffect(() => {
    const el = scrollRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [active.bubbles, active.phase, active.revealId]);

  const userCount = active.bubbles.filter((b) => b.role === "user").length;
  const showChips = config !== null && userCount === 0 && !busy;
  const overCounter = active.draft.length > COUNTER_THRESHOLD;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-[38px] shrink-0 items-center justify-between gap-4 border-b px-[18px] font-mono text-[11.5px] tracking-[0.05em] text-muted-foreground uppercase">
        <span className="min-w-0 truncate">
          transcript · {active.title}
        </span>
        <span aria-hidden className="shrink-0">
          ch 01
        </span>
      </div>

      {/* relative: screen-reader-only labels (absolute) stay inside the
          transcript instead of stretching the page below the screen. */}
      <main
        ref={scrollRef}
        className="relative flex-1 overflow-y-auto py-4 md:py-5"
      >
        {/* The conversation reads as a centered column, not the full width
            of the panel: at most 800px including its 24px sides. */}
        <div className="mx-auto flex w-full max-w-[800px] flex-col gap-3 px-3.5 md:px-6">
          {/* The greeting and the intro are the page's opening line, so
              they're plain text rather than a bubble. */}
          <div className="flex max-w-[90%] flex-col gap-1 md:max-w-[82%]">
            <p className="font-display text-[22px] leading-none text-primary">
              HELLO, VISITOR
            </p>
            {config && (
              <div className="prose-chat text-[15.5px] leading-[1.6]">
                <ReactMarkdown>{config.introMessage}</ReactMarkdown>
              </div>
            )}
          </div>
          {active.bubbles.map((bubble, i) => (
            <MessageBubble
              key={bubble.id}
              bubble={bubble}
              continued={
                bubble.replyId !== undefined &&
                active.bubbles[i - 1]?.replyId === bubble.replyId
              }
              onRetry={
                bubble.retryable &&
                !busy &&
                !capReached &&
                i === active.bubbles.length - 1
                  ? () => void retry(active.id)
                  : undefined
              }
              typing={bubble.id === active.revealId}
              onTyped={() => finishReveal(active.id, bubble.id)}
            />
          ))}
          {/* Shown for the whole reply, not just the first wait — between
              bubbles it's the "typing…" that makes the pacing read as a
              person. `slow` is only ever set while nothing has arrived yet. */}
          {busy && !active.revealId && <TypingIndicator slow={active.slow} />}

          {showChips && (
            <div className="flex flex-wrap gap-2 pt-1">
              {config.suggestedQuestions.map((q) => (
                <button
                  key={q}
                  onClick={() => void send(q)}
                  className="rounded-[8px] border border-input bg-transparent px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="border-t px-3 pt-2.5 pb-3.5 md:px-6 md:pt-3">
        <div className="mx-auto w-full max-w-[800px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(active.draft);
            }}
            // One box holds the prompt, the input and Send, as on the board.
            // Send stays at the bottom as the input grows; the prompt stays
            // by the first line.
            className="cut-sm cut-edge-sm flex items-end gap-2.5 border border-input bg-panel py-1.5 pr-1.5 pl-3.5 [--edge:var(--t-line2)] has-[textarea:focus-visible]:border-primary has-[textarea:focus-visible]:[--edge:var(--t-accent)]"
          >
            <span
              aria-hidden
              className="flex h-8 items-center self-start font-display text-[22px] leading-none text-primary"
            >
              &gt;
            </span>
            <Textarea
              value={active.draft}
              onChange={(e) => {
                setDraft(active.id, e.target.value.slice(0, INPUT_CHAR_CAP));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(active.draft);
                }
              }}
              placeholder={
                capReached
                  ? "Session limit reached — contact the real me"
                  : "Ask me anything about him..."
              }
              // Stays typeable while the clone replies, so focus isn't
              // lost after Enter; send() itself refuses until it's idle.
              disabled={capReached}
              rows={1}
              className="max-h-32 min-h-8 min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-0 py-1 text-[15px] shadow-none md:text-[15px] focus-visible:ring-0 disabled:bg-transparent dark:bg-transparent dark:disabled:bg-transparent"
            />
            <Button
              type="submit"
              size="icon"
              className="size-8 shrink-0 rounded-[7px] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-accent"
              disabled={busy || capReached || !active.draft.trim()}
            >
              <ArrowUp />
              <span className="sr-only">Send</span>
            </Button>
          </form>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            {active.inputError ? (
              <p className="font-mono text-[11px] text-destructive">{active.inputError}</p>
            ) : (
              <p className="font-mono text-[11px] text-muted-foreground">
                AI clone of a real person — limited memory, may be wrong.
                Don&apos;t expect too much.
              </p>
            )}
            {overCounter && (
              <p className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {active.draft.length}/{INPUT_CHAR_CAP}
              </p>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
