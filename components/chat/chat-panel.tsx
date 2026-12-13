"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useRef } from "react";
import { ChatHeader } from "@/components/chat/chat-header";
import { INPUT_CHAR_CAP, useChat } from "@/components/chat/chat-provider";
import { MessageBubble } from "@/components/chat/message-bubble";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// Same proportion of the cap the composer always warned at (originally
// 800/1000) — derived so it can't go stale again if INPUT_CHAR_CAP changes.
const COUNTER_THRESHOLD = Math.round(INPUT_CHAR_CAP * 0.8);

export function ChatPanel() {
  const { config, active, capReached, send, retry, setDraft } =
    useChat();
  const bottomRef = useRef<HTMLDivElement>(null);

  const busy = active.phase !== "idle";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active.bubbles, active.phase]);

  const userCount = active.bubbles.filter((b) => b.role === "user").length;
  const showChips = config !== null && userCount === 0 && !busy;
  const overCounter = active.draft.length > COUNTER_THRESHOLD;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-3xl flex-col">
      <ChatHeader personaName={config?.personaName ?? ""} />

      <main className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {config && (
          <MessageBubble
            bubble={{ id: "intro", role: "assistant", content: config.introMessage }}
          />
        )}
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
          />
        ))}
        {/* Shown for the whole reply, not just the first wait — between
            bubbles it's the "typing…" that makes the pacing read as a
            person. `slow` is only ever set while nothing has arrived yet. */}
        {busy && <TypingIndicator slow={active.slow} />}

        {showChips && (
          <div className="flex flex-wrap gap-2 pt-1">
            {config.suggestedQuestions.map((q) => (
              <button
                key={q}
                onClick={() => void send(q)}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      <footer className="border-t px-4 pb-4 pt-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(active.draft);
          }}
          className="flex items-end gap-1.5 rounded-2xl border border-border bg-card p-1.5 pl-3 shadow-sm transition-colors has-[textarea:focus-visible]:border-ring/60 has-[textarea:focus-visible]:ring-3 has-[textarea:focus-visible]:ring-ring/25"
        >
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
                ? "Session limit reached — contact the real me 🙂"
                : "Ask me anything about him..."
            }
            disabled={busy || capReached}
            rows={1}
            className="max-h-32 min-h-8 flex-1 resize-none border-0 bg-transparent px-0 py-1.5 shadow-none focus-visible:ring-0"
          />
          <Button
            type="submit"
            size="icon"
            className="shrink-0 rounded-full"
            disabled={busy || capReached || !active.draft.trim()}
          >
            <ArrowUp />
            <span className="sr-only">Send</span>
          </Button>
        </form>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          {active.inputError ? (
            <p className="text-xs text-destructive">{active.inputError}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              AI clone of a real person — limited memory, may be wrong.
              Don&apos;t expect too much 🙂
            </p>
          )}
          {overCounter && (
            <p className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {active.draft.length}/{INPUT_CHAR_CAP}
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}
