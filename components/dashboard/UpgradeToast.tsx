"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

const PLAN_NAMES: Record<string, string> = {
  starter: "Starter",
  pro: "Pro",
  business: "Business",
};

export function UpgradeToast() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const upgraded = searchParams.get("upgraded");

  useEffect(() => {
    if (upgraded) {
      const planName = PLAN_NAMES[upgraded] ?? upgraded;
      toast.success(`You're now on the ${planName} plan. Your 14-day trial has started.`);
      router.replace("/dashboard", { scroll: false });
    }
  }, [upgraded, router]);

  return null;
}
