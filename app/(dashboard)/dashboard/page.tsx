import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowRight, Users, CalendarCheck, FileText, TrendingUp } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (!company) {
    redirect("/setup");
  }

  // Load lead stats
  const { count: totalLeads } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id);

  const { count: bookedCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .eq("status", "booked");

  const { count: quotedCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .eq("status", "quoted");

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const { count: recentCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .gte("created_at", sevenDaysAgo.toISOString());

  const { data: recentLeads } = await supabase
    .from("leads")
    .select("*")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(10);

  const total = totalLeads ?? 0;
  const booked = bookedCount ?? 0;
  const quoted = quotedCount ?? 0;
  const recent = recentCount ?? 0;
  const conversionRate = total > 0 ? Math.round((booked / total) * 100) : 0;

  const statusColor: Record<string, "default" | "secondary" | "outline"> = {
    new: "outline",
    quoted: "secondary",
    booked: "default",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Overview of your pest control leads
        </p>
      </div>

      {/* Onboarding banner */}
      {!company.onboarding_complete && (
        <Link
          href="/setup"
          className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm transition-colors hover:bg-primary/10"
        >
          <span>
            <strong>Finish setting up your account</strong> to start receiving
            leads.
          </span>
          <ArrowRight className="size-4 text-primary" />
        </Link>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Leads
            </CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{total}</div>
            <p className="text-xs text-muted-foreground">
              {recent} in last 7 days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Booked
            </CardTitle>
            <CalendarCheck className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{booked}</div>
            <p className="text-xs text-muted-foreground">
              Confirmed appointments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Quoted
            </CardTitle>
            <FileText className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{quoted}</div>
            <p className="text-xs text-muted-foreground">
              Awaiting customer response
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Conversion Rate
            </CardTitle>
            <TrendingUp className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{conversionRate}%</div>
            <p className="text-xs text-muted-foreground">
              Leads to booked ratio
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent leads table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Leads</CardTitle>
        </CardHeader>
        <CardContent>
          {recentLeads && recentLeads.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentLeads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell className="font-medium">{lead.name}</TableCell>
                    <TableCell>{lead.phone ?? "-"}</TableCell>
                    <TableCell>{lead.service_type ?? "-"}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          statusColor[lead.status as string] ?? "outline"
                        }
                      >
                        {lead.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(lead.created_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No leads yet. Share your widget to start capturing leads.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
