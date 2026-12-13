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
      <p className={cn("font-mono text-[11px] text-muted-foreground", className)}>
        motion off (system setting)
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setMotionToggle(!on)}
      className={cn(
        "cut-sm cut-edge-sm w-fit border border-input px-2 [--edge:var(--t-line2)] py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        className,
      )}
    >
      motion: {on ? "on" : "off"}
    </button>
  );
}
