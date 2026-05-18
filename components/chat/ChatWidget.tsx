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
  brandColor?: string;
}

const SESSION_KEY_PREFIX = "pestdesk_lead_";

export function ChatWidget({
  companyId,
  companyName,
  aiName,
  aiGreeting,
  aiAvatarUrl,
  brandColor,
}: ChatWidgetProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const leadCreatingRef = useRef(false);

  const sessionKey = `${SESSION_KEY_PREFIX}${companyId}`;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // On mount: restore existing lead or just show greeting (no lead creation yet)
  useEffect(() => {
    const existingLeadId = sessionStorage.getItem(sessionKey);
    if (existingLeadId) {
      setLeadId(existingLeadId);
    }

    // Track widget impression
    fetch("/api/widget/impression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company_id: companyId }),
    }).catch(() => {});

    const greeting =
      aiGreeting ||
      `Hi! Welcome to ${companyName}. How can I help you today?`;

    setMessages([
      {
        role: "assistant",
        content: greeting,
        timestamp: formatTime(new Date()),
      },
    ]);
    setInitializing(false);
  }, [companyId, companyName, sessionKey, aiGreeting]);

  const ensureLead = useCallback(
    async (): Promise<string | null> => {
      const existing = sessionStorage.getItem(sessionKey);
      if (existing) return existing;

      if (leadCreatingRef.current) return null;
      leadCreatingRef.current = true;

      try {
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ company_id: companyId, channel: "chat" }),
        });

        if (!res.ok) throw new Error("Failed to create lead");

        const data = await res.json();
        setLeadId(data.id);
        sessionStorage.setItem(sessionKey, data.id);
        return data.id;
      } catch (err) {
        console.error("Lead creation error:", err);
        return null;
      } finally {
        leadCreatingRef.current = false;
      }
    },
    [companyId, sessionKey]
  );

  const handleSend = useCallback(
    async (content: string) => {
      if (loading) return;

      const userMessage: Message = {
        role: "user",
        content,
        timestamp: formatTime(new Date()),
      };

      setMessages((prev) => [...prev, userMessage]);
      setLoading(true);

      try {
        let currentLeadId = leadId;

        if (!currentLeadId) {
          currentLeadId = await ensureLead();
          if (!currentLeadId) throw new Error("Could not create lead");
        }

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            company_id: companyId,
            lead_id: currentLeadId,
            message: content,
          }),
        });

        if (!res.ok) throw new Error("Chat request failed");

        const data = await res.json();

        // Server may have replaced a stale lead_id with a new one
        if (data.lead_id && data.lead_id !== currentLeadId) {
          setLeadId(data.lead_id);
          sessionStorage.setItem(sessionKey, data.lead_id);
        }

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
    [leadId, loading, companyId, ensureLead]
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      {/* Header */}
      <div
        className={`flex items-center justify-between border-b px-4 py-3 ${brandColor ? "" : "bg-primary"}`}
        style={brandColor ? { background: brandColor } : undefined}
      >
        <h2 className={`text-sm font-semibold ${brandColor ? "text-white" : "text-primary-foreground"}`}>
          {companyName}
        </h2>
        <span className="flex size-2 rounded-full bg-green-400" aria-hidden="true" />
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 overflow-y-auto">
        <div className="flex flex-col gap-3 p-4" role="log" aria-live="polite" aria-label="Chat messages">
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
                brandColor={brandColor}
              />
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-muted-foreground" aria-live="polite">
              <div className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 motion-safe:animate-bounce rounded-full bg-muted-foreground [animation-delay:0ms]" />
                <span className="size-1.5 motion-safe:animate-bounce rounded-full bg-muted-foreground [animation-delay:150ms]" />
                <span className="size-1.5 motion-safe:animate-bounce rounded-full bg-muted-foreground [animation-delay:300ms]" />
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
          Powered by AI &middot; PestDesk
        </span>
      </div>
    </div>
  );
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
