"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const steps = [
  { number: 1, label: "Business Profile", href: "/setup/profile" },
  { number: 2, label: "Import Business", href: "/setup/import" },
  { number: 3, label: "AI Persona", href: "/setup/persona" },
  { number: 4, label: "Services & Pricing", href: "/setup/services" },
  { number: 5, label: "Connect Calendar", href: "/setup/calendar" },
  { number: 6, label: "Get Widget Code", href: "/setup/widget" },
] as const;

interface SetupWizardProps {
  currentStep: 1 | 2 | 3 | 4 | 5 | 6;
}

export function SetupWizard({ currentStep }: SetupWizardProps) {
  return (
    <nav className="mb-8">
      <ol className="flex items-center gap-0">
        {steps.map((step, i) => {
          const isActive = step.number === currentStep;
          const isCompleted = step.number < currentStep;

          return (
            <li key={step.number} className="flex items-center">
              {i > 0 && (
                <div
                  className={cn(
                    "h-0.5 w-8 sm:w-14",
                    isCompleted || isActive
                      ? "bg-primary"
                      : "bg-muted-foreground/25"
                  )}
                />
              )}

              <Link
                href={step.href}
                className="group flex flex-col items-center gap-1.5"
              >
                <div
                  className={cn(
                    "flex size-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors",
                    isCompleted &&
                      "border-primary bg-primary text-primary-foreground",
                    isActive &&
                      "border-primary bg-primary/10 text-primary",
                    !isCompleted &&
                      !isActive &&
                      "border-muted-foreground/30 text-muted-foreground"
                  )}
                >
                  {isCompleted ? (
                    <Check className="size-4" />
                  ) : (
                    step.number
                  )}
                </div>

                <span
                  className={cn(
                    "text-xs font-medium whitespace-nowrap",
                    isActive
                      ? "text-foreground"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                >
                  {step.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
