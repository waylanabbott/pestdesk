"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  CalendarPlus,
  MessageSquare,
  PhoneForwarded,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { LeadStatusBadge } from "./LeadStatusBadge";
import { cn } from "@/lib/utils";
import { filteredReasons, type Lead } from "./LeadCard";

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

// The visit Convert & Schedule created, as it stands now.
export interface BookedVisit {
  scheduled_date: string;
  scheduled_time_slot: string | null;
  status: string;
}

interface LeadDetailProps {
  lead: Lead;
  bookedVisit?: BookedVisit | null;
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

const TIME_STARTS = ["7:00 AM", "8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM"];
const TIME_ENDS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM"];

const initialsColors = [
  "bg-blue-100 text-blue-700 ring-blue-200",
  "bg-purple-100 text-purple-700 ring-purple-200",
  "bg-green-100 text-green-700 ring-green-200",
  "bg-orange-100 text-orange-700 ring-orange-200",
  "bg-pink-100 text-pink-700 ring-pink-200",
  "bg-cyan-100 text-cyan-700 ring-cyan-200",
];

function getInitials(name: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return parts[0][0]?.toUpperCase() ?? "?";
}

function getInitialsColor(name: string | null): string {
  if (!name) return initialsColors[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return initialsColors[Math.abs(hash) % initialsColors.length];
}

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const seconds = Math.floor((now - then) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function InfoItem({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | null | undefined;
  href?: string;
}) {
  if (!value) return null;
  const content = href ? (
    <a href={href} className="self-start font-medium text-primary hover:underline pointer-coarse:-my-3 pointer-coarse:py-3">{value}</a>
  ) : (
    <span className="font-medium wrap-anywhere">{value}</span>
  );

  return (
    <div className="flex items-start gap-2.5 text-sm">
      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-muted/70">
        <Icon className="size-3.5 text-muted-foreground" />
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {content}
      </div>
    </div>
  );
}

export function LeadDetail({ lead, bookedVisit, messages, appointments }: LeadDetailProps) {
  // The visit's own date and slot win over the copy saved on the lead.
  const visitDate = bookedVisit?.scheduled_date ?? lead.booking_date;
  const visitTime = bookedVisit ? bookedVisit.scheduled_time_slot : lead.booking_time;
  const visitCancelled = bookedVisit?.status === "cancelled";
  const router = useRouter();
  const [status, setStatus] = useState(lead.status);
  // Uses the live status, so the line goes away once the lead is moved to New.
  const filtered = filteredReasons({ status, screen_category: lead.screen_category, screen_reasons: lead.screen_reasons });
  const [updating, setUpdating] = useState(false);

  const [bookingDate, setBookingDate] = useState("");
  const [bookingTimeStart, setBookingTimeStart] = useState("9:00 AM");
  const [bookingTimeEnd, setBookingTimeEnd] = useState("11:00 AM");
  const [converting, setConverting] = useState(false);
  const [convertResult, setConvertResult] = useState<{
    success: boolean;
    customer_id?: string;
    scheduled_date?: string;
    already_converted?: boolean;
    error?: string;
  } | null>(null);

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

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

  async function handleConvertAndBook() {
    if (!bookingDate) return;
    setConverting(true);
    setConvertResult(null);
    try {
      const timeSlot = `${bookingTimeStart} - ${bookingTimeEnd}`;
      const res = await fetch(`/api/leads/${lead.id}/convert-and-book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduled_date: bookingDate,
          scheduled_time_slot: timeSlot,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setConvertResult({
          success: true,
          customer_id: data.customer_id,
          scheduled_date: data.scheduled_date,
          already_converted: data.already_converted,
        });
        setStatus("booked");
        router.refresh();
      } else {
        setConvertResult({ success: false, error: data.error });
      }
    } catch {
      setConvertResult({ success: false, error: "Failed to convert" });
    } finally {
      setConverting(false);
    }
  }

  // Same call as Archive on the leads list: a soft delete that sets the status.
  async function handleArchive() {
    setArchiving(true);
    setArchiveError(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
      if (!res.ok) {
        setArchiveError("Could not archive this lead. Please try again.");
        return;
      }
      router.push("/leads");
    } catch {
      setArchiveError("Could not archive this lead. Please try again.");
    } finally {
      setArchiving(false);
    }
  }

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

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {/* Breadcrumb */}
      <nav className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/leads" className="hover:text-foreground transition-colors">
          Leads
        </Link>
        <ChevronRight className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate font-medium text-foreground">
          {lead.homeowner_name || "Lead"}
        </span>
      </nav>

      {/* Header — avatar, name, status, meta */}
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-full text-base font-bold ring-2 sm:size-14 sm:text-lg",
            getInitialsColor(lead.homeowner_name)
          )}
        >
          {getInitials(lead.homeowner_name)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight wrap-anywhere">
              {lead.homeowner_name || "Unknown Lead"}
            </h1>
            <LeadStatusBadge status={status} />
            {lead.quoted_price != null && (
              <Badge variant="secondary" className="bg-green-50 text-green-700 border-green-200 gap-1 dark:bg-green-900/20 dark:text-green-400">
                <DollarSign className="size-3" />
                {lead.quoted_price}
              </Badge>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
            {lead.pest_type && <span className="capitalize">{lead.pest_type}</span>}
            {lead.pest_type && <span className="text-muted-foreground/30">·</span>}
            <span>{new Date(lead.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
            <span className="text-muted-foreground/30">·</span>
            <span className="flex items-center gap-1">
              <MessageSquare className="size-3" />
              {messages.length} messages
            </span>
            {lastMessage && (
              <>
                <span className="text-muted-foreground/30">·</span>
                <span>Last activity {timeAgo(lastMessage.created_at)}</span>
              </>
            )}
          </div>
        </div>
        <Select
          value={status}
          onValueChange={handleStatusChange}
          disabled={updating}
        >
          <SelectTrigger aria-label="Lead status" className="w-full shrink-0 sm:w-[150px]">
            <SelectValue>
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

      {/* Handoff alert */}
      {status === "handed_off" && (
        <Card className="border-orange-200 bg-orange-50 dark:bg-orange-900/10">
          <CardContent className="flex items-start gap-3 py-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/30">
              <PhoneForwarded className="size-4 text-orange-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-orange-800 dark:text-orange-400">
                Handed off — needs follow-up
              </p>
              <p className="mt-0.5 text-sm text-orange-700/80 dark:text-orange-400/70">
                {lead.summary
                  ? lead.summary.startsWith("[Handoff:")
                    ? lead.summary.replace(/^\[Handoff:[^\]]*\]\s*/, "")
                    : lead.summary
                  : "The AI transferred this lead to a human. Review the conversation and reach out."}
              </p>
              {lead.homeowner_phone && (
                <a
                  href={`tel:${lead.homeowner_phone}`}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-orange-100 px-3 py-1.5 pointer-coarse:min-h-11 text-sm font-medium text-orange-800 transition-colors hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-400"
                >
                  <Phone className="size-3.5" />
                  Call {lead.homeowner_name || "customer"}
                </a>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Two-column layout */}
      <div className="grid gap-4 lg:grid-cols-5">
        {/* Left column — info + actions */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          {/* Contact & details */}
          <Card>
            <CardHeader>
              <CardTitle>
                Contact Details
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <InfoItem icon={Phone} label="Phone" value={lead.homeowner_phone} href={lead.homeowner_phone ? `tel:${lead.homeowner_phone}` : undefined} />
              <InfoItem icon={Mail} label="Email" value={lead.homeowner_email} href={lead.homeowner_email ? `mailto:${lead.homeowner_email}` : undefined} />
              <InfoItem icon={MapPin} label="Address" value={lead.address} />
              <InfoItem icon={Bug} label="Pest Type" value={lead.pest_type} />
              <InfoItem icon={AlertTriangle} label="Severity" value={lead.severity} />
            </CardContent>
          </Card>

          {/* Convert & Schedule */}
          {status !== "booked" && !convertResult?.success && (
            <Card className="ring-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarPlus className="size-4 text-primary" />
                  Schedule Visit
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">
                      Date
                    </label>
                    <Input
                      type="date"
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      min={new Date().toISOString().split("T")[0]}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        Start
                      </label>
                      <Select value={bookingTimeStart} onValueChange={(v) => v && setBookingTimeStart(v)}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_STARTS.map((t) => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        End
                      </label>
                      <Select value={bookingTimeEnd} onValueChange={(v) => v && setBookingTimeEnd(v)}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_ENDS.map((t) => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {convertResult?.error && (
                    <p className="text-sm text-red-600">{convertResult.error}</p>
                  )}
                  <Button
                    onClick={handleConvertAndBook}
                    disabled={converting || !bookingDate}
                    className="w-full"
                  >
                    {converting ? (
                      <Loader2 className="mr-1.5 size-4 animate-spin" />
                    ) : (
                      <CalendarPlus className="mr-1.5 size-4" />
                    )}
                    Convert &amp; Schedule
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {convertResult?.success && (
            <Card className="border-green-200 bg-green-50 dark:bg-green-900/10">
              <CardContent className="flex items-center gap-2 py-4">
                <CheckCircle2 className="size-5 text-green-600 shrink-0" />
                <p className="text-sm font-medium text-green-800 dark:text-green-400">
                  {convertResult.already_converted
                    ? "Already converted. Visit is scheduled for "
                    : "Converted & scheduled for "}
                  {convertResult.scheduled_date ?? bookingDate}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Booking Info */}
          {lead.booked_at && !convertResult?.success && visitCancelled && visitDate && (
            <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-900/10">
              <CardContent className="flex items-center gap-2 py-4">
                <CalendarDays className="size-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-400">
                    Visit cancelled
                  </p>
                  <p className="text-xs text-amber-800/80 dark:text-amber-400/70">
                    It was scheduled for{" "}
                    {new Date(visitDate + "T12:00:00").toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    {visitTime ? `, ${visitTime}` : ""}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {lead.booked_at && !convertResult?.success && !visitCancelled && (
            <Card className="border-green-200 bg-green-50/50 dark:bg-green-900/10">
              <CardContent className="flex items-center gap-2 py-4">
                <CalendarDays className="size-5 text-green-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-green-800 dark:text-green-400">
                    Booked
                  </p>
                  {visitDate ? (
                    <>
                      <p className="text-sm text-green-800 dark:text-green-400">
                        {new Date(visitDate + "T12:00:00").toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                        {visitTime ? `, ${visitTime}` : ""}
                      </p>
                      <p className="text-xs text-green-700/70 dark:text-green-400/70">
                        Booked on{" "}
                        {new Date(lead.booked_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </p>
                    </>
                  ) : (
                    // Booked by the AI assistant: booked_at holds the appointment time.
                    <p className="text-xs text-green-700/70 dark:text-green-400/70">
                      {new Date(lead.booked_at).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Service Agreement */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="size-4 text-muted-foreground" />
                  Service Agreement
                </CardTitle>
                {contractResult?.sent ? (
                  <Badge className="bg-green-100 text-green-800 gap-1">
                    <CheckCircle2 className="size-3" />
                    Sent
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="pointer-coarse:h-11 pointer-coarse:px-3"
                    onClick={handleSendContract}
                    disabled={sendingContract}
                  >
                    {sendingContract ? (
                      <Loader2 className="mr-1 size-3 animate-spin" />
                    ) : (
                      <Send className="mr-1 size-3" />
                    )}
                    Send
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {contractResult?.error ? (
                <p className="text-sm text-red-600">{contractResult.error}</p>
              ) : contractResult?.sent ? (
                <p className="text-xs text-muted-foreground">
                  {contractResult.template && (
                    <span className="font-medium text-foreground">{contractResult.template}</span>
                  )}{" "}
                  sent for signature
                  {contractResult.method === "sms"
                    ? " via text"
                    : contractResult.method === "email"
                      ? " via email"
                      : " via text and email"}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Send contract for e-signature
                  {lead.homeowner_phone ? " via text" : ""}
                  {lead.homeowner_phone && lead.homeowner_email ? " and" : ""}
                  {lead.homeowner_email ? " email" : ""}
                </p>
              )}
            </CardContent>
          </Card>

          {/* AI Summary */}
          {lead.summary && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="size-4 text-muted-foreground" />
                  AI Summary
                </CardTitle>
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
                <CardTitle>
                  Service History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {appointments.map((appt) => {
                    const date = new Date(appt.scheduled_at);
                    return (
                      <div
                        key={appt.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="text-sm font-medium">
                              {date.toLocaleDateString("en-US", {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                              })}
                              {" at "}
                              {date.toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                                hour12: true,
                              })}
                            </p>
                            {appt.is_recurring && (
                              <Badge variant="secondary" className="gap-1 text-[10px] px-1.5 py-0">
                                <Repeat className="size-2.5" />
                                {appt.recurring_interval?.replace("_", "-")}
                              </Badge>
                            )}
                            {appt.auto_scheduled && (
                              <Badge variant="secondary" className="gap-1 text-[10px] px-1.5 py-0 text-blue-600">
                                <Sparkles className="size-2.5" />
                                AI
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {appt.duration_minutes}min · {appt.address}
                          </p>
                        </div>
                        <Badge
                          variant="secondary"
                          className={cn(
                            "text-[10px]",
                            appt.status === "completed"
                              ? "bg-green-100 text-green-800"
                              : appt.status === "cancelled"
                                ? "bg-red-100 text-red-800"
                                : "bg-blue-100 text-blue-800"
                          )}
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

          {/* Lead actions — same as the row actions on the leads list */}
          <div className="flex flex-wrap items-center gap-2 border-t pt-4">
            {filtered && (
              <p className="w-full text-sm text-amber-700 dark:text-amber-400">
                Filtered automatically: {filtered}
              </p>
            )}
            {status === "archived" || status === "unqualified" ? (
              <Button
                variant="outline"
                size="sm"
                className="pointer-coarse:h-11 pointer-coarse:px-3"
                onClick={() => handleStatusChange("new")}
                disabled={updating}
              >
                <ThumbsUp className="size-3.5" />
                {filtered ? "Not spam, move to New" : status === "archived" ? "Restore lead" : "Requalify"}
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground pointer-coarse:h-11 pointer-coarse:px-3"
                onClick={() => handleStatusChange("unqualified")}
                disabled={updating}
              >
                <ThumbsDown className="size-3.5" />
                Unqualify
              </Button>
            )}
            {status !== "archived" && (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive pointer-coarse:h-11 pointer-coarse:px-3"
                onClick={() => {
                  setArchiveError(null);
                  setArchiveOpen(true);
                }}
              >
                <Trash2 className="size-3.5" />
                Archive lead
              </Button>
            )}
          </div>
        </div>

        {/* Right column — conversation */}
        <div className="lg:col-span-3">
          <Card className="sticky top-4">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="size-4 text-muted-foreground" />
                  Conversation
                </CardTitle>
                {messages.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {messages.length} messages
                  </span>
                )}
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="p-0">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <div className="flex size-10 items-center justify-center rounded-full bg-muted">
                    <MessageSquare className="size-5 text-muted-foreground/50" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    No messages yet
                  </p>
                </div>
              ) : (
                <ScrollArea className="max-h-[600px] overflow-y-auto">
                  <div className="flex flex-col gap-3 p-4">
                    {messages.map((msg, i) => {
                      const showDate =
                        i === 0 ||
                        new Date(msg.created_at).toDateString() !==
                          new Date(messages[i - 1].created_at).toDateString();
                      return (
                        <div key={msg.id}>
                          {showDate && (
                            <div className="flex items-center gap-2 my-2">
                              <div className="h-px flex-1 bg-border" />
                              <span className="text-[10px] font-medium text-muted-foreground/60 uppercase tracking-wider">
                                {new Date(msg.created_at).toLocaleDateString("en-US", {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                              <div className="h-px flex-1 bg-border" />
                            </div>
                          )}
                          <ChatMessage
                            role={msg.role}
                            content={msg.content}
                            timestamp={new Date(msg.created_at).toLocaleTimeString([], {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          />
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Archive lead?"
        description={
          <>
            This will archive{" "}
            <span className="font-medium text-foreground">
              {lead.homeowner_name || "this lead"}
            </span>{" "}
            and hide it from the main view. You can still find it in the Archived tab.
          </>
        }
        confirmLabel="Archive lead"
        busyLabel="Archiving..."
        busy={archiving}
        error={archiveError}
        onConfirm={handleArchive}
      />
    </div>
  );
}
