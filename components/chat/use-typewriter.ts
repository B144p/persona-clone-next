import { useEffect, useRef, useState } from "react";
import { motionAllowed } from "@/lib/motion";

const CHARS_PER_SECOND = 60;
// Long bubbles speed up so no reveal takes longer than this.
const MAX_REVEAL_MS = 1200;

// How long `text` takes to type out, or 0 when motion is off. The chat
// waits this out before the next bubble's typing delay starts, so a reveal
// is never cut short by the bubble after it.
export function revealDuration(text: string): number {
  if (!motionAllowed()) return 0;
  return Math.min((text.length / CHARS_PER_SECOND) * 1000, MAX_REVEAL_MS);
}

// Types `text` out on the client. Bubbles still arrive whole from the
// backend; this only paces how they appear.
//
// Returns the part typed so far while `active`, or null when there is
// nothing to type (not active, finished, or motion is off), meaning: show
// the full text. Calls `onDone` once the text is all out.
export function useTypewriter(
  text: string,
  active: boolean,
  onDone: () => void,
): string | null {
  const [shown, setShown] = useState<number | null>(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    if (!active) return;
    let frame = 0;

    if (!motionAllowed()) {
      frame = requestAnimationFrame(() => onDoneRef.current());
      return () => cancelAnimationFrame(frame);
    }

    const duration = revealDuration(text);
    // Timed from the first frame's own timestamp: a frame's time can be
    // earlier than performance.now() read here, which would make progress
    // negative and slice() show nearly the whole text for a frame.
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      // An empty bubble has nothing to type: done on the first frame.
      const progress =
        duration > 0 ? Math.min((now - start) / duration, 1) : 1;
      if (progress >= 1) {
        setShown(null);
        onDoneRef.current();
        return;
      }
      setShown(Math.floor(text.length * progress));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, active]);

  if (!active || shown === null) return active && motionAllowed() ? "" : null;
  return text.slice(0, shown);
}
