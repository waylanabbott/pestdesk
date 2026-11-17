// The subscription plans a company can choose. Safe to import from client
// components (lib/stripe.ts is server-only).
export const PLAN_LABELS = {
  starter: "Starter",
  pro: "Pro",
  business: "Business",
} as const;

export type PlanChoice = keyof typeof PLAN_LABELS;

// A plan key from a URL or request body, or null when it is not one of ours.
export function parsePlanChoice(value: unknown): PlanChoice | null {
  return typeof value === "string" && value in PLAN_LABELS ? (value as PlanChoice) : null;
}
