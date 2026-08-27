"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquare, Phone, Mail, Globe, Trash2, ThumbsDown, ThumbsUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LeadStatusBadge } from "./LeadStatusBadge";
import { cn } from "@/lib/utils";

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
  onRemove?: (id: string) => void;
}

const channelIcons: Record<string, React.ReactNode> = {
  chat: <MessageSquare className="size-3.5" />,
  voice: <Phone className="size-3.5" />,
  sms: <Phone className="size-3.5" />,
  email: <Mail className="size-3.5" />,
  web: <Globe className="size-3.5" />,
};

const statusAccent: Record<string, string> = {
  new: "border-l-blue-500",
  qualified: "border-l-yellow-500",
  quoted: "border-l-purple-500",
  booked: "border-l-green-500",
  sales_call: "border-l-cyan-500",
  handed_off: "border-l-orange-500",
  lost: "border-l-red-400",
  unqualified: "border-l-gray-400",
  tracking: "border-l-slate-300",
  archived: "border-l-gray-300",
};

function getInitials(name: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return parts[0][0]?.toUpperCase() ?? "?";
}

const initialsColors = [
  "bg-blue-100 text-blue-700",
  "bg-purple-100 text-purple-700",
  "bg-green-100 text-green-700",
  "bg-orange-100 text-orange-700",
  "bg-pink-100 text-pink-700",
  "bg-cyan-100 text-cyan-700",
];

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

export function LeadCard({ lead, onRemove }: LeadCardProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [unqualifying, setUnqualifying] = useState(false);
  const [requalifying, setRequalifying] = useState(false);

  async function handleUnqualify(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setUnqualifying(true);
    const res = await fetch(`/api/leads/${lead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "unqualified" }),
    });
    if (res.ok) onRemove?.(lead.id);
    setUnqualifying(false);
  }

  async function handleRequalify(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setRequalifying(true);
    const res = await fetch(`/api/leads/${lead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "new" }),
    });
    if (res.ok) onRemove?.(lead.id);
    setRequalifying(false);
  }

  async function handleArchive() {
    setDeleting(true);
    const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
    if (res.ok) {
      setDeleteOpen(false);
      onRemove?.(lead.id);
    }
    setDeleting(false);
  }

  return (
    <Card
      className={cn(
        "transition-all hover:bg-muted/50 border-l-[3px] hover:shadow-sm",
        statusAccent[lead.status] ?? "border-l-muted-foreground/30"
      )}
    >
      <CardContent className="flex items-center gap-3">
        <Link href={`/leads/${lead.id}`} className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
              getInitialsColor(lead.homeowner_name)
            )}
          >
            {getInitials(lead.homeowner_name)}
          </div>

          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-medium">
                {lead.homeowner_name || lead.homeowner_phone || "Unknown"}
              </span>
              <LeadStatusBadge status={lead.status} size="sm" />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {lead.pest_type && (
                <span className="capitalize">{lead.pest_type}</span>
              )}
              {lead.pest_type && <span className="text-muted-foreground/40">·</span>}
              <span className="flex items-center gap-1">
                {channelIcons[lead.channel] ?? channelIcons.web}
                <span className="capitalize">{lead.channel}</span>
              </span>
              <span className="text-muted-foreground/40">·</span>
              <span>{timeAgo(lead.created_at)}</span>
            </div>

            {lead.summary && (
              <p className="truncate text-xs text-muted-foreground/70 max-w-md">
                {lead.summary}
              </p>
            )}
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          {lead.quoted_price != null && (
            <span className="rounded-md bg-green-50 px-2 py-0.5 text-sm font-semibold text-green-700 dark:bg-green-900/20 dark:text-green-400">
              ${lead.quoted_price}
            </span>
          )}

          {lead.status === "unqualified" ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-green-600"
              onClick={handleRequalify}
              disabled={requalifying}
              title="Requalify lead"
            >
              <ThumbsUp className="size-3.5" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-yellow-600"
              onClick={handleUnqualify}
              disabled={unqualifying}
              title="Mark as unqualified"
            >
              <ThumbsDown className="size-3.5" />
            </Button>
          )}

          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger
              className="inline-flex items-center justify-center rounded-md p-1 text-muted-foreground hover:text-red-600 hover:bg-red-50"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteOpen(true); }}
              title="Archive lead"
            >
              <Trash2 className="size-3.5" />
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Archive lead?</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                This will archive{" "}
                <span className="font-medium text-foreground">
                  {lead.homeowner_name || "this lead"}
                </span>{" "}
                and hide it from the main view. You can still find it in the Archived tab.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setDeleteOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleArchive}
                  disabled={deleting}
                >
                  {deleting ? "Archiving..." : "Archive lead"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );
}
