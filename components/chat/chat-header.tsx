"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

const OWNER_EMAIL = process.env.NEXT_PUBLIC_OWNER_EMAIL ?? "";
const OWNER_LINKEDIN = process.env.NEXT_PUBLIC_OWNER_LINKEDIN ?? "";

export function ChatHeader({ personaName }: { personaName: string }) {
  return (
    <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
      <div className="flex items-center gap-2 min-w-0">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-1 h-4" />
        <h1 className="truncate text-base font-semibold sm:text-lg">
          {personaName || "…"}
        </h1>
        <Badge variant="secondary" className="shrink-0">
          AI clone
        </Badge>
      </div>
      <Popover>
        <PopoverTrigger
          render={<Button variant="outline" size="sm" className="shrink-0" />}
        >
          Talk to the real me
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
