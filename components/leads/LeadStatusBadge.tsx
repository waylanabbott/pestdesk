"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface LeadStatusBadgeProps {
  status: string;
}

const statusStyles: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  qualified:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  quoted:
    "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  booked:
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  sales_call:
    "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400",
  handed_off:
    "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  lost: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const statusLabels: Record<string, string> = {
  new: "New",
  qualified: "Qualified",
  quoted: "Quoted",
  booked: "Booked",
  sales_call: "Sales Call",
  handed_off: "Handed Off",
  lost: "Lost",
};

export function LeadStatusBadge({ status }: LeadStatusBadgeProps) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "border-none font-medium capitalize",
        statusStyles[status] ?? "bg-muted text-muted-foreground"
      )}
    >
      {statusLabels[status] ?? status}
    </Badge>
  );
}
