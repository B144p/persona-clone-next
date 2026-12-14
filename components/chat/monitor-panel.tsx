"use client";

import { useChat } from "@/components/chat/chat-provider";
import { faceState, statusText } from "@/components/chat/face-state";
import { MotionToggle } from "@/components/chat/motion-toggle";
import { PixelFace } from "@/components/chat/pixel-face";
import { cn } from "@/lib/utils";

// The CRT box the pixel face lives in. Scanlines and vignette stay inside
// it (crt-screen), never over the transcript. `faceClassName` sizes the face.
export function FaceScreen({
  className,
  faceClassName,
}: {
  className?: string;
  faceClassName?: string;
}) {
  const { active } = useChat();
  return (
    <div className={cn("crt-screen grid place-items-center", className)}>
      <PixelFace state={faceState(active)} className={faceClassName} />
    </div>
  );
}

// One line of status text under the face, so the state is readable without
// looking at the face (and by screen readers).
export function StatusLine({ className }: { className?: string }) {
  const { active } = useChat();
  const state = faceState(active);
  return (
    <p
      role="status"
      className={cn(
        "flex items-center gap-2 font-mono text-xs",
        state === "sorry" ? "text-error" : "text-primary",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-2",
          state === "sorry"
            ? "bg-error shadow-[0_0_8px_var(--t-error)]"
            : "bg-primary shadow-[0_0_8px_var(--t-accent)]",
        )}
      />
      <span>
        {statusText(state, active.slow)}
        <span aria-hidden className="cursor-blink">
          _
        </span>
      </span>
    </p>
  );
}

export function MonitorPanel({
  variant,
}: {
  variant: "column" | "strip";
}) {
  const { config, active } = useChat();
  const messages = active.bubbles.filter((b) => b.role === "user").length;
  const personaName = config?.personaName || "…";

  const readout = (
    <dl className="grid grid-cols-[9ch_1fr] gap-x-2.5 gap-y-1.5 font-mono text-[11.5px] tracking-[0.05em] uppercase">
      <dt className="text-muted-foreground">Channel</dt>
      <dd className="truncate">{personaName} {"//"} ai clone</dd>
      <dt className="text-muted-foreground">Session</dt>
      <dd>
        {messages} {messages === 1 ? "message" : "messages"}
      </dd>
      <dt className="text-muted-foreground">Memory</dt>
      <dd>what he wrote down</dd>
    </dl>
  );

  return (
    <section
      aria-label="Monitor"
      className={cn(
        "cut cut-edge border bg-black/35 p-4",
        variant === "column"
          ? "flex flex-col gap-4"
          : "flex items-center gap-5",
      )}
    >
      <FaceScreen
        className={cn(
          variant === "column" ? "aspect-[4/3] w-full" : "h-28 w-36 shrink-0",
        )}
        faceClassName={variant === "column" ? "w-3/5" : "w-24"}
      />
      <div className="flex min-w-0 flex-col gap-3">
        {/* The toggle sits quietly at the end of the status line. */}
        <div className="flex items-center justify-between gap-3">
          <StatusLine />
          <MotionToggle />
        </div>
        {readout}
      </div>
    </section>
  );
}
