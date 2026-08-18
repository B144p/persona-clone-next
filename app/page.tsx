"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChatHeader } from "@/components/chat/chat-header";
import { MessageBubble, type Bubble } from "@/components/chat/message-bubble";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  ChatRequestError,
  fetchConfig,
  streamChat,
  type ChatMessage,
  type PublicConfig,
} from "@/lib/api";

const INPUT_CHAR_CAP = 1000;
const COUNTER_THRESHOLD = 800;
const SLOW_FIRST_TOKEN_MS = 8000;

const NETWORK_ERROR_MESSAGE =
  "Hmm, my server side is having a moment. Try again, or just contact the real me — top right corner.";

export default function ChatPage() {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "waiting" | "streaming">("idle");
  const [slow, setSlow] = useState(false);
  const [capReached, setCapReached] = useState(false);

  const sessionId = useRef<string>("");
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // In-memory only, on purpose: a refresh starts a fresh session.
    sessionId.current = crypto.randomUUID();
    fetchConfig().then(setConfig).catch(console.error);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [bubbles, phase]);

  const busy = phase !== "idle";
  const userCount = bubbles.filter((b) => b.role === "user").length;

  const send = useCallback(
    async (text: string) => {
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

      // Error bubbles are display-only; the real history is re-sent each time.
      const history: ChatMessage[] = bubbles
        .filter((b) => !b.error)
        .map(({ role, content }) => ({ role, content }));
      history.push({ role: "user", content });

      setBubbles((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "user", content },
      ]);
      setPhase("waiting");
      setSlow(false);
      slowTimer.current = setTimeout(() => setSlow(true), SLOW_FIRST_TOKEN_MS);

      // Tracks the id of the bubble this specific reply is streaming into,
      // so later tokens merge by identity rather than assuming "whatever is
      // last in the array" is this reply's bubble (it isn't, once a second
      // message exists).
      let assistantId: string | null = null;
      const appendAssistant = (delta: string, error = false) => {
        const targetId =
          !error && assistantId !== null ? assistantId : crypto.randomUUID();
        if (!error) assistantId = targetId;
        setBubbles((prev) => {
          if (!error && prev.some((b) => b.id === targetId)) {
            return prev.map((b) =>
              b.id === targetId ? { ...b, content: b.content + delta } : b,
            );
          }
          return [
            ...prev,
            { id: targetId, role: "assistant", content: delta, error },
          ];
        });
      };

      try {
        await streamChat(sessionId.current, history, {
          onToken: (delta) => {
            if (slowTimer.current) clearTimeout(slowTimer.current);
            setPhase("streaming");
            appendAssistant(delta);
          },
          onDone: (cap) => {
            if (cap) setCapReached(true);
          },
          onError: (message) => {
            appendAssistant(message, true);
          },
        });
      } catch (err) {
        if (err instanceof ChatRequestError && err.status === 429) {
          appendAssistant(err.message, true);
        } else if (err instanceof ChatRequestError && err.status === 400) {
          setInputError(err.message);
          setInput(content);
        } else {
          appendAssistant(NETWORK_ERROR_MESSAGE, true);
        }
      } finally {
        if (slowTimer.current) clearTimeout(slowTimer.current);
        setSlow(false);
        setPhase("idle");
      }
    },
    [bubbles, busy, capReached],
  );

  const showChips = config !== null && userCount === 0 && !busy;
  const overCounter = input.length > COUNTER_THRESHOLD;

  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col">
      <ChatHeader personaName={config?.personaName ?? ""} />

      <main className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {config && (
          <MessageBubble
            bubble={{ id: "intro", role: "assistant", content: config.introMessage }}
          />
        )}
        {bubbles.map((bubble) => (
          <MessageBubble key={bubble.id} bubble={bubble} />
        ))}
        {phase === "waiting" && <TypingIndicator slow={slow} />}

        {showChips && (
          <div className="flex flex-wrap gap-2 pt-1">
            {config.suggestedQuestions.map((q) => (
              <button
                key={q}
                onClick={() => void send(q)}
                className="rounded-full border bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
            void send(input);
          }}
          className="flex items-end gap-2"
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
                void send(input);
              }
            }}
            placeholder={
              capReached
                ? "Session limit reached — contact the real me 🙂"
                : "Ask me anything about him..."
            }
            disabled={busy || capReached}
            rows={1}
            className="max-h-32 min-h-10 flex-1 resize-none"
          />
          <Button type="submit" disabled={busy || capReached || !input.trim()}>
            Send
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
