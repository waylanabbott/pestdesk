"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import {
  User,
  Phone,
  Mail,
  MapPin,
  Bug,
  AlertTriangle,
  DollarSign,
  CalendarDays,
  Clock,
  Repeat,
  Sparkles,
  FileText,
  Send,
  Loader2,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { LeadStatusBadge } from "./LeadStatusBadge";
import type { Lead } from "./LeadCard";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface AppointmentRecord {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  is_recurring: boolean;
  recurring_interval: string | null;
  auto_scheduled: boolean;
  service_id: string | null;
  address: string;
}

interface LeadDetailProps {
  lead: Lead;
  messages: Message[];
  appointments?: AppointmentRecord[];
}

const STATUSES = [
  { value: "new", label: "New" },
  { value: "qualified", label: "Qualified" },
  { value: "quoted", label: "Quoted" },
  { value: "sales_call", label: "Sales Call" },
  { value: "booked", label: "Booked" },
  { value: "handed_off", label: "Handed Off" },
  { value: "lost", label: "Lost" },
];

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-2 text-sm">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

export function LeadDetail({ lead, messages, appointments }: LeadDetailProps) {
  const [status, setStatus] = useState(lead.status);
  const [updating, setUpdating] = useState(false);
  const [sendingContract, setSendingContract] = useState(false);
  const [contractResult, setContractResult] = useState<{
    sent: boolean;
    method?: string;
    template?: string;
    error?: string;
  } | null>(null);

  const handleStatusChange = useCallback(
    async (newStatus: string | null) => {
      if (!newStatus) return;
      setUpdating(true);
      try {
        const res = await fetch(`/api/leads/${lead.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        if (!res.ok) throw new Error("Failed to update status");
        setStatus(newStatus);
      } catch (err) {
        console.error("Status update error:", err);
      } finally {
        setUpdating(false);
      }
    },
    [lead.id]
  );

  async function handleSendContract() {
    setSendingContract(true);
    setContractResult(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/send-contract`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok) {
        setContractResult({ sent: true, method: data.method, template: data.template });
      } else {
        setContractResult({ sent: false, error: data.error });
      }
    } catch {
      setContractResult({ sent: false, error: "Failed to send" });
    } finally {
      setSendingContract(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/leads" className="hover:text-foreground transition-colors">Leads</Link>
        <ChevronRight className="size-3.5" />
        <span className="font-medium text-foreground">{lead.homeowner_name || "Lead"}</span>
      </nav>

      {/* Lead Info */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              {lead.homeowner_name || "Unknown Lead"}
              <LeadStatusBadge status={status} />
            </CardTitle>

            <Select
              value={status}
              onValueChange={handleStatusChange}
              disabled={updating}
            >
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Change status">
                  {STATUSES.find((s) => s.value === status)?.label ?? status}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2">
            <InfoRow icon={User} label="Name" value={lead.homeowner_name} />
            <InfoRow icon={Phone} label="Phone" value={lead.homeowner_phone} />
            <InfoRow icon={Mail} label="Email" value={lead.homeowner_email} />
            <InfoRow icon={MapPin} label="Address" value={lead.address} />
            <InfoRow icon={Bug} label="Pest" value={lead.pest_type} />
            <InfoRow
              icon={AlertTriangle}
              label="Severity"
              value={lead.severity}
            />
            <InfoRow
              icon={DollarSign}
              label="Quoted"
              value={
                lead.quoted_price != null ? `$${lead.quoted_price}` : null
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Booking Info */}
      {lead.booked_at && (
        <Card>
          <CardHeader>
            <CardTitle>Booking</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-2">
              <InfoRow
                icon={CalendarDays}
                label="Booked"
                value={new Date(lead.booked_at).toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Send Contract */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="size-4" />
              Service Agreement
            </CardTitle>
            {contractResult?.sent ? (
              <Badge className="bg-green-100 text-green-800 gap-1">
                <CheckCircle2 className="size-3" />
                Sent via {contractResult.method}
              </Badge>
            ) : (
              <Button
                size="sm"
                onClick={handleSendContract}
                disabled={sendingContract}
              >
                {sendingContract ? (
                  <Loader2 className="mr-1.5 size-3 animate-spin" />
                ) : (
                  <Send className="mr-1.5 size-3" />
                )}
                Send Contract
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {contractResult?.error ? (
            <p className="text-sm text-red-600">{contractResult.error}</p>
          ) : contractResult?.sent ? (
            <p className="text-sm text-muted-foreground">
              {contractResult.template && (
                <span className="font-medium text-foreground">{contractResult.template}</span>
              )}{" "}
              sent for signature
              {contractResult.method === "sms"
                ? " via text message"
                : contractResult.method === "email"
                  ? " via email"
                  : " via text and email"}
              . You&apos;ll see the signed agreement in the customer&apos;s profile.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Send your default contract template for this lead to review and
              sign electronically
              {lead.homeowner_phone ? " via text" : ""}
              {lead.homeowner_phone && lead.homeowner_email ? " and" : ""}
              {lead.homeowner_email ? " email" : ""}.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Summary */}
      {lead.summary && (
        <Card>
          <CardHeader>
            <CardTitle>AI Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {lead.summary}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Service History */}
      {appointments && appointments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Service History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {appointments.map((appt) => {
                const date = new Date(appt.scheduled_at);
                const formatted = date.toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });
                const time = date.toLocaleTimeString("en-US", {
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                });

                return (
                  <div
                    key={appt.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">
                          {formatted} at {time}
                        </p>
                        {appt.is_recurring && (
                          <Badge variant="secondary" className="gap-1 text-xs">
                            <Repeat className="size-3" />
                            {appt.recurring_interval?.replace("_", "-")}
                          </Badge>
                        )}
                        {appt.auto_scheduled && (
                          <Badge variant="secondary" className="gap-1 text-xs text-blue-600">
                            <Sparkles className="size-3" />
                            auto-scheduled
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {appt.duration_minutes} min &middot; {appt.address}
                      </p>
                    </div>
                    <Badge
                      variant="secondary"
                      className={
                        appt.status === "completed"
                          ? "bg-green-100 text-green-800"
                          : appt.status === "cancelled"
                            ? "bg-red-100 text-red-800"
                            : "bg-blue-100 text-blue-800"
                      }
                    >
                      {appt.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Conversation Replay */}
      <Card>
        <CardHeader>
          <CardTitle>Conversation</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="p-0">
          {messages.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              No messages yet.
            </p>
          ) : (
            <ScrollArea className="max-h-[500px] overflow-y-auto">
              <div className="flex flex-col gap-3 p-4">
                {messages.map((msg) => (
                  <ChatMessage
                    key={msg.id}
                    role={msg.role}
                    content={msg.content}
                    timestamp={new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  />
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
