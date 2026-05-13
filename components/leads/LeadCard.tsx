"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquare, Phone, Mail, Globe, Trash2, ThumbsDown } from "lucide-react";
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

export function LeadCard({ lead, onRemove }: LeadCardProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [unqualifying, setUnqualifying] = useState(false);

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

  async function handleDelete() {
    setDeleting(true);
    const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
    if (res.ok) {
      setDeleteOpen(false);
      onRemove?.(lead.id);
    }
    setDeleting(false);
  }

  return (
    <Card className="transition-colors hover:bg-muted/50">
      <CardContent className="flex items-center justify-between gap-4">
        <Link href={`/leads/${lead.id}`} className="flex flex-col gap-1 min-w-0 flex-1 cursor-pointer">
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
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          {lead.quoted_price != null && (
            <span className="text-sm font-semibold text-green-600 dark:text-green-400">
              ${lead.quoted_price}
            </span>
          )}

          {lead.status !== "unqualified" && (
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
              title="Delete lead"
            >
              <Trash2 className="size-3.5" />
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete lead?</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                This will permanently remove{" "}
                <span className="font-medium text-foreground">
                  {lead.homeowner_name || "this lead"}
                </span>{" "}
                and all associated messages. This cannot be undone.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setDeleteOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? "Deleting..." : "Delete lead"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );
}
