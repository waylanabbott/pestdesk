"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  avatarUrl?: string | null;
  avatarFallback?: string;
}

export function ChatMessage({
  role,
  content,
  timestamp,
  avatarUrl,
  avatarFallback = "A",
}: ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div
      className={cn(
        "flex w-full gap-2",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {!isUser && (
        <Avatar size="sm">
          {avatarUrl && <AvatarImage src={avatarUrl} alt="Agent" />}
          <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
            {avatarFallback}
          </AvatarFallback>
        </Avatar>
      )}

      <div
        className={cn(
          "flex max-w-[75%] flex-col gap-1",
          isUser ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "rounded-2xl px-3 py-2 text-sm leading-relaxed",
            isUser
              ? "bg-primary text-primary-foreground rounded-br-md"
              : "bg-muted text-foreground rounded-bl-md"
          )}
        >
          {content}
        </div>

        {timestamp && (
          <span className="px-1 text-[10px] text-muted-foreground">
            {timestamp}
          </span>
        )}
      </div>
    </div>
  );
}
