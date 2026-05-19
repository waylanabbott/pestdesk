import { Bug, MessageSquare, Receipt, Calendar, BarChart3 } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      {/* Branded left panel — hidden on mobile */}
      <div className="hidden w-[480px] shrink-0 flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-white/20">
            <Bug className="size-5" />
          </div>
          <span className="text-xl font-bold tracking-tight">PestDesk</span>
        </div>

        <div className="space-y-6">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            The modern way to run your pest control business.
          </h2>
          <div className="space-y-4">
            {[
              { icon: MessageSquare, text: "AI chat widget captures leads 24/7" },
              { icon: Receipt, text: "Invoicing, payments, and contracts in one place" },
              { icon: Calendar, text: "Schedule visits and manage technicians" },
              { icon: BarChart3, text: "Dashboard insights at a glance" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-md bg-white/10">
                  <Icon className="size-4" />
                </div>
                <span className="text-sm font-medium text-white/90">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-white/50">
          &copy; {new Date().getFullYear()} PestDesk. All rights reserved.
        </p>
      </div>

      {/* Form side */}
      <div className="flex flex-1 flex-col items-center justify-center bg-muted/40 px-4">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile logo — hidden on desktop */}
          <div className="flex items-center justify-center gap-2 lg:hidden">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary">
              <Bug className="size-4 text-primary-foreground" />
            </div>
            <span className="text-xl font-semibold tracking-tight">PestDesk</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
