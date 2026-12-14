"use client";

import { Menu } from "lucide-react";
import { FaceScreen, StatusLine } from "@/components/chat/monitor-panel";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const OWNER_EMAIL = process.env.NEXT_PUBLIC_OWNER_EMAIL ?? "";
const OWNER_LINKEDIN = process.env.NEXT_PUBLIC_OWNER_LINKEDIN ?? "";

// Top bar on tablet and desktop. On a phone it also carries a small face
// screen and the status line, since there is no monitor panel there.
export function ChatHeader({
  personaName,
  onOpenMenu,
}: {
  personaName: string;
  onOpenMenu: () => void;
}) {
  return (
    <header className="flex items-center justify-between gap-3 px-3 pt-3 pb-1 md:h-[60px] md:pb-0 md:px-[22px] md:pt-4">
      <div className="flex min-w-0 items-center gap-2 md:gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-1 shrink-0 lg:hidden"
          onClick={onOpenMenu}
        >
          <Menu />
          <span className="sr-only">Conversations</span>
        </Button>
        <FaceScreen
          className="h-[54px] w-[72px] shrink-0 [--screen-bezel:3px] [--screen-glow:14px] [--screen-radius:8px] md:hidden"
          faceClassName="w-12"
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <h1 className="truncate font-display text-xl leading-none text-primary [text-shadow:0_0_8px_rgb(102_255_153/0.5)] md:text-[30px]">
              {personaName || "…"}
            </h1>
            <span className="shrink-0 rounded-[4px] border border-input px-[7px] py-0.5 font-mono text-[10.5px] font-medium text-foreground uppercase">
              AI clone
            </span>
          </div>
          <StatusLine className="md:hidden" />
        </div>
      </div>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              size="sm"
              className="cut-sm shrink-0 rounded-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-accent"
            />
          }
        >
          <span className="md:hidden">Real me</span>
          <span className="hidden md:inline">Talk to the real me</span>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64">
          <p className="mb-2 text-sm text-muted-foreground">
            The real one actually replies:
          </p>
          <ul className="space-y-1 text-sm">
            {OWNER_EMAIL && (
              <li>
                <a
                  className="underline underline-offset-2"
                  href={`mailto:${OWNER_EMAIL}`}
                >
                  {OWNER_EMAIL}
                </a>
              </li>
            )}
            {OWNER_LINKEDIN && (
              <li>
                <a
                  className="underline underline-offset-2"
                  href={OWNER_LINKEDIN}
                  target="_blank"
                  rel="noreferrer"
                >
                  LinkedIn profile
                </a>
              </li>
            )}
          </ul>
        </PopoverContent>
      </Popover>
    </header>
  );
}
