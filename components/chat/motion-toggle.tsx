"use client";

import { useSyncExternalStore } from "react";
import {
  getMotionToggle,
  setMotionToggle,
  subscribeMotion,
  systemReducedMotion,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

// Read through useSyncExternalStore so the server render (motion on) and
// the saved setting don't cause a hydration mismatch.
function useMotionToggle(): boolean {
  return useSyncExternalStore(subscribeMotion, getMotionToggle, () => true);
}

function useSystemReduced(): boolean {
  return useSyncExternalStore(subscribeMotion, systemReducedMotion, () => false);
}

export function MotionToggle({ className }: { className?: string }) {
  const on = useMotionToggle();
  const systemReduced = useSystemReduced();

  // The system setting wins; the toggle can't turn motion back on over it.
  if (systemReduced) {
    return (
      <p
        className={cn(
          "shrink-0 font-mono text-[11px] text-muted-foreground/70",
          className,
        )}
      >
        motion off (system)
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setMotionToggle(!on)}
      className={cn(
        // Quiet on purpose: plain small text, no box. It still needs to be
        // here (moving content needs an on-page way to stop it), and it
        // keeps a 24px-high target.
        "h-6 w-fit shrink-0 rounded-[4px] px-1 font-mono text-[11px] text-muted-foreground/70 underline-offset-2 transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      motion: {on ? "on" : "off"}
    </button>
  );
}
