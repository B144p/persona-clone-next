export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// `message` is the server's own on-brand text when it sent one, or "" when
// the body carried none — callers substitute their own fallback for that.
// `ref` is the short id the backend wrote in its error log line, when the
// failure was on its side, so a visitor's report can be matched to it.
export class ChatRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly ref?: string,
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

// Longer than the route's own 50 s limit on Nest, so the route's on-brand
// 502 normally arrives first; this only catches a route that never answers
// (a cold or dead frontend server). The caller shows its network-error
// bubble either way.
const STEP_TIMEOUT_MS = 55_000;

async function postStep(path: string, body: unknown): Promise<BubbleStep> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(STEP_TIMEOUT_MS),
  });
  if (!res.ok) {
    let message = "";
    let ref: string | undefined;
    try {
      const parsed = (await res.json()) as { message?: string; ref?: string };
      if (parsed.message) message = parsed.message;
      if (typeof parsed.ref === "string") ref = parsed.ref;
    } catch {
      // non-JSON error body — leave it to the caller's fallback
    }
    throw new ChatRequestError(message, res.status, ref);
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
