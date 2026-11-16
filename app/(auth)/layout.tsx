import { MessageSquare, Receipt, Calendar, BarChart3 } from "lucide-react";

// Same wordmark as the dashboard sidebar: white type with the hi-vis dot.
const WORDMARK =
  "flex items-center gap-1.5 text-xl font-extrabold tracking-tight text-on-ink after:size-2 after:rounded-full after:bg-hivis after:content-['']";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      {/* Branded left panel — hidden on mobile */}
      <div className="hidden w-[480px] shrink-0 flex-col justify-between bg-ink p-10 text-on-ink lg:flex">
        <span className={WORDMARK}>PestDesk</span>

        <div className="space-y-6">
          <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight">
            The modern way to run your{" "}
            <span className="text-hivis">pest control business.</span>
          </h2>
          <div className="space-y-4">
            {[
              { icon: MessageSquare, text: "AI chat widget captures leads 24/7" },
              { icon: Receipt, text: "Invoicing, payments, and contracts in one place" },
              { icon: Calendar, text: "Schedule visits and manage technicians" },
              { icon: BarChart3, text: "Dashboard insights at a glance" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-ink-soft text-hivis">
                  <Icon className="size-4" />
                </div>
                <span className="text-sm font-medium text-on-ink-muted">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-on-ink-muted">
          &copy; {new Date().getFullYear()} PestDesk. All rights reserved.
        </p>
      </div>

      {/* Form side */}
      <div className="flex min-w-0 flex-1 flex-col bg-muted/40">
        {/* Phone header, same ink bar as the dashboard — hidden on desktop */}
        <div className="flex h-14 shrink-0 items-center bg-ink px-4 lg:hidden">
          <span className={WORDMARK}>PestDesk</span>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </div>
  );
}
