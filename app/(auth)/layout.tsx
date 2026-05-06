import { Bug } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2">
          <Bug className="size-6 text-primary" />
          <span className="text-xl font-semibold tracking-tight">
            PestDesk
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
