"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, MessageSquareOff, MessageSquare, Code, Globe } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { LeadCard, type Lead } from "@/components/leads/LeadCard";
import { createClient } from "@/lib/supabase/client";

interface LeadListClientProps {
  leads: Lead[];
  companyId: string;
}

const TABS = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "qualified", label: "Qualified" },
  { value: "quoted", label: "Quoted" },
  { value: "sales_call", label: "Sales Call" },
  { value: "booked", label: "Booked" },
  { value: "handed_off", label: "Handed Off" },
  { value: "tracking", label: "Tracking" },
  { value: "unqualified", label: "Unqualified" },
  { value: "archived", label: "Archived" },
];

// Shown only on their own tab, never under "All".
const HIDDEN_FROM_ALL = ["unqualified", "tracking", "archived"];

export function LeadListClient({ leads: initialLeads, companyId }: LeadListClientProps) {
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  const refreshLeads = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("leads")
      .select("*")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false });

    if (data) setLeads(data);
  }, [companyId]);

  useEffect(() => {
    const interval = setInterval(refreshLeads, 5000);
    return () => clearInterval(interval);
  }, [refreshLeads]);

  const filtered = useMemo(() => {
    const query = search.toLowerCase();
    return leads.filter((lead) => {
      if (activeTab === "all" && HIDDEN_FROM_ALL.includes(lead.status)) return false;
      if (activeTab !== "all" && lead.status !== activeTab) return false;

      if (query) {
        const name = (lead.homeowner_name ?? "").toLowerCase();
        const phone = (lead.homeowner_phone ?? "").toLowerCase();
        const pest = (lead.pest_type ?? "").toLowerCase();
        return name.includes(query) || phone.includes(query) || pest.includes(query);
      }

      return true;
    });
  }, [leads, search, activeTab]);

  return (
    // A single minmax(0, 1fr) track keeps wide children (tabs, long names) from stretching the page.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
          <p className="text-sm text-muted-foreground">
            {leads.filter((l) => l.status !== "archived").length} total · {leads.filter((l) => l.status === "new").length} new · {leads.filter((l) => l.status === "tracking").length} tracking
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, phone, or pest type..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList
          variant="line"
          className="w-full justify-start overflow-x-auto overflow-y-hidden pb-1.5 group-data-horizontal/tabs:h-auto"
        >
          {TABS.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="flex-none pointer-coarse:min-h-11 pointer-coarse:px-3"
            >
              {tab.label}
              {tab.value !== "all" && (
                <span className="ml-1 text-xs text-muted-foreground">
                  {leads.filter((l) => l.status === tab.value).length}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {TABS.map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            {filtered.length === 0 ? (
              leads.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="py-10">
                    <div className="mx-auto max-w-sm text-center">
                      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10">
                        <MessageSquare className="size-6 text-primary" />
                      </div>
                      <h3 className="text-base font-semibold">No leads yet</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Set up your chat widget and embed it on your website to start capturing leads automatically.
                      </p>
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        <Link
                          href="/settings"
                          className="flex items-center gap-2.5 rounded-lg border bg-card p-3 text-left text-sm transition-colors hover:bg-muted/50"
                        >
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
                            <Code className="size-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">Get embed code</p>
                            <p className="text-xs text-muted-foreground">Add widget to your site</p>
                          </div>
                        </Link>
                        <Link
                          href="/setup/widget"
                          className="flex items-center gap-2.5 rounded-lg border bg-card p-3 text-left text-sm transition-colors hover:bg-muted/50"
                        >
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
                            <Globe className="size-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">Customize widget</p>
                            <p className="text-xs text-muted-foreground">Colors, greeting, style</p>
                          </div>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                  <MessageSquareOff className="size-8 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">
                    No matching leads. Try adjusting your search or filter.
                  </p>
                </div>
              )
            ) : (
              <div className="divide-y overflow-hidden rounded-xl border bg-card">
                {/* Column widths match the row layout in LeadCard. */}
                <div className="hidden items-center gap-3 bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground md:flex">
                  <span className="w-7 shrink-0" />
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <span className="w-64 shrink-0">Lead</span>
                    <span className="w-32 shrink-0">Pest</span>
                    <span className="w-20 shrink-0">Source</span>
                    <span className="w-20 shrink-0">Age</span>
                    <span className="hidden xl:block">Summary</span>
                  </div>
                </div>
                {filtered.map((lead) => (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    onRemove={(id) => {
                      setLeads((prev) => prev.filter((l) => l.id !== id));
                      // The lead moved to another tab; fetch it back with its new status.
                      refreshLeads();
                    }}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
