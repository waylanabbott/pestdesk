"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChatMessage } from "./ChatMessage";
import { ChatInput } from "./ChatInput";
import { Loader2 } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

interface ChatWidgetProps {
  companyId: string;
  companyName: string;
  aiName?: string;
  aiGreeting?: string;
  aiAvatarUrl?: string | null;
}

const SESSION_KEY_PREFIX = "pestdesk_lead_";

export function ChatWidget({
  companyId,
  companyName,
  aiName,
  aiGreeting,
  aiAvatarUrl,
}: ChatWidgetProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  const sessionKey = `${SESSION_KEY_PREFIX}${companyId}`;

  // Scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Initialize: create or restore lead
  useEffect(() => {
    async function init() {
      try {
        const existingLeadId = sessionStorage.getItem(sessionKey);

        if (existingLeadId) {
          setLeadId(existingLeadId);
        } else {
          const res = await fetch("/api/leads", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ company_id: companyId, channel: "chat" }),
          });

          if (!res.ok) throw new Error("Failed to create lead");

          const data = await res.json();
          setLeadId(data.id);
          sessionStorage.setItem(sessionKey, data.id);
        }

        setMessages([
          {
            role: "assistant",
            content: aiGreeting || `Hi! Welcome to ${companyName}. How can I help you today?`,
            timestamp: formatTime(new Date()),
          },
        ]);
      } catch (err) {
        console.error("Chat init error:", err);
        setMessages([
          {
            role: "assistant",
            content:
              "Sorry, we're having trouble connecting. Please try again later.",
          },
        ]);
      } finally {
        setInitializing(false);
      }
    }

    init();
  }, [companyId, companyName, sessionKey]);

  const handleSend = useCallback(
    async (content: string) => {
      if (!leadId || loading) return;

      const userMessage: Message = {
        role: "user",
        content,
        timestamp: formatTime(new Date()),
      };

      setMessages((prev) => [...prev, userMessage]);
      setLoading(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            company_id: companyId,
            lead_id: leadId,
            message: content,
          }),
        });

        if (!res.ok) throw new Error("Chat request failed");

        const data = await res.json();

        const assistantMessage: Message = {
          role: "assistant",
          content: data.response,
          timestamp: formatTime(new Date()),
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        console.error("Chat error:", err);
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "Sorry, something went wrong. Please try again in a moment.",
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [leadId, loading, companyId]
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b bg-primary px-4 py-3">
        <h2 className="text-sm font-semibold text-primary-foreground">
          {companyName}
        </h2>
        <span className="flex size-2 rounded-full bg-green-400" />
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 overflow-y-auto">
        <div className="flex flex-col gap-3 p-4">
          {initializing ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            messages.map((msg, i) => (
              <ChatMessage
                key={i}
                role={msg.role}
                content={msg.content}
                timestamp={msg.timestamp}
                avatarUrl={aiAvatarUrl}
                avatarFallback={aiName?.[0] ?? "A"}
              />
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <div className="flex gap-1">
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:0ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:150ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:300ms]" />
              </div>
              <span className="text-xs">Typing...</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Input */}
      <ChatInput onSend={handleSend} disabled={loading || initializing} />

      {/* Footer */}
      <div className="border-t px-4 py-1.5 text-center">
        <span className="text-[10px] text-muted-foreground">
          Powered by PestDesk
        </span>
      </div>
    </div>
  );
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
