"use client";

import Link from "next/link";
import { MessageSquare, Phone, Mail, Globe } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { LeadStatusBadge } from "./LeadStatusBadge";

export interface Lead {
  id: string;
  company_id: string;
  homeowner_name: string | null;
  homeowner_phone: string | null;
  homeowner_email: string | null;
  address: string | null;
  pest_type: string | null;
  severity: string | null;
  status: string;
  channel: string;
  quoted_price: number | null;
  summary: string | null;
  booked_at: string | null;
  preferred_date: string | null;
  preferred_time_slot: string | null;
  created_at: string;
  updated_at: string;
}

interface LeadCardProps {
  lead: Lead;
}

const channelIcons: Record<string, React.ReactNode> = {
  chat: <MessageSquare className="size-3.5" />,
  sms: <Phone className="size-3.5" />,
  email: <Mail className="size-3.5" />,
  web: <Globe className="size-3.5" />,
};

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

export function LeadCard({ lead }: LeadCardProps) {
  return (
    <Link href={`/leads/${lead.id}`}>
      <Card className="transition-colors hover:bg-muted/50 cursor-pointer">
        <CardContent className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-medium">
                {lead.homeowner_name || "Unknown"}
              </span>
              <LeadStatusBadge status={lead.status} />
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {lead.pest_type && (
                <span className="capitalize">{lead.pest_type}</span>
              )}
              <span className="flex items-center gap-1">
                {channelIcons[lead.channel] ?? channelIcons.web}
                <span className="capitalize">{lead.channel}</span>
              </span>
              <span>{timeAgo(lead.created_at)}</span>
            </div>
          </div>

          {lead.quoted_price != null && (
            <span className="shrink-0 text-sm font-semibold text-green-600 dark:text-green-400">
              ${lead.quoted_price}
            </span>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
