"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Bug,
  LayoutDashboard,
  Users,
  UserCheck,
  Settings,
  LogOut,
  Menu,
  X,

  ShieldAlert,
  Calendar,
  Route,
  Receipt,
  FileText,
  BarChart3,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/customers", label: "Customers", icon: UserCheck },
  { href: "/invoices", label: "Invoices", icon: Receipt },
  { href: "/contracts", label: "Contracts", icon: FileText },
  { href: "/schedule", label: "Schedule", icon: Calendar },
  { href: "/routes", label: "Routes", icon: Route },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

const adminNavItems = [
  { href: "/admin", label: "Admin", icon: ShieldAlert },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [impersonating, setImpersonating] = useState<{
    id: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    const supabase = createClient();

    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      const { data: company } = await supabase
        .from("companies")
        .select("name, logo_url")
        .eq("user_id", user.id)
        .single();

      if (company) {
        setCompanyName(company.name);
        setLogoUrl(company.logo_url);
      }

      const adminRes = await fetch("/api/admin/status");
      const adminData = await adminRes.json();
      if (adminData.admin) {
        setIsAdmin(true);
        if (adminData.impersonatingId && adminData.impersonatingName) {
          setImpersonating({
            id: adminData.impersonatingId,
            name: adminData.impersonatingName,
          });
          setCompanyName(adminData.impersonatingName);
          setLogoUrl(adminData.impersonatingLogo ?? null);
        } else if (!company) {
          setCompanyName("PestDesk Admin");
        }
      }

      setAuthChecked(true);
    }

    checkAuth();
  }, [router, pathname]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="size-6 motion-safe:animate-spin rounded-full border-2 border-primary border-t-transparent" role="status" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-card transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center gap-2.5 px-5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary">
            <Bug className="size-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold tracking-tight">
            PestDesk
          </span>
          <button
            aria-label="Close navigation menu"
            className="ml-auto rounded-md p-1 hover:bg-muted lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>

        {companyName && (
          <div className="mx-3 mt-1 mb-2 flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={companyName}
                className="size-8 shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-border"
              />
            ) : (
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                {companyName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{companyName}</p>
              {impersonating ? (
                <p className="truncate text-[11px] text-muted-foreground">Viewing as client</p>
              ) : (
                <p className="truncate text-[11px] text-muted-foreground">Business account</p>
              )}
            </div>
          </div>
        )}

        <Separator className="mx-3" />

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <item.icon className={`size-4 ${isActive ? "" : "group-hover:text-foreground"}`} />
                {item.label}
              </Link>
            );
          })}
          {isAdmin && (
            <>
              <Separator className="my-2" />
              {adminNavItems.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <item.icon className={`size-4 ${isActive ? "" : "group-hover:text-foreground"}`} />
                    {item.label}
                  </Link>
                );
              })}
            </>
          )}
        </nav>

        <div className="mt-auto px-3 py-3">
          <Separator className="mb-3" />
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
            onClick={handleSignOut}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div id="main-content" className="flex flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex h-14 items-center border-b px-4 lg:hidden">
          <button aria-label="Open navigation menu" onClick={() => setSidebarOpen(true)}>
            <Menu className="size-5" />
          </button>
          <div className="ml-3 flex items-center gap-2">
            <Bug className="size-4 text-primary" />
            <span className="text-sm font-semibold">PestDesk</span>
          </div>
        </header>

        {impersonating && (
          <div className="flex items-center justify-between border-b border-primary/20 bg-primary/5 px-4 py-1.5 text-sm">
            <div className="flex items-center gap-2 text-primary">
              <ShieldAlert className="size-3.5" />
              <span className="font-medium">
                Viewing as <strong>{impersonating.name}</strong>
              </span>
            </div>
            <button
              className="rounded-md px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
              onClick={async () => {
                await fetch("/api/admin/impersonate", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ companyId: null }),
                });
                setImpersonating(null);
                router.push("/dashboard");
                router.refresh();
              }}
            >
              Exit
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto bg-muted/30 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
