"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSetImpersonation } from "../impersonation-context";

interface Company {
  id: string;
  name: string;
  email: string;
  plan: string | null;
  onboarding_complete: boolean;
  created_at: string;
  leadCount: number;
  logo_url: string | null;
}

export function AdminCompanyList({
  companies,
  currentImpersonation,
}: {
  companies: Company[];
  currentImpersonation: string | null;
}) {
  const router = useRouter();
  const setImpersonation = useSetImpersonation();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleEnter(company: Company) {
    setLoading(company.id);
    setError(null);
    const res = await fetch("/api/admin/impersonate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId: company.id }),
    }).catch(() => null);
    if (!res?.ok) {
      setError(`Could not enter ${company.name}. Please try again.`);
      setLoading(null);
      return;
    }
    setImpersonation({ id: company.id, name: company.name, logoUrl: company.logo_url });
    router.push("/dashboard");
    router.refresh();
  }

  async function handleExit() {
    setLoading("exit");
    setError(null);
    const res = await fetch("/api/admin/impersonate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId: null }),
    }).catch(() => null);
    if (!res?.ok) {
      setError("Could not exit. Please try again.");
      setLoading(null);
      return;
    }
    setImpersonation(null);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <>
    {error && (
      <p role="alert" className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {error}
      </p>
    )}
    <div className="divide-y overflow-hidden rounded-xl border bg-card">
      {/* Same row system as Leads, Customers and Invoices; widths here match the row below. */}
      <div className="hidden items-center gap-3 bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground md:flex">
        <span className="w-7 shrink-0" />
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="w-56 shrink-0">Company</span>
          <span className="min-w-0 flex-1">Email</span>
          <span className="w-24 shrink-0">Plan</span>
          <span className="w-14 shrink-0">Leads</span>
          <span className="w-20 shrink-0">Status</span>
        </div>
        <span className="w-24 shrink-0 text-right">Action</span>
      </div>
      {companies.map((company) => {
        const isActive = currentImpersonation === company.id;
        return (
          <div
            key={company.id}
            className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-muted/50"
          >
            {company.logo_url ? (
              <img
                src={company.logo_url}
                alt={company.name}
                className="size-7 shrink-0 rounded-full bg-white object-contain p-0.5 ring-1 ring-border"
              />
            ) : (
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold">
                {company.name.charAt(0).toUpperCase()}
              </div>
            )}

            {/* Phone: name and status on line one, email, plan and leads on line two.
                From md the two lines dissolve into one row of columns. */}
            <div className="min-w-0 flex-1 md:flex md:items-center md:gap-3">
              <div className="flex min-w-0 items-center gap-2 md:contents">
                <span className="truncate text-sm font-medium md:order-1 md:w-56 md:shrink-0">
                  {company.name}
                </span>
                <span className="shrink-0 md:order-5 md:w-20">
                  {company.onboarding_complete ? (
                    <Badge variant="default">Active</Badge>
                  ) : (
                    <Badge variant="outline">Setup</Badge>
                  )}
                </span>
              </div>
              <div className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-muted-foreground md:contents">
                <span className="truncate md:order-2 md:min-w-0 md:flex-1 md:text-sm" title={company.email}>
                  {company.email}
                </span>
                <span className="shrink-0 md:order-3 md:w-24">
                  <Badge variant="secondary">
                    {company.plan?.replace("_", " ") ?? "widget"}
                  </Badge>
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums md:order-4 md:w-14 md:text-sm md:text-foreground">
                  {company.leadCount}
                  <span className="md:hidden"> leads</span>
                </span>
              </div>
            </div>

            <div className="shrink-0 md:w-24 md:text-right">
              {isActive ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="pointer-coarse:h-11 pointer-coarse:px-4"
                  onClick={handleExit}
                  disabled={loading === "exit"}
                >
                  {loading === "exit" ? "Exiting..." : "Exit"}
                </Button>
              ) : (
                <Button
                  size="sm"
                  className="pointer-coarse:h-11 pointer-coarse:px-4"
                  onClick={() => handleEnter(company)}
                  disabled={loading === company.id}
                >
                  {loading === company.id ? "Entering..." : "Enter"}
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
}
