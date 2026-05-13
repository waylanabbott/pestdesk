"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Phone,
  Mail,
  Bug,
  DollarSign,
  CalendarDays,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  ExternalLink,
  XCircle,
  Trash2,
} from "lucide-react";

interface Lead {
  id: string;
  homeowner_name: string | null;
  homeowner_phone: string | null;
  homeowner_email: string | null;
  address: string | null;
  pest_type: string | null;
  severity: string | null;
  status: string;
  quoted_price: number | null;
  booked_at: string | null;
  summary: string | null;
  channel: string;
  created_at: string;
}

const statusColor: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  new: "outline",
  qualified: "outline",
  quoted: "secondary",
  sales_call: "outline",
  booked: "default",
  handed_off: "secondary",
  unqualified: "destructive",
  lost: "outline",
};

const severityColor: Record<string, string> = {
  low: "bg-green-100 text-green-800",
  medium: "bg-amber-100 text-amber-800",
  high: "bg-red-100 text-red-800",
};

function InfoItem({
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
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

interface ChatMessage {
  role: string;
  content: string;
}

export function RecentLeadsTable({
  leads,
  messagesByLead,
}: {
  leads: Lead[];
  messagesByLead: Record<string, ChatMessage[]>;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const router = useRouter();

  async function markUnqualified(leadId: string) {
    setActing(leadId);
    try {
      await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "unqualified" }),
      });
      router.refresh();
    } finally {
      setActing(null);
    }
  }

  async function deleteLead(leadId: string) {
    setActing(leadId);
    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        console.error("Delete failed:", body);
        alert(body.error ?? "Failed to delete lead");
        return;
      }
      setConfirmDelete(null);
      setExpandedId(null);
      router.refresh();
    } finally {
      setActing(null);
    }
  }

  if (leads.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No leads yet. Share your widget to start capturing leads.
      </p>
    );
  }

  return (
    <div className="divide-y">
      {leads.map((lead) => {
        const isExpanded = expandedId === lead.id;
        const messages = messagesByLead[lead.id] ?? [];
        const isActing = acting === lead.id;
        return (
          <div key={lead.id}>
            {/* Row */}
            <button
              type="button"
              className="flex w-full items-center gap-3 px-2 py-3 text-left transition-colors hover:bg-muted/50"
              onClick={() => setExpandedId(isExpanded ? null : lead.id)}
            >
              {isExpanded ? (
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              )}

              <span className="min-w-[120px] font-medium">
                {lead.homeowner_name ?? "Unknown"}
              </span>

              <span className="hidden min-w-[110px] text-sm text-muted-foreground sm:block">
                {lead.homeowner_phone ?? "-"}
              </span>

              <span className="hidden min-w-[80px] text-sm capitalize text-muted-foreground md:block">
                {lead.pest_type ?? "-"}
              </span>

              <span className="ml-auto flex items-center gap-3">
                <Badge variant={statusColor[lead.status] ?? "outline"}>
                  {lead.status.replace("_", " ")}
                </Badge>
                <span className="hidden text-xs text-muted-foreground lg:block">
                  {new Date(lead.created_at).toLocaleDateString()}
                </span>
              </span>
            </button>

            {/* Expanded detail */}
            {isExpanded && (
              <div className="border-t bg-muted/30 px-4 py-4 space-y-4">
                {/* Summary or chat preview */}
                {lead.summary ? (
                  <div className="rounded-lg border bg-background p-3">
                    <div className="flex items-center gap-2 mb-1.5">
                      <MessageSquare className="size-3.5 text-primary" />
                      <span className="text-xs font-medium text-primary">
                        AI Summary
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{lead.summary}</p>
                    <Link href={`/leads/${lead.id}`} className="block mt-3">
                      <Button variant="outline" size="sm" className="w-full gap-2 text-xs">
                        <MessageSquare className="size-3.5" />
                        View full conversation
                        <ExternalLink className="size-3" />
                      </Button>
                    </Link>
                  </div>
                ) : messages.length > 0 ? (
                  <div className="rounded-lg border bg-background p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="size-3.5 text-primary" />
                      <span className="text-xs font-medium text-primary">
                        Recent Chat
                      </span>
                    </div>
                    <div className="space-y-2">
                      {messages.map((msg, i) => (
                        <div key={i} className="flex gap-2 text-sm">
                          <span
                            className={`shrink-0 text-xs font-medium ${
                              msg.role === "user"
                                ? "text-foreground"
                                : "text-muted-foreground"
                            }`}
                          >
                            {msg.role === "user"
                              ? lead.homeowner_name ?? "Customer"
                              : "AI"}:
                          </span>
                          <span className="text-muted-foreground line-clamp-2">
                            {msg.content}
                          </span>
                        </div>
                      ))}
                    </div>
                    <Link href={`/leads/${lead.id}`} className="block mt-3">
                      <Button variant="outline" size="sm" className="w-full gap-2 text-xs">
                        <MessageSquare className="size-3.5" />
                        View full conversation
                        <ExternalLink className="size-3" />
                      </Button>
                    </Link>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <InfoItem
                      icon={Phone}
                      label="Phone"
                      value={lead.homeowner_phone}
                    />
                    <InfoItem
                      icon={Mail}
                      label="Email"
                      value={lead.homeowner_email}
                    />
                    <InfoItem
                      icon={MapPin}
                      label="Address"
                      value={lead.address}
                    />
                  </div>
                  <div className="space-y-2">
                    <InfoItem
                      icon={Bug}
                      label="Pest"
                      value={lead.pest_type}
                    />
                    {lead.severity && (
                      <div className="flex items-center gap-2 text-sm">
                        <AlertTriangle className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="text-muted-foreground">Severity:</span>
                        <Badge
                          variant="secondary"
                          className={`text-xs ${severityColor[lead.severity] ?? ""}`}
                        >
                          {lead.severity}
                        </Badge>
                      </div>
                    )}
                    <InfoItem
                      icon={DollarSign}
                      label="Quoted"
                      value={
                        lead.quoted_price != null
                          ? `$${lead.quoted_price}`
                          : null
                      }
                    />
                    {lead.booked_at && (
                      <InfoItem
                        icon={CalendarDays}
                        label="Booked"
                        value={new Date(lead.booked_at).toLocaleDateString(
                          "en-US",
                          {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          }
                        )}
                      />
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Badge variant="outline" className="text-xs">
                    via {lead.channel}
                  </Badge>

                  <div className="flex items-center gap-2">
                    {lead.status !== "unqualified" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isActing}
                        onClick={() => markUnqualified(lead.id)}
                        className="h-7 gap-1.5 text-xs"
                      >
                        <XCircle className="size-3" />
                        Unqualified
                      </Button>
                    )}

                    {confirmDelete === lead.id ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={isActing}
                          onClick={() => deleteLead(lead.id)}
                          className="h-7 text-xs"
                        >
                          Confirm
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDelete(null)}
                          className="h-7 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDelete(lead.id)}
                        className="h-7 gap-1.5 text-xs text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-3" />
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
