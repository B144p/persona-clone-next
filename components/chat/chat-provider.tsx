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
import { revealDuration } from "./use-typewriter";
import { useConfig, type PublicConfig } from "@/features/config/client";
import {
  ChatRequestError,
  nextBubble,
  startReply,
  type BubbleStep,
  type ChatMessage,
} from "@/lib/api";

export const INPUT_CHAR_CAP = 500;
const SLOW_REPLY_MS = 8000;

const NETWORK_ERROR_MESSAGE =
  "Hmm, my server side is having a moment. Try again, or just contact the real me — top right corner.";
const OVER_CAP_MESSAGE = `Max ${INPUT_CHAR_CAP} characters — this is small talk, not a novel.`;

// waiting: request sent, nothing back yet (the model is still thinking).
// typing: at least one bubble shown, the next one's "typing…" delay is
// running. The composer stays locked through both — a reply finishes
// revealing before the visitor can send again.
type Phase = "idle" | "waiting" | "typing";

export interface Conversation {
  id: string;
  title: string;
  bubbles: Bubble[];
  draft: string;
  phase: Phase;
  slow: boolean;
  inputError: string | null;
  // The assistant bubble that is typing itself out on screen right now, if
  // any. Only the newest bubble types; everything else shows in full.
  revealId: string | null;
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
  retry: (convId: string) => Promise<void>;
  newChat: () => void;
  selectChat: (id: string) => void;
  setDraft: (id: string, text: string) => void;
  // Called when a bubble has finished typing out.
  finishReveal: (convId: string, bubbleId: string) => void;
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
    revealId: null,
  };
}

function titleFrom(content: string): string {
  const trimmed = content.trim().replace(/\s+/g, " ");
  return trimmed.length > 40 ? `${trimmed.slice(0, 40)}…` : trimmed;
}

// A reply's bubbles go back to the backend as one assistant message, joined
// the same way Nest logs them — so the next prompt sees each reply as one
// turn, and the DB log and the prompt agree on what was said.
function toHistory(bubbles: Bubble[]): ChatMessage[] {
  const history: ChatMessage[] = [];
  let lastReplyId: string | undefined;
  for (const b of bubbles) {
    if (b.error) continue;
    const prev = history[history.length - 1];
    if (b.role === "assistant" && b.replyId && b.replyId === lastReplyId) {
      prev.content += `\n\n${b.content}`;
    } else {
      history.push({ role: b.role, content: b.content });
    }
    lastReplyId = b.role === "assistant" ? b.replyId : undefined;
  }
  return history;
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { data } = useConfig();
  const config = data ?? null;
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
  // otherwise every bubble appended to any conversation would recreate
  // them, and with them the whole context value, forcing every consumer
  // (sidebar included) to re-render on every revealed bubble.
  const conversationsRef = useRef(conversations);
  const activeIdRef = useRef(activeId);
  const slowTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Conversations with a request on the way. Set synchronously, before any
  // await: `phase` only reaches conversationsRef after the next render, so a
  // double click could otherwise pass the idle check twice.
  const inFlight = useRef(new Set<string>());

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    sessionId.current = crypto.randomUUID();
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
  // Switches the active conversation. One you leave mid-reveal shows its
  // bubble in full when you come back, instead of typing it out again.
  const switchTo = useCallback(
    (id: string) => {
      const leaving = activeIdRef.current;
      if (leaving !== id) {
        updateConversation(leaving, (conv) => ({ ...conv, revealId: null }));
      }
      // Set now, not after the next render, so a second switch before then
      // knows which conversation it is leaving.
      activeIdRef.current = id;
      setActiveId(id);
    },
    [updateConversation],
  );

  const newChat = useCallback(() => {
    const existingEmpty = conversationsRef.current.find(
      (c) => c.bubbles.length === 0,
    );
    if (existingEmpty) {
      switchTo(existingEmpty.id);
      return;
    }
    const conv = makeConversation();
    setConversations((prev) => [conv, ...prev]);
    switchTo(conv.id);
  }, [switchTo]);

  const selectChat = switchTo;

  const finishReveal = useCallback(
    (convId: string, bubbleId: string) => {
      updateConversation(convId, (conv) =>
        conv.revealId === bubbleId ? { ...conv, revealId: null } : conv,
      );
    },
    [updateConversation],
  );

  // Requests a reply to `history` (whose last entry is the user's message)
  // and reveals it in conversation `convId`. Shared by send() and retry():
  // the user bubble is already in the transcript when this runs.
  //
  // Targets the conversation by id — not "whatever is active when the reply
  // finishes" — so switching conversations mid-reveal doesn't misfile the
  // reply; its remaining bubbles keep arriving in the conversation they
  // belong to. Every piece of per-request state (draft, phase, slow,
  // inputError) lives on that same conversation record, so an unrelated
  // conversation is never blocked or shown a stale error just because this
  // one is replying.
  const runReply = useCallback(
    async (
      convId: string,
      history: ChatMessage[],
      userBubbleId: string,
    ): Promise<void> => {
      const content = history[history.length - 1].content;
      inFlight.current.add(convId);
      updateConversation(convId, (conv) => ({
        ...conv,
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
        }, SLOW_REPLY_MS),
      );

      // Every bubble of this reply shares one replyId, which is how
      // toHistory folds them back into a single turn next time.
      const replyId = crypto.randomUUID();
      const appendAssistant = (text: string) => {
        const id = crypto.randomUUID();
        updateConversation(convId, (conv) => ({
          ...conv,
          bubbles: [
            ...conv.bubbles,
            { id, replyId, role: "assistant", content: text },
          ],
          // Types out only in the conversation on screen. One that arrives
          // while the visitor is elsewhere is just there in full on return.
          revealId: convId === activeIdRef.current ? id : null,
        }));
      };
      // `retryable`: sending the same message again could help. Only before
      // any bubble of the reply arrived — after that, the history already
      // ends with the reply's first bubbles, not the user's message.
      const appendError = (text: string, retryable: boolean, ref?: string) => {
        updateConversation(convId, (conv) => ({
          ...conv,
          bubbles: [
            ...conv.bubbles,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              content: text,
              error: true,
              errorRef: ref,
              retryable,
            },
          ],
        }));
      };

      let started = false;
      try {
        // The first bubble shows the moment it arrives — the model call
        // behind it was already the pause. Each later bubble waits out its
        // own typing delay, and is only fetched once that delay is over,
        // so the visitor can't read ahead of what's on screen.
        let step: BubbleStep = await startReply(sessionId.current, history);
        started = true;
        clearSlowTimer();
        if (step.capReached) setCapReached(true);
        appendAssistant(step.bubble);
        while (step.token) {
          updateConversation(convId, (conv) => ({
            ...conv,
            phase: "typing",
            slow: false,
          }));
          // The bubble on screen types out first; the server's typing
          // delay for the next one only starts after that.
          await sleep(revealDuration(step.bubble) + (step.nextDelayMs ?? 0));
          step = await nextBubble(step.token);
          appendAssistant(step.bubble);
        }
      } catch (err) {
        if (err instanceof ChatRequestError && err.status === 400) {
          // The backend never accepted this message, so it doesn't belong
          // in the transcript — pull the user bubble back out along with
          // restoring it to the draft, or a resend would duplicate it. A
          // draft typed since (possible on a retry) is kept, not replaced.
          updateConversation(convId, (conv) => ({
            ...conv,
            bubbles: conv.bubbles.filter((b) => b.id !== userBubbleId),
            draft: conv.draft || content,
            inputError: err.message || NETWORK_ERROR_MESSAGE,
          }));
        } else if (err instanceof ChatRequestError) {
          // 429 rate limits, 5xx failures and 410 lost replies all carry
          // the server's own on-brand message. A 429 says when to come
          // back; retrying it right away only hits the limit again.
          appendError(
            err.message || NETWORK_ERROR_MESSAGE,
            !started && err.status >= 500,
            err.ref,
          );
        } else {
          appendError(NETWORK_ERROR_MESSAGE, !started);
        }
      } finally {
        clearSlowTimer();
        inFlight.current.delete(convId);
        updateConversation(convId, (conv) => ({
          ...conv,
          slow: false,
          phase: "idle",
        }));
      }
    },
    [updateConversation],
  );

  const send = useCallback(
    async (text: string): Promise<void> => {
      const content = text.trim();
      const convId = activeIdRef.current;
      const target = conversationsRef.current.find((c) => c.id === convId);
      if (
        !target ||
        !content ||
        target.phase !== "idle" ||
        inFlight.current.has(convId) ||
        capReached
      ) {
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

      const history = toHistory(target.bubbles);
      history.push({ role: "user", content });

      // Tracked so a 400 can remove exactly this bubble (see runReply).
      const userBubbleId = crypto.randomUUID();
      updateConversation(convId, (conv) => ({
        ...conv,
        title: conv.bubbles.length === 0 ? titleFrom(content) : conv.title,
        bubbles: [
          ...conv.bubbles,
          { id: userBubbleId, role: "user", content },
        ],
        draft: "",
        inputError: null,
      }));
      await runReply(convId, history, userBubbleId);
    },
    [capReached, runReply, updateConversation],
  );

  // Sends the message before a failed reply again: drops the error bubble
  // and asks for a reply to the same history, without a second copy of the
  // user's bubble. Only for a retryable error that is the last bubble.
  const retry = useCallback(
    async (convId: string): Promise<void> => {
      const target = conversationsRef.current.find((c) => c.id === convId);
      const last = target?.bubbles[target.bubbles.length - 1];
      const userBubble = target?.bubbles[target.bubbles.length - 2];
      if (
        !target ||
        target.phase !== "idle" ||
        inFlight.current.has(convId) ||
        capReached ||
        !last?.error ||
        !last.retryable ||
        userBubble?.role !== "user"
      ) {
        return;
      }
      const bubbles = target.bubbles.slice(0, -1);
      updateConversation(convId, (conv) => ({
        ...conv,
        bubbles: conv.bubbles.filter((b) => b.id !== last.id),
      }));
      await runReply(convId, toHistory(bubbles), userBubble.id);
    },
    [capReached, runReply, updateConversation],
  );

  const value = useMemo<ChatContextValue>(
    () => ({
      config,
      conversations,
      activeId,
      active,
      capReached,
      send,
      retry,
      newChat,
      selectChat,
      setDraft,
      finishReveal,
    }),
    [
      config,
      conversations,
      activeId,
      active,
      capReached,
      send,
      retry,
      newChat,
      selectChat,
      setDraft,
      finishReveal,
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
