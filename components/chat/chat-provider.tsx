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

export const INPUT_CHAR_CAP = 500;
const SLOW_FIRST_TOKEN_MS = 8000;

const NETWORK_ERROR_MESSAGE =
  "Hmm, my server side is having a moment. Try again, or just contact the real me — top right corner.";
const OVER_CAP_MESSAGE = `Max ${INPUT_CHAR_CAP} characters — this is small talk, not a novel 🙂`;

type Phase = "idle" | "waiting" | "streaming";

export interface Conversation {
  id: string;
  title: string;
  bubbles: Bubble[];
  draft: string;
  phase: Phase;
  slow: boolean;
  inputError: string | null;
}

interface ChatContextValue {
  config: PublicConfig | null;
  conversations: Conversation[];
  activeId: string;
  active: Conversation;
  // Shared across every conversation on purpose: it mirrors the backend's
  // per-session rate limit, not anything conversation-specific.
  capReached: boolean;
  send: (text: string) => Promise<void>;
  newChat: () => void;
  selectChat: (id: string) => void;
  setDraft: (id: string, text: string) => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

function makeConversation(): Conversation {
  return {
    id: crypto.randomUUID(),
    title: "New chat",
    bubbles: [],
    draft: "",
    phase: "idle",
    slow: false,
    inputError: null,
  };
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
  const [capReached, setCapReached] = useState(false);

  // In-memory only, on purpose: a refresh starts a fresh session. Shared
  // across every conversation in this tab — "New chat" resets the visible
  // transcript, not the backend's per-session rate limit.
  const sessionId = useRef<string>("");
  // Read inside send()/newChat() via refs (kept in sync below) instead of
  // as useCallback dependencies, so they stay referentially stable —
  // otherwise every token appended to any conversation would recreate
  // them, and with them the whole context value, forcing every consumer
  // (sidebar included) to re-render on every streamed delta.
  const conversationsRef = useRef(conversations);
  const activeIdRef = useRef(activeId);
  const slowTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    sessionId.current = crypto.randomUUID();
    fetchConfig().then(setConfig).catch(console.error);
  }, []);

  useEffect(() => {
    const timers = slowTimers.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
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

  const setDraft = useCallback(
    (id: string, text: string) => {
      updateConversation(id, (conv) => ({
        ...conv,
        draft: text,
        inputError: null,
      }));
    },
    [updateConversation],
  );

  // Reuses an existing empty conversation instead of piling up duplicate
  // "New chat" entries — checked against every conversation, not just
  // whichever one happens to be active right now.
  const newChat = useCallback(() => {
    const existingEmpty = conversationsRef.current.find(
      (c) => c.bubbles.length === 0,
    );
    if (existingEmpty) {
      setActiveId(existingEmpty.id);
      return;
    }
    const conv = makeConversation();
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
  }, []);

  const selectChat = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  // Targets the conversation that was active when send() was called, by id
  // — not "whatever is active when the response finishes" — so switching
  // conversations mid-stream doesn't misfile the reply. Every piece of
  // per-request state (draft, phase, slow, inputError) lives on that same
  // conversation record, so an unrelated conversation is never blocked or
  // shown a stale error just because this one is streaming.
  const send = useCallback(
    async (text: string): Promise<void> => {
      const content = text.trim();
      const convId = activeIdRef.current;
      const target = conversationsRef.current.find((c) => c.id === convId);
      if (!target || !content || target.phase !== "idle" || capReached) {
        return;
      }

      if (content.length > INPUT_CHAR_CAP) {
        updateConversation(convId, (conv) => ({
          ...conv,
          draft: content,
          inputError: OVER_CAP_MESSAGE,
        }));
        return;
      }

      const history: ChatMessage[] = target.bubbles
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
        draft: "",
        inputError: null,
        phase: "waiting",
        slow: false,
      }));

      const clearSlowTimer = () => {
        const timer = slowTimers.current.get(convId);
        if (timer) {
          clearTimeout(timer);
          slowTimers.current.delete(convId);
        }
      };
      slowTimers.current.set(
        convId,
        setTimeout(() => {
          updateConversation(convId, (conv) => ({ ...conv, slow: true }));
        }, SLOW_FIRST_TOKEN_MS),
      );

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
            clearSlowTimer();
            updateConversation(convId, (conv) => ({
              ...conv,
              phase: "streaming",
            }));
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
          updateConversation(convId, (conv) => ({
            ...conv,
            draft: content,
            inputError: err.message,
          }));
        } else {
          appendAssistant(NETWORK_ERROR_MESSAGE, true);
        }
      } finally {
        clearSlowTimer();
        updateConversation(convId, (conv) => ({
          ...conv,
          slow: false,
          phase: "idle",
        }));
      }
    },
    [capReached, updateConversation],
  );

  const value = useMemo<ChatContextValue>(
    () => ({
      config,
      conversations,
      activeId,
      active,
      capReached,
      send,
      newChat,
      selectChat,
      setDraft,
    }),
    [
      config,
      conversations,
      activeId,
      active,
      capReached,
      send,
      newChat,
      selectChat,
      setDraft,
    ],
  );

  return (
    <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within a ChatProvider");
  return ctx;
}
