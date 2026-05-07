"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

const statusColor: Record<string, "default" | "secondary" | "outline"> = {
  new: "outline",
  qualified: "outline",
  quoted: "secondary",
  booked: "default",
  handed_off: "secondary",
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

export function RecentLeadsTable({ leads }: { leads: Lead[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function toggle(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  if (leads.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No leads yet. Share your widget to start capturing leads.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8" />
          <TableHead>Name</TableHead>
          <TableHead>Phone</TableHead>
          <TableHead>Service</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Date</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {leads.map((lead) => {
          const isExpanded = expandedId === lead.id;
          return (
            <LeadRow
              key={lead.id}
              lead={lead}
              isExpanded={isExpanded}
              onToggle={() => toggle(lead.id)}
            />
          );
        })}
      </TableBody>
    </Table>
  );
}

function LeadRow({
  lead,
  isExpanded,
  onToggle,
}: {
  lead: Lead;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <TableRow
        className="cursor-pointer hover:bg-muted/50"
        onClick={onToggle}
      >
        <TableCell className="w-8 pr-0">
          {isExpanded ? (
            <ChevronDown className="size-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="size-4 text-muted-foreground" />
          )}
        </TableCell>
        <TableCell className="font-medium">
          {lead.homeowner_name ?? "Unknown"}
        </TableCell>
        <TableCell>{lead.homeowner_phone ?? "-"}</TableCell>
        <TableCell className="capitalize">{lead.pest_type ?? "-"}</TableCell>
        <TableCell>
          <Badge variant={statusColor[lead.status] ?? "outline"}>
            {lead.status.replace("_", " ")}
          </Badge>
        </TableCell>
        <TableCell>
          {new Date(lead.created_at).toLocaleDateString()}
        </TableCell>
      </TableRow>

      {isExpanded && (
        <TableRow className="bg-muted/30 hover:bg-muted/30">
          <TableCell colSpan={6} className="p-0">
            <div className="px-6 py-4 space-y-4">
              {/* Summary — the main prep info */}
              {lead.summary && (
                <div className="rounded-lg border bg-background p-3">
                  <div className="flex items-center gap-2 mb-1.5">
                    <MessageSquare className="size-3.5 text-primary" />
                    <span className="text-xs font-medium text-primary">
                      AI Summary
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed">{lead.summary}</p>
                </div>
              )}

              {/* Contact & service details */}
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

              {/* Channel badge + link to full detail */}
              <div className="flex items-center justify-between pt-1">
                <Badge variant="outline" className="text-xs">
                  via {lead.channel}
                </Badge>
                <Link
                  href={`/leads/${lead.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  Full conversation
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
