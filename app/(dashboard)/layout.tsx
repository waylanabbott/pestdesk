"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ImpersonationContext, type ImpersonatedCompany } from "./impersonation-context";
import { EmailVerificationBanner } from "@/components/dashboard/EmailVerificationBanner";
import {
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

const NAV_LINK =
  "group flex min-h-9 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-hivis pointer-coarse:min-h-11";
// The hi-vis bar on the left edge is what marks the current page.
const NAV_LINK_ACTIVE =
  "bg-ink-soft text-on-ink shadow-[inset_3px_0_0_var(--hivis)]";
const NAV_LINK_IDLE =
  "text-on-ink-muted hover:bg-ink-soft hover:text-on-ink active:bg-ink-line";
const ICON_BUTTON =
  "flex size-9 items-center justify-center rounded-md outline-none transition-colors hover:bg-ink-soft active:bg-ink-line focus-visible:ring-2 focus-visible:ring-hivis pointer-coarse:size-11";
const WORDMARK =
  "flex items-center gap-1.5 text-xl font-extrabold tracking-tight text-on-ink after:size-2 after:rounded-full after:bg-hivis after:content-['']";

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
  // Assume verified until loaded, so the banner doesn't flash for everyone.
  const [emailVerified, setEmailVerified] = useState(true);
  const [impersonating, setImpersonating] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // The signed-in user's own company, shown again when impersonation ends.
  const ownCompany = useRef<{ name: string; logoUrl: string | null } | null>(null);

  const applyImpersonation = useCallback((company: ImpersonatedCompany | null) => {
    setImpersonating(company ? { id: company.id, name: company.name } : null);
    setCompanyName(company?.name ?? ownCompany.current?.name ?? "PestDesk Admin");
    setLogoUrl(company ? company.logoUrl : (ownCompany.current?.logoUrl ?? null));
  }, []);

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
        .select("name, logo_url, email_verified_at")
        .eq("user_id", user.id)
        .single();

      if (company) {
        setEmailVerified(!!company.email_verified_at);
        ownCompany.current = { name: company.name, logoUrl: company.logo_url };
        setCompanyName(company.name);
        setLogoUrl(company.logo_url);
      }

      const adminRes = await fetch("/api/admin/status");
      const adminData = await adminRes.json();
      if (adminData.admin) {
        setIsAdmin(true);
        applyImpersonation(
          adminData.impersonatingId && adminData.impersonatingName
            ? {
                id: adminData.impersonatingId,
                name: adminData.impersonatingName,
                logoUrl: adminData.impersonatingLogo ?? null,
              }
            : null
        );
      }

      setAuthChecked(true);
    }

    checkAuth();
  }, [router, pathname, applyImpersonation]);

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
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-ink-line bg-ink text-on-ink transition-transform motion-reduce:transition-none lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 shrink-0 items-center px-5">
          <span className={WORDMARK}>PestDesk</span>
          <button
            aria-label="Close navigation menu"
            className={`-mr-2 ml-auto lg:hidden ${ICON_BUTTON}`}
            onClick={() => setSidebarOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>

        {companyName && (
          <div className="mx-3 mt-1 mb-2 flex shrink-0 items-center gap-3 rounded-lg bg-ink-soft px-3 py-2.5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={companyName}
                className="size-8 shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-ink-line"
              />
            ) : (
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-hivis text-xs font-bold text-ink">
                {companyName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{companyName}</p>
              {impersonating ? (
                <p className="truncate text-[11px] text-on-ink-muted">Viewing as client</p>
              ) : (
                <p className="truncate text-[11px] text-on-ink-muted">Business account</p>
              )}
            </div>
          </div>
        )}

        <Separator className="mx-3 bg-ink-line" />

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                aria-current={isActive ? "page" : undefined}
                className={`${NAV_LINK} ${isActive ? NAV_LINK_ACTIVE : NAV_LINK_IDLE}`}
              >
                <item.icon className={`size-4 ${isActive ? "text-hivis" : ""}`} />
                {item.label}
              </Link>
            );
          })}
          {isAdmin && (
            <>
              <Separator className="my-2 bg-ink-line" />
              {adminNavItems.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`${NAV_LINK} ${isActive ? NAV_LINK_ACTIVE : NAV_LINK_IDLE}`}
                  >
                    <item.icon className={`size-4 ${isActive ? "text-hivis" : ""}`} />
                    {item.label}
                  </Link>
                );
              })}
            </>
          )}
        </nav>

        <div className="mt-auto shrink-0 px-3 py-3">
          <Separator className="mb-3 bg-ink-line" />
          <Button
            variant="ghost"
            size="sm"
            className="h-9 w-full justify-start gap-3 px-3 text-sm text-on-ink-muted pointer-coarse:h-11 hover:bg-ink-soft hover:text-on-ink active:bg-ink-line focus-visible:ring-hivis"
            onClick={handleSignOut}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div id="main-content" className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex h-14 items-center gap-2 bg-ink px-4 text-on-ink lg:hidden">
          <button
            aria-label="Open navigation menu"
            className={`-ml-2 ${ICON_BUTTON}`}
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <span className={WORDMARK}>PestDesk</span>
        </header>

        {!impersonating && <EmailVerificationBanner verified={emailVerified} />}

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
                applyImpersonation(null);
                router.push("/dashboard");
                router.refresh();
              }}
            >
              Exit
            </button>
          </div>
        )}

        <main className="min-w-0 flex-1 overflow-x-clip bg-muted/30 p-4 lg:p-6">
          <ImpersonationContext.Provider value={applyImpersonation}>
            {children}
          </ImpersonationContext.Provider>
        </main>
      </div>
    </div>
  );
}
