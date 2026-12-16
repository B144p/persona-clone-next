import { API_URL, proxyAuthHeaders } from "@/lib/backend";
import { nextStep } from "@/lib/bubble-step";

// Server-side only: the browser never calls Nest's /chat directly any more,
// because the full reply must stop here — only its first bubble goes back.

const BACKEND_DOWN_MESSAGE =
  "Hmm, my server side is having a moment. Try again, or just contact the real me — top right corner.";

// Past Nest's own worst case, so its on-brand 502 arrives first: with every
// provider down it answers after ~43 s (query rewrite 2.5 s, embeddings
// ~10 s, then the 30 s reply deadline). Never retried: a second POST would
// answer and log the visitor's message twice.
const BACKEND_TIMEOUT_MS = 50_000;

const VISITOR_IP_HEADER = "x-visitor-ip";

// The visitor's IP as Vercel reports it. May be missing in next dev.
function visitorIp(request: Request): string | undefined {
  const raw =
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-forwarded-for");
  const first = raw?.split(",")[0]?.trim();
  return first || undefined;
}

// Why the call to Nest failed, for the server log.
function reason(err: unknown): string {
  if (err instanceof DOMException && err.name === "TimeoutError") {
    return `timeout after ${BACKEND_TIMEOUT_MS} ms`;
  }
  if (err instanceof Error) {
    const cause = (err as { cause?: unknown }).cause;
    return cause instanceof Error
      ? `connection: ${cause.message}`
      : err.message;
  }
  return String(err);
}

// Proxies one chat turn to Nest and answers with the reply's first bubble,
// plus a sealed token for the rest (see lib/bubble-step.ts). The body is
// passed through untouched — Nest validates it, and owns the error
// messages for 400/429/502, which pass straight back to the client.
export async function POST(request: Request): Promise<Response> {
  let auth: Record<string, string>;
  try {
    auth = proxyAuthHeaders();
  } catch (err) {
    console.error(`[chat proxy] not configured: ${reason(err)}`);
    return Response.json({ message: BACKEND_DOWN_MESSAGE }, { status: 502 });
  }
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...auth,
  };
  const ip = visitorIp(request);
  if (ip) headers[VISITOR_IP_HEADER] = ip;
  const userAgent = request.headers.get("user-agent");
  if (userAgent) headers["user-agent"] = userAgent;

  let res: Response;
  const started = Date.now();
  try {
    res = await fetch(`${API_URL}/chat`, {
      method: "POST",
      headers,
      body: await request.text(),
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
  } catch (err) {
    console.error(
      `[chat proxy] backend call failed after ${Date.now() - started} ms: ${reason(err)}`,
    );
    return Response.json({ message: BACKEND_DOWN_MESSAGE }, { status: 502 });
  }

  if (res.status === 403) {
    // Nest refused the proxy secret: the two apps have different
    // PROXY_SECRET values. Our config, not the visitor's fault.
    console.error(
      "[chat proxy] backend refused the proxy secret (403): PROXY_SECRET differs between the apps",
    );
    return Response.json({ message: BACKEND_DOWN_MESSAGE }, { status: 502 });
  }

  if (!res.ok) {
    // 4xx is the visitor's side (rate limit, too long); 5xx is ours.
    if (res.status >= 500) {
      console.error(
        `[chat proxy] backend answered ${res.status} after ${Date.now() - started} ms`,
      );
    }
    return new Response(await res.text(), {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
      },
    });
  }

  let reply: { messages?: unknown; capReached?: unknown };
  try {
    reply = (await res.json()) as { messages?: unknown; capReached?: unknown };
  } catch (err) {
    console.error(`[chat proxy] backend sent bad JSON: ${reason(err)}`);
    // Nest answered 200 with a body that isn't valid JSON — a proxy hiccup
    // or truncated response. Same on-brand fallback as every other failure
    // path here, rather than an uncaught SyntaxError turning into Next's
    // generic 500.
    return Response.json({ message: BACKEND_DOWN_MESSAGE }, { status: 502 });
  }
  const messages = reply.messages;
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    !messages.every((m): m is string => typeof m === "string")
  ) {
    console.error("[chat proxy] backend reply has no messages array");
    return Response.json({ message: BACKEND_DOWN_MESSAGE }, { status: 502 });
  }
  return Response.json({
    ...nextStep(messages),
    capReached: reply.capReached === true,
  });
}
