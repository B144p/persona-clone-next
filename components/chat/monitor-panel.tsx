"use client";

import { useChat } from "@/components/chat/chat-provider";
import { cn } from "@/lib/utils";

// The CRT box the pixel face lives in. Scanlines and vignette stay inside
// it (crt-screen), never over the transcript.
export function FaceScreen({ className }: { className?: string }) {
  return <div className={cn("crt-screen grid place-items-center", className)} />;
}

// One line of status text under the face, so the state is readable without
// looking at the face (and by screen readers).
export function StatusLine({ className }: { className?: string }) {
  return (
    <p
      role="status"
      className={cn(
        "flex items-center gap-2 font-mono text-xs text-muted-foreground",
        className,
      )}
    >
      <span aria-hidden className="size-2 bg-primary" />
      online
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
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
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
        "cut cut-edge border bg-panel p-4",
        variant === "column"
          ? "flex flex-col gap-4"
          : "flex items-center gap-5",
      )}
    >
      <FaceScreen
        className={cn(
          variant === "column" ? "aspect-[4/3] w-full" : "h-28 w-36 shrink-0",
        )}
      />
      <div className="flex min-w-0 flex-col gap-3">
        <StatusLine />
        {readout}
      </div>
    </section>
  );
}
