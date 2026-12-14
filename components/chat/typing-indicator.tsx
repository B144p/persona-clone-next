// "About to type": a block cursor where the next bubble will appear.
export function TypingIndicator({ slow }: { slow: boolean }) {
  return (
    <div className="flex justify-start">
      <div className="flex items-center gap-3 rounded-[12px_12px_12px_3px] border bg-panel2 px-[13px] py-3">
        <span aria-hidden className="cursor-blink h-4 w-2 bg-primary" />
        <span className="sr-only">Typing</span>
        {slow && (
          <span className="font-mono text-xs text-muted-foreground">
            Waking the server up, give it a sec...
          </span>
        )}
      </div>
    </div>
  );
}
