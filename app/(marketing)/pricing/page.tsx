import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

const plans = [
  {
    key: "widget",
    name: "PestDesk Widget",
    price: 149,
    description: "AI chat widget for your existing website",
    features: [
      "AI-powered chat widget",
      "Lead intake & qualification",
      "Google Calendar integration",
      "Automated booking",
      "Email notifications",
      "Analytics dashboard",
      "14-day free trial",
    ],
    cta: "Start Free Trial",
    popular: false,
  },
  {
    key: "full_site",
    name: "PestDesk Full Site",
    price: 299,
    description: "Complete AI-powered website + all features",
    features: [
      "Everything in Widget",
      "AI-powered full website",
      "Voice call handling",
      "SMS follow-up sequences",
      "PestRoutes integration",
      "Priority support",
      "14-day free trial",
    ],
    cta: "Start Free Trial",
    popular: true,
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Simple, transparent pricing
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Start with a 14-day free trial. No credit card required.
        </p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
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
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <ul className="flex-1 space-y-2">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <svg
                      className="mt-0.5 h-4 w-4 shrink-0 text-green-600"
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
              <a href="/signup" className="mt-6 block">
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
