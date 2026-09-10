const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export interface PublicConfig {
  personaName: string;
  introMessage: string;
  suggestedQuestions: string[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function fetchConfig(): Promise<PublicConfig> {
  const res = await fetch(`${API_URL}/config`);
  if (!res.ok) throw new Error(`config failed: ${res.status}`);
  return (await res.json()) as PublicConfig;
}

// `message` is the server's own on-brand text when it sent one, or "" when
// the body carried none — callers substitute their own fallback for that.
export class ChatRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

// One step of revealing a reply, as the app/api/chat route handlers hand it
// out: a single bubble, how many are still hidden, and — while any are —
// the opaque token that releases the next one plus how long to show
// "typing…" before asking for it.
export interface BubbleStep {
  bubble: string;
  remaining: number;
  token?: string;
  nextDelayMs?: number;
  capReached?: boolean;
}

async function postStep(path: string, body: unknown): Promise<BubbleStep> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let message = "";
    try {
      const parsed = (await res.json()) as { message?: string };
      if (parsed.message) message = parsed.message;
    } catch {
      // non-JSON error body — leave it to the caller's fallback
    }
    throw new ChatRequestError(message, res.status);
  }
  return (await res.json()) as BubbleStep;
}

// Sends the history and resolves with the reply's first bubble. Goes
// through this app's own route handler rather than Nest directly, so the
// rest of the reply never reaches the browser early.
export function startReply(
  sessionId: string,
  messages: ChatMessage[],
): Promise<BubbleStep> {
  return postStep("/api/chat", { sessionId, messages });
}

export function nextBubble(token: string): Promise<BubbleStep> {
  return postStep("/api/chat/next", { token });
}
