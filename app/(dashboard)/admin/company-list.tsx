"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
  const [loading, setLoading] = useState<string | null>(null);

  async function handleEnter(companyId: string) {
    setLoading(companyId);
    await fetch("/api/admin/impersonate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId }),
    });
    router.push("/dashboard");
    router.refresh();
  }

  async function handleExit() {
    setLoading("exit");
    await fetch("/api/admin/impersonate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId: null }),
    });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Company</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Plan</TableHead>
          <TableHead>Leads</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {companies.map((company) => {
          const isActive = currentImpersonation === company.id;
          return (
            <TableRow key={company.id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  {company.logo_url ? (
                    <img
                      src={company.logo_url}
                      alt={company.name}
                      className="size-8 shrink-0 rounded-full bg-white object-contain p-0.5 ring-1 ring-border"
                    />
                  ) : (
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">
                      {company.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="font-medium">{company.name}</span>
                </div>
              </TableCell>
              <TableCell>{company.email}</TableCell>
              <TableCell>
                <Badge variant="secondary">
                  {company.plan?.replace("_", " ") ?? "widget"}
                </Badge>
              </TableCell>
              <TableCell>{company.leadCount}</TableCell>
              <TableCell>
                {company.onboarding_complete ? (
                  <Badge variant="default">Active</Badge>
                ) : (
                  <Badge variant="outline">Setup</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                {isActive ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExit}
                    disabled={loading === "exit"}
                  >
                    {loading === "exit" ? "Exiting..." : "Exit"}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => handleEnter(company.id)}
                    disabled={loading === company.id}
                  >
                    {loading === company.id ? "Entering..." : "Enter"}
                  </Button>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
