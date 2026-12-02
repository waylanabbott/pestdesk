"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquare, Phone, Mail, Globe, Trash2, ThumbsDown, ThumbsUp } from "lucide-react";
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
import { plainScreenReasons } from "@/lib/lead-screening";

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
  // Set by Convert & Schedule: the visit's date (YYYY-MM-DD) and time slot.
  booking_date?: string | null;
  booking_time?: string | null;
  preferred_date: string | null;
  preferred_time_slot: string | null;
  // Stage-1 screening (lib/lead-screening.ts). Leads that pass keep their
  // reasons too, with category "ok".
  screen_category?: string | null;
  screen_reasons?: string[] | null;
  created_at: string;
  updated_at: string;
}

// Plain-words reasons when screening put the lead in Unqualified, else null.
// A lead the owner unqualified by hand isn't "filtered automatically", even
// if it carries reasons from a screening it passed.
export function filteredReasons(lead: Pick<Lead, "status" | "screen_category" | "screen_reasons">): string | null {
  if (lead.status !== "unqualified" || !lead.screen_reasons?.length) return null;
  if (!lead.screen_category || lead.screen_category === "ok") return null;
  return plainScreenReasons(lead.screen_reasons);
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
  const filtered = filteredReasons(lead);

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
    <div className="flex flex-col gap-1 px-3 py-2 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-3">
      <Link
        href={`/leads/${lead.id}`}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
            getInitialsColor(lead.homeowner_name)
          )}
        >
          {getInitials(lead.homeowner_name)}
        </div>

        {/* One line from md up; the column widths match the header row in lead-list-client. */}
        <div className="min-w-0 flex-1 md:flex md:items-center md:gap-4">
          <div className="flex min-w-0 items-center gap-2 md:w-64 md:shrink-0">
            <span className="truncate text-sm font-medium">
              {lead.homeowner_name || lead.homeowner_phone || "Unknown"}
            </span>
            <span className="shrink-0">
              <LeadStatusBadge status={lead.status} size="sm" />
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground md:contents">
            {lead.pest_type ? (
              <span className="truncate capitalize md:w-32 md:shrink-0">{lead.pest_type}</span>
            ) : (
              <span className="hidden md:block md:w-32 md:shrink-0">—</span>
            )}
            {lead.pest_type && <span className="text-muted-foreground/40 md:hidden">·</span>}
            <span className="flex shrink-0 items-center gap-1 md:w-20">
              {channelIcons[lead.channel] ?? channelIcons.web}
              <span className="capitalize">{lead.channel}</span>
            </span>
            <span className="text-muted-foreground/40 md:hidden">·</span>
            <span className="shrink-0 tabular-nums md:w-20">{timeAgo(lead.created_at)}</span>
          </div>

          {filtered ? (
            <p className="truncate text-xs text-amber-700 dark:text-amber-400 md:min-w-0 md:flex-1">
              Filtered automatically: {filtered}
            </p>
          ) : (
            lead.summary && (
              <p className="truncate text-xs text-muted-foreground/70 md:hidden xl:block xl:min-w-0 xl:flex-1">
                {lead.summary}
              </p>
            )
          )}
        </div>
      </Link>

      <div className="flex shrink-0 items-center gap-1 pl-10 sm:pl-0">
        {lead.quoted_price != null && (
          <span className="mr-1 rounded-md bg-green-50 px-2 py-0.5 text-sm font-semibold tabular-nums text-green-700 dark:bg-green-900/20 dark:text-green-400">
            ${lead.quoted_price}
          </span>
        )}

        {lead.status === "unqualified" || lead.status === "archived" ? (
          // Both go back to New: the status a lead had before is not stored.
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-green-600 pointer-coarse:h-11 pointer-coarse:px-3"
            onClick={handleRequalify}
            disabled={requalifying}
            title={filtered ? "Not spam, move to New" : lead.status === "archived" ? "Restore lead" : "Requalify lead"}
          >
            <ThumbsUp className="size-3.5" />
            {filtered ? "Not spam, move to New" : lead.status === "archived" ? "Restore" : "Requalify"}
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-yellow-600 pointer-coarse:h-11 pointer-coarse:px-3"
            onClick={handleUnqualify}
            disabled={unqualifying}
            title="Mark as unqualified"
          >
            <ThumbsDown className="size-3.5" />
            Unqualify
          </Button>
        )}

        {lead.status !== "archived" && (
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger
              className="ml-auto inline-flex h-7 items-center justify-center gap-1 rounded-md border border-transparent px-2.5 text-[0.8rem] font-medium text-muted-foreground outline-none transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-red-100 sm:ml-0 pointer-coarse:h-11 pointer-coarse:px-3"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteOpen(true); }}
              title="Archive lead"
            >
              <Trash2 className="size-3.5" />
              Archive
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
        )}
      </div>
    </div>
  );
}
