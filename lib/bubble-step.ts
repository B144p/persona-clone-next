import "server-only";
import type { BubbleStep } from "@/lib/api";
import { sealBubbles } from "@/lib/bubble-token";
import { typingDelayMs } from "@/lib/typing-delay";

// Releases bubbles[0] and seals the rest. The client learns how many are
// left and how long to "type" before asking for the next one — so the next
// bubble's length leaks through its delay, but never its text.
export function nextStep(bubbles: string[]): BubbleStep {
  const [bubble, ...rest] = bubbles;
  if (rest.length === 0) return { bubble, remaining: 0 };
  return {
    bubble,
    remaining: rest.length,
    token: sealBubbles(rest),
    nextDelayMs: typingDelayMs(rest[0]),
  };
}
