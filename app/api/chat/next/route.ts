import { nextStep } from "@/lib/bubble-step";
import { openBubbles } from "@/lib/bubble-token";

const LOST_REPLY_MESSAGE =
  "Oops, I lost my train of thought there 😅 Ask me again?";

// Trades a sealed token for the reply's next bubble (and a fresh token for
// whatever is still left). Stateless: everything needed is inside the
// token, so any server instance can answer. Malformed, tampered and
// expired tokens all get the same 410 — the reply is gone either way.
export async function POST(request: Request): Promise<Response> {
  let token: unknown;
  try {
    ({ token } = (await request.json()) as { token?: unknown });
  } catch {
    token = undefined;
  }
  const bubbles = typeof token === "string" ? openBubbles(token) : null;
  if (!bubbles || bubbles.length === 0) {
    return Response.json({ message: LOST_REPLY_MESSAGE }, { status: 410 });
  }
  return Response.json(nextStep(bubbles));
}
