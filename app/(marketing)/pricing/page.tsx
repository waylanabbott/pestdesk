import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

const plans = [
  {
    key: "starter",
    name: "Starter",
    price: 99,
    description: "For small operators getting started",
    customerLimit: "Up to 200 customers",
    features: [
      "Invoicing & payment tracking",
      "Customer management (CRM)",
      "Scheduling & routes",
      "AI chat widget",
      "200 AI conversations/mo",
      "Analytics dashboard",
      "Email invoice delivery",
    ],
    cta: "Start Free Trial",
    popular: false,
  },
  {
    key: "pro",
    name: "Pro",
    price: 199,
    description: "For growing companies that need the full toolkit",
    customerLimit: "Up to 1,000 customers",
    features: [
      "Everything in Starter",
      "AI voice agent",
      "SMS reminders",
      "1,000 AI conversations/mo",
      "Google Calendar sync",
      "Recurring service plans",
      "Priority support",
    ],
    cta: "Start Free Trial",
    popular: true,
  },
  {
    key: "business",
    name: "Business",
    price: 349,
    description: "For established companies with large customer bases",
    customerLimit: "Unlimited customers",
    features: [
      "Everything in Pro",
      "Unlimited AI conversations",
      "Online payments (Stripe Connect)",
      "Batch invoicing",
      "Route optimization",
      "Dedicated support",
    ],
    cta: "Start Free Trial",
    popular: false,
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Simple pricing that scales with you
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Start with a 14-day free trial. No credit card required.
        </p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-3">
        {plans.map((plan) => (
          <Card
            key={plan.key}
            className={`relative flex flex-col ${plan.popular ? "border-primary shadow-lg" : ""}`}
          >
            {plan.popular && (
              <Badge className="absolute -top-3 left-1/2 -translate-x-1/2">
                Most Popular
              </Badge>
            )}
            <CardHeader>
              <CardTitle className="text-xl">{plan.name}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {plan.description}
              </p>
              <div className="mt-4">
                <span className="text-4xl font-bold">${plan.price}</span>
                <span className="text-muted-foreground">/month</span>
              </div>
              <p className="mt-1 text-sm font-medium text-primary">
                {plan.customerLimit}
              </p>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <ul className="flex-1 space-y-2">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <svg
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>
              <a href={`/signup?plan=${plan.key}`} className="mt-6 block">
                <Button
                  className="w-full"
                  variant={plan.popular ? "default" : "outline"}
                  size="lg"
                >
                  {plan.cta}
                </Button>
              </a>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mx-auto mt-16 max-w-2xl">
        <h3 className="text-center text-lg font-semibold">
          Frequently asked questions
        </h3>
        <div className="mt-6 space-y-4">
          {[
            {
              q: "Can I switch plans later?",
              a: "Yes — upgrade or downgrade anytime from your dashboard. Changes take effect on your next billing cycle.",
            },
            {
              q: "What counts as an AI conversation?",
              a: "Each chat widget session or voice call counts as one conversation. If a visitor comes back later and starts a new chat, that's a new conversation.",
            },
            {
              q: "Do I need Stripe to use invoicing?",
              a: "No. You can create invoices, email them, and mark payments as received (cash, check, Zelle, etc.) without Stripe. Stripe Connect is optional and only available on the Business plan for online \"Pay Now\" links.",
            },
            {
              q: "What happens if I go over my customer or conversation limit?",
              a: "We'll let you know and give you time to upgrade. We won't cut off your service or charge overages without warning.",
            },
          ].map((faq) => (
            <div key={faq.q} className="rounded-lg border p-4">
              <p className="text-sm font-medium">{faq.q}</p>
              <p className="mt-1 text-sm text-muted-foreground">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Questions? Email us at{" "}
        <a
          href="mailto:hello@pestdesk.ai"
          className="underline hover:text-foreground"
        >
          hello@pestdesk.ai
        </a>
      </p>

      <div className="mt-6 flex justify-center gap-4 text-xs text-muted-foreground">
        <Link href="/tos" className="hover:underline">Terms of Service</Link>
        <span>|</span>
        <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
      </div>
    </div>
  );
}
