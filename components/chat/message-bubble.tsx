import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

export interface Bubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
}

export function MessageBubble({ bubble }: { bubble: Bubble }) {
  const isUser = bubble.role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%]",
          isUser
            ? "rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm bg-muted",
          bubble.error && "border border-destructive/40",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{bubble.content}</p>
        ) : (
          <div className="prose-chat">
            <ReactMarkdown>{bubble.content}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}
