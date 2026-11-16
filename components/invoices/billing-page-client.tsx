"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  CreditCard,
  BarChart3,
  PhoneCall,
} from "lucide-react";
import { AutoPayTab, AgingTab, CollectionsTab } from "./billing-tabs";

const TABS = [
  { id: "invoices", label: "Invoices", icon: FileText },
  { id: "autopay", label: "AutoPay", icon: CreditCard },
  { id: "receivables", label: "Receivables", icon: BarChart3 },
  { id: "collections", label: "Collections", icon: PhoneCall },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function BillingPageClient({
  initialTab,
  children,
}: {
  initialTab: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>(
    TABS.some((t) => t.id === initialTab) ? (initialTab as TabId) : "invoices"
  );

  function handleTabChange(tab: TabId) {
    setActiveTab(tab);
    if (tab === "invoices") {
      router.push("/invoices");
    } else {
      router.push(`/invoices?tab=${tab}`);
    }
  }

  return (
    // A single minmax(0, 1fr) track keeps wide children (tabs, tables) from stretching the page.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {/* Tab navigation */}
      <div className="flex gap-1 overflow-x-auto overflow-y-hidden border-b">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset pointer-coarse:min-h-11 ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === "invoices" && children}
      {activeTab === "autopay" && <AutoPayTab />}
      {activeTab === "receivables" && <AgingTab />}
      {activeTab === "collections" && <CollectionsTab />}
    </div>
  );
}
