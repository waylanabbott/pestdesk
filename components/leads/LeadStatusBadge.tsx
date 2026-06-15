"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface LeadStatusBadgeProps {
  status: string;
  size?: "sm" | "default";
}

const statusStyles: Record<string, { bg: string; dot: string }> = {
  new: {
    bg: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
    dot: "bg-blue-500",
  },
  qualified: {
    bg: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
    dot: "bg-yellow-500",
  },
  quoted: {
    bg: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
    dot: "bg-purple-500",
  },
  booked: {
    bg: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
    dot: "bg-green-500",
  },
  sales_call: {
    bg: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400",
    dot: "bg-cyan-500",
  },
  handed_off: {
    bg: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
    dot: "bg-orange-500",
  },
  lost: {
    bg: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    dot: "bg-red-500",
  },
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

export function LeadStatusBadge({ status, size = "default" }: LeadStatusBadgeProps) {
  const style = statusStyles[status];
  return (
    <Badge
      variant="secondary"
      className={cn(
        "border-none font-medium capitalize gap-1.5",
        style?.bg ?? "bg-muted text-muted-foreground",
        size === "sm" && "text-[10px] px-1.5 py-0"
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full shrink-0",
          style?.dot ?? "bg-muted-foreground"
        )}
      />
      {statusLabels[status] ?? status}
    </Badge>
  );
}
