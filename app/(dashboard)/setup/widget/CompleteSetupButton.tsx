"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export function CompleteSetupButton({ companyId }: { companyId: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [completing, setCompleting] = useState(false);

  async function handleComplete() {
    setCompleting(true);
    try {
      const { error } = await supabase
        .from("companies")
        .update({ onboarding_complete: true })
        .eq("id", companyId);

      if (error) throw error;
      toast.success("Setup complete!");
      router.push("/dashboard");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to complete setup"
      );
    } finally {
      setCompleting(false);
    }
  }

  return (
    <div className="flex justify-end pt-2">
      <Button onClick={handleComplete} disabled={completing}>
        {completing && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        Complete Setup
      </Button>
    </div>
  );
}
