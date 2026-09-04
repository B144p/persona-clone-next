"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Bubble } from "./message-bubble";
import {
  ChatRequestError,
  fetchConfig,
  streamChat,
  type ChatMessage,
  type PublicConfig,
} from "@/lib/api";

export const INPUT_CHAR_CAP = 1000;
const SLOW_FIRST_TOKEN_MS = 8000;

const NETWORK_ERROR_MESSAGE =
  "Hmm, my server side is having a moment. Try again, or just contact the real me — top right corner.";

export interface Conversation {
  id: string;
  title: string;
  bubbles: Bubble[];
}

type Phase = "idle" | "waiting" | "streaming";

interface ChatContextValue {
  config: PublicConfig | null;
  conversations: Conversation[];
  activeId: string;
  active: Conversation;
  phase: Phase;
  slow: boolean;
  capReached: boolean;
  inputError: string | null;
  setInputError: (message: string | null) => void;
  /** Resolves to the text to restore into the composer on a 400, otherwise void. */
  send: (text: string) => Promise<string | void>;
  newChat: () => void;
  selectChat: (id: string) => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

function makeConversation(): Conversation {
  return { id: crypto.randomUUID(), title: "New chat", bubbles: [] };
}

function titleFrom(content: string): string {
  const trimmed = content.trim().replace(/\s+/g, " ");
  return trimmed.length > 40 ? `${trimmed.slice(0, 40)}…` : trimmed;
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>(() => [
    makeConversation(),
  ]);
  const [activeId, setActiveId] = useState(() => conversations[0].id);
  const [phase, setPhase] = useState<Phase>("idle");
  const [slow, setSlow] = useState(false);
  const [capReached, setCapReached] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  // In-memory only, on purpose: a refresh starts a fresh session. Shared
  // across every conversation in this tab — "New chat" resets the visible
  // transcript, not the backend's per-session rate limit.
  const sessionId = useRef<string>("");
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIdRef = useRef(activeId);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    sessionId.current = crypto.randomUUID();
    fetchConfig().then(setConfig).catch(console.error);
  }, []);

  const updateConversation = useCallback(
    (id: string, updater: (conv: Conversation) => Conversation) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? updater(c) : c)),
      );
    },
    [],
  );

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0],
    [conversations, activeId],
  );

  const newChat = useCallback(() => {
    if (active.bubbles.length === 0) return;
    const conv = makeConversation();
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
  }, [active]);

  const selectChat = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  // Targets the conversation that was active when send() was called, by id
  // — not "whatever is active when the response finishes" — so switching
  // conversations mid-stream doesn't misfile the reply.
  const send = useCallback(
    async (text: string): Promise<string | void> => {
      const content = text.trim();
      if (!content || phase !== "idle" || capReached) return;

      const convId = activeIdRef.current;
      setInputError(null);

      const target = conversations.find((c) => c.id === convId);
      const history: ChatMessage[] = (target?.bubbles ?? [])
        .filter((b) => !b.error)
        .map(({ role, content }) => ({ role, content }));
      history.push({ role: "user", content });

      updateConversation(convId, (conv) => ({
        ...conv,
        title: conv.bubbles.length === 0 ? titleFrom(content) : conv.title,
        bubbles: [
          ...conv.bubbles,
          { id: crypto.randomUUID(), role: "user", content },
        ],
      }));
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
        updateConversation(convId, (conv) => {
          if (!error && conv.bubbles.some((b) => b.id === targetId)) {
            return {
              ...conv,
              bubbles: conv.bubbles.map((b) =>
                b.id === targetId ? { ...b, content: b.content + delta } : b,
              ),
            };
          }
          return {
            ...conv,
            bubbles: [
              ...conv.bubbles,
              { id: targetId, role: "assistant", content: delta, error },
            ],
          };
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
          return content;
        } else {
          appendAssistant(NETWORK_ERROR_MESSAGE, true);
        }
      } finally {
        if (slowTimer.current) clearTimeout(slowTimer.current);
        setSlow(false);
        setPhase("idle");
      }
    },
    [phase, capReached, conversations, updateConversation],
  );

  const value: ChatContextValue = {
    config,
    conversations,
    activeId,
    active,
    phase,
    slow,
    capReached,
    inputError,
    setInputError,
    send,
    newChat,
    selectChat,
  };

  return (
    <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within a ChatProvider");
  return ctx;
}
