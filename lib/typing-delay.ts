// How long the "typing…" dots show before a bubble appears. Scales with the
// bubble's own length — a short "haha yeah" lands faster than a long
// explanation — with a little jitter so a reply doesn't tick like a
// metronome, clamped to 1–3 s: long enough to read as typing, short enough
// not to stall.
//
// Computed server-side (the route handlers send it as nextDelayMs) because
// the client doesn't have the next bubble's text yet — that's the point.
const FLOOR_MS = 1000;
const CEIL_MS = 3000;
const BASE_MS = 800;
const PER_CHAR_MS = 20;
const JITTER = 0.15;

export function typingDelayMs(
  text: string,
  random: () => number = Math.random,
): number {
  const base = BASE_MS + text.length * PER_CHAR_MS;
  const jittered = base * (1 + (random() * 2 - 1) * JITTER);
  return Math.round(Math.min(CEIL_MS, Math.max(FLOOR_MS, jittered)));
}
