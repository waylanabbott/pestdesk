"use client";

import { WidgetCodeBlock } from "@/app/(dashboard)/setup/widget/WidgetCodeBlock";

interface WidgetSectionProps {
  companyId: string;
  isAdmin: boolean;
}

export function WidgetSection({ companyId, isAdmin }: WidgetSectionProps) {
  if (!isAdmin) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-200">
        Your chat widget will be set up by the PestDesk team. You&apos;ll be
        notified once it&apos;s live on your site.
      </div>
    );
  }

  return <WidgetCodeBlock companyId={companyId} showCompleteButton={false} />;
}
