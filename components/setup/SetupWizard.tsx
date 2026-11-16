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
  const current = steps[currentStep - 1];

  return (
    <nav className="mb-8" aria-label="Setup progress">
      {/* Phone: one line of text and a segmented bar. Each segment still links to its step. */}
      <div className="sm:hidden">
        <p className="text-sm font-medium">
          <span className="text-muted-foreground">
            Step {currentStep} of {steps.length}:
          </span>{" "}
          {current.label}
        </p>
        <ol className="mt-1 flex gap-1">
          {steps.map((step) => {
            const reached = step.number <= currentStep;

            return (
              <li key={step.number} className="min-w-0 flex-1">
                <Link
                  href={step.href}
                  aria-label={`Step ${step.number}: ${step.label}`}
                  aria-current={step.number === currentStep ? "step" : undefined}
                  className="flex h-6 items-center rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-11"
                >
                  <span
                    className={cn(
                      "h-1.5 w-full rounded-full",
                      reached ? "bg-primary" : "bg-muted-foreground/25"
                    )}
                  />
                </Link>
              </li>
            );
          })}
        </ol>
      </div>

      {/* sm and up: six equal columns, so the stepper always fits its container. */}
      <ol className="hidden grid-cols-6 sm:grid">
        {steps.map((step, i) => {
          const isActive = step.number === currentStep;
          const isCompleted = step.number < currentStep;

          return (
            <li key={step.number} className="relative min-w-0">
              {i > 0 && (
                <div
                  className={cn(
                    "absolute top-[17px] right-[calc(50%+22px)] left-[calc(-50%+22px)] h-0.5",
                    isCompleted || isActive
                      ? "bg-primary"
                      : "bg-muted-foreground/25"
                  )}
                />
              )}

              <Link
                href={step.href}
                aria-current={isActive ? "step" : undefined}
                className="group flex flex-col items-center gap-1.5 rounded-md px-1 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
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
                    "text-xs leading-tight font-medium text-balance",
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
