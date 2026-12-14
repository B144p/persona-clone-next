"use client";

import { useEffect, useState } from "react";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatPanel } from "@/components/chat/chat-panel";
import { useChat } from "@/components/chat/chat-provider";
import { MonitorPanel } from "@/components/chat/monitor-panel";
import { MotionToggle } from "@/components/chat/motion-toggle";
import { Recents } from "@/components/chat/recents";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getMotionToggle } from "@/lib/motion";

// The desk: a top bar, then
// - lg (≥1024): a 320px column with the monitor and recents, transcript right;
// - md (768–1023): the monitor as a strip above the transcript;
// - phone: just the transcript (the header carries a small face).
// Below lg, recents open in a sheet from the menu button.
export function ChatShell() {
  const { config } = useChat();
  const [menuOpen, setMenuOpen] = useState(false);

  // Apply a saved "motion off" to <html> on load, before any toggle is on
  // screen (a phone only shows one inside the sheet).
  useEffect(() => {
    getMotionToggle();
  }, []);

  return (
    <div className="flex h-dvh flex-col">
      <ChatHeader
        personaName={config?.personaName ?? ""}
        onOpenMenu={() => setMenuOpen(true)}
      />

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 p-2 md:p-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="hidden min-h-0 flex-col gap-4 overflow-y-auto lg:flex">
          <MonitorPanel variant="column" />
          <section className="cut cut-edge min-h-0 flex-1 overflow-y-auto border bg-black/35 p-4">
            <Recents />
          </section>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          <div className="hidden md:block lg:hidden">
            <MonitorPanel variant="strip" />
          </div>
          <div className="cut cut-edge flex min-h-0 flex-1 flex-col border bg-black/35">
            <ChatPanel />
          </div>
        </div>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 border-line">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl tracking-wide text-primary">
              Conversations
            </SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-4">
            <Recents onPick={() => setMenuOpen(false)} />
          </div>
          <MotionToggle className="mx-4 mt-auto mb-4" />
        </SheetContent>
      </Sheet>
    </div>
  );
}
