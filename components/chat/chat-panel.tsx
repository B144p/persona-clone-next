"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ChatHeader } from "@/components/chat/chat-header";
import { INPUT_CHAR_CAP, useChat } from "@/components/chat/chat-provider";
import { MessageBubble } from "@/components/chat/message-bubble";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const COUNTER_THRESHOLD = 800;

export function ChatPanel() {
  const {
    config,
    active,
    phase,
    slow,
    capReached,
    inputError,
    send,
    setInputError,
  } = useChat();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const busy = phase !== "idle";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active.bubbles, phase]);

  const handleSend = async (text: string) => {
    const content = text.trim();
    if (!content || busy || capReached) return;
    if (content.length > INPUT_CHAR_CAP) {
      setInputError(
        `Max ${INPUT_CHAR_CAP} characters — this is small talk, not a novel 🙂`,
      );
      return;
    }
    setInputError(null);
    setInput("");

    const restore = await send(content);
    if (typeof restore === "string") setInput(restore);
  };

  const userCount = active.bubbles.filter((b) => b.role === "user").length;
  const showChips = config !== null && userCount === 0 && !busy;
  const overCounter = input.length > COUNTER_THRESHOLD;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-3xl flex-col">
      <ChatHeader personaName={config?.personaName ?? ""} />

      <main className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {config && (
          <MessageBubble
            bubble={{ id: "intro", role: "assistant", content: config.introMessage }}
          />
        )}
        {active.bubbles.map((bubble) => (
          <MessageBubble key={bubble.id} bubble={bubble} />
        ))}
        {phase === "waiting" && <TypingIndicator slow={slow} />}

        {showChips && (
          <div className="flex flex-wrap gap-2 pt-1">
            {config.suggestedQuestions.map((q) => (
              <button
                key={q}
                onClick={() => void handleSend(q)}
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
            void handleSend(input);
          }}
          className="flex items-end gap-1.5 rounded-2xl border border-border bg-card p-1.5 pl-3 shadow-sm transition-colors has-[textarea:focus-visible]:border-ring/60 has-[textarea:focus-visible]:ring-3 has-[textarea:focus-visible]:ring-ring/25"
        >
          <Textarea
            value={input}
            onChange={(e) => {
              setInput(e.target.value.slice(0, INPUT_CHAR_CAP));
              setInputError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend(input);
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
            disabled={busy || capReached || !input.trim()}
          >
            <ArrowUp />
            <span className="sr-only">Send</span>
          </Button>
        </form>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          {inputError ? (
            <p className="text-xs text-destructive">{inputError}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              AI clone of a real person — limited memory, may be wrong.
              Don&apos;t expect too much 🙂
            </p>
          )}
          {overCounter && (
            <p className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {input.length}/{INPUT_CHAR_CAP}
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}
