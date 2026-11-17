"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Calendar, CheckCircle2, Loader2, Unlink } from "lucide-react";
import { toast } from "sonner";

interface CalendarConnectProps {
  companyId: string;
  isConnected: boolean;
  calendarId: string | null;
}

export function CalendarConnect({
  companyId,
  isConnected,
  calendarId,
}: CalendarConnectProps) {
  const router = useRouter();
  const supabase = createClient();
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const { error } = await supabase
        .from("companies")
        .update({
          google_calendar_token: null,
          google_calendar_id: null,
        })
        .eq("id", companyId);

      if (error) throw error;
      toast.success("Calendar disconnected");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to disconnect calendar"
      );
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="size-5" />
          Google Calendar
        </CardTitle>
        <CardDescription>
          Connect your Google Calendar so the AI widget can check your
          availability and book appointments directly on your schedule. Customers
          only see open time slots — your existing events stay private.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isConnected ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-green-800 dark:bg-green-950/30 dark:text-green-400">
              <CheckCircle2 className="size-5 shrink-0" />
              <div>
                <p className="text-sm font-medium">Calendar connected</p>
                {calendarId && (
                  <p className="text-xs opacity-80">{calendarId}</p>
                )}
              </div>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setConfirmDisconnect(true)}
              disabled={disconnecting}
            >
              {disconnecting ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Unlink className="mr-1.5 size-4" />
              )}
              Disconnect Calendar
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Without a calendar connection the widget cannot offer real-time
              scheduling. You can still collect leads, but automated booking
              will be disabled.
            </p>
            <a href="/api/calendar/connect" className={buttonVariants()}>
              <Calendar className="mr-1.5 size-4" />
              Connect Google Calendar
            </a>
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirmDisconnect}
        onOpenChange={setConfirmDisconnect}
        title="Disconnect Google Calendar?"
        description="The AI will stop checking your availability and booking onto your calendar until you connect again."
        confirmLabel="Disconnect calendar"
        busyLabel="Disconnecting..."
        onConfirm={async () => {
          await handleDisconnect();
          setConfirmDisconnect(false);
        }}
      />
    </Card>
  );
}
