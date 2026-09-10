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

export class ChatRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export interface StreamCallbacks {
  onToken: (delta: string) => void;
  onDone: (capReached: boolean) => void;
  onError: (message: string) => void;
}

// POSTs the whole history and consumes the backend's SSE stream
// (`token` events with deltas, then `done`; `error` on provider failure).
export async function streamChat(
  sessionId: string,
  messages: ChatMessage[],
  callbacks: StreamCallbacks,
): Promise<void> {
  const res = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, messages }),
  });

  if (!res.ok) {
    let message = "Request failed.";
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // non-JSON error body — keep the generic message
    }
    throw new ChatRequestError(message, res.status);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new ChatRequestError("No response stream.", 0);

  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    // SSE frames are separated by a blank line.
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";
    for (const frame of frames) {
      handleFrame(frame, callbacks);
    }
  }
}

function handleFrame(frame: string, callbacks: StreamCallbacks): void {
  let event = "message";
  let data = "";
  for (const line of frame.split("\n")) {
    if (line.startsWith("event: ")) event = line.slice(7).trim();
    else if (line.startsWith("data: ")) data += line.slice(6);
  }
  if (!data) return;
  try {
    const parsed = JSON.parse(data) as {
      delta?: string;
      capReached?: boolean;
      message?: string;
    };
    if (event === "token" && parsed.delta) callbacks.onToken(parsed.delta);
    else if (event === "done") callbacks.onDone(parsed.capReached === true);
    else if (event === "error")
      callbacks.onError(parsed.message ?? "Something went wrong.");
  } catch {
    // ignore malformed frames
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
