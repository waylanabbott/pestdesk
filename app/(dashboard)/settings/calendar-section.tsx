"use client";

import { CalendarConnect } from "@/components/setup/CalendarConnect";

interface CalendarSectionProps {
  companyId: string;
  isConnected: boolean;
  calendarId: string | null;
}

export function CalendarSection(props: CalendarSectionProps) {
  return <CalendarConnect {...props} />;
}
