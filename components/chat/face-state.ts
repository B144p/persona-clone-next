import type { Conversation } from "@/components/chat/chat-provider";

export type FaceState = "idle" | "thinking" | "talking" | "sorry";

// What the face shows, read straight from the chat's own state; the backend
// sends no emotion.
// - talking: a bubble is typing itself out;
// - thinking: a reply is on the way: waiting for the first bubble, or for
//   the next one between bubbles;
// - sorry: the last thing on screen is an error;
// - idle: otherwise.
export function faceState(conv: Conversation): FaceState {
  if (conv.revealId) return "talking";
  if (conv.phase !== "idle") return "thinking";
  if (conv.bubbles.at(-1)?.error) return "sorry";
  return "idle";
}

// The status line under the face says the same thing in words, for anyone
// who can't see the face or doesn't read it.
export function statusText(state: FaceState, slow: boolean): string {
  switch (state) {
    case "thinking":
      return slow ? "waking the server up" : "thinking";
    case "talking":
      return "talking";
    case "sorry":
      return "something broke";
    default:
      return "online";
  }
}
