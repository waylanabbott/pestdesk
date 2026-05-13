"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { Search, MessageSquareOff } from "lucide-react";
import { Input } from "@/components/ui/input";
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
];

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
      .not("status", "in", '("tracking","unqualified")')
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
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Leads</h1>
        <span className="text-xs text-muted-foreground">
          {leads.length} total
        </span>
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
        <TabsList variant="line">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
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
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <MessageSquareOff className="size-10 text-muted-foreground/50" />
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    {leads.length === 0
                      ? "No leads yet"
                      : "No matching leads"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {leads.length === 0
                      ? "Share your widget to start receiving leads."
                      : "Try adjusting your search or filter."}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {filtered.map((lead) => (
                  <LeadCard
                  key={lead.id}
                  lead={lead}
                  onRemove={(id) => setLeads((prev) => prev.filter((l) => l.id !== id))}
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
