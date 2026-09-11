import { nextStep } from "@/lib/bubble-step";

// Server-side only: the browser never calls Nest's /chat directly any more,
// because the full reply must stop here — only its first bubble goes back.
const API_URL =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:3001";

const BACKEND_DOWN_MESSAGE =
  "Hmm, my server side is having a moment. Try again, or just contact the real me — top right corner.";

// Proxies one chat turn to Nest and answers with the reply's first bubble,
// plus a sealed token for the rest (see lib/bubble-step.ts). The body is
// passed through untouched — Nest validates it, and owns the error
// messages for 400/429/502, which pass straight back to the client.
export async function POST(request: Request): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  // Nest rate-limits and hashes by client IP (extractIp reads the first
  // X-Forwarded-For entry). Without forwarding these, every visitor would
  // look like this server — one shared rate limit for the whole internet.
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) headers["x-forwarded-for"] = forwardedFor;
  const userAgent = request.headers.get("user-agent");
  if (userAgent) headers["user-agent"] = userAgent;

  let res: Response;
  try {
    res = await fetch(`${API_URL}/chat`, {
      method: "POST",
      headers,
      body: await request.text(),
    });
  } catch {
    return Response.json({ message: BACKEND_DOWN_MESSAGE }, { status: 502 });
  }

  if (!res.ok) {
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
  } catch {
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
    return Response.json({ message: BACKEND_DOWN_MESSAGE }, { status: 502 });
  }
  return Response.json({
    ...nextStep(messages),
    capReached: reply.capReached === true,
  });
}
