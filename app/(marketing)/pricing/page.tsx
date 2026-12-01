import Link from "next/link";
import shared from "../marketing.module.css";
import styles from "./pricing.module.css";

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

const faqs = [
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
];

const vars = (values: Record<string, number>) => values as React.CSSProperties;

export default function PricingPage() {
  return (
    <>
      <section className={`${styles.hero} ${shared.inkGround}`}>
        <div className={shared.wrap}>
          <h1 className={`${shared.h1} ${styles.title}`}>
            <span className={shared.line}>
              <span style={vars({ "--i": 0 })}>Simple pricing</span>
            </span>
            <span className={shared.line}>
              <span className={shared.accent} style={vars({ "--i": 1 })}>
                that scales with you
              </span>
            </span>
          </h1>
          <p className={`${styles.heroLead} ${shared.follow}`} style={vars({ "--i": 0 })}>
            Start with a 14-day free trial. No credit card required.
          </p>
        </div>
      </section>

      <section className={styles.plans}>
        <div className={shared.wrap}>
          <div className={`${shared.tickets} ${styles.planGrid}`} data-arrive>
            {plans.map((plan, index) => (
              <div
                key={plan.key}
                className={`${shared.ticket} ${plan.popular ? `${shared.ticketPro} ${styles.pro}` : ""}`}
                style={vars({ "--i": index, "--side": index - 1 })}
              >
                <div className={`${shared.ticketBody} ${styles.body}`}>
                  <div className={shared.planRow}>
                    <h2 className={styles.name}>{plan.name}</h2>
                    {plan.popular && (
                      <span className={shared.popular}>Most Popular</span>
                    )}
                  </div>
                  <p className={styles.desc}>{plan.description}</p>
                  <p className={shared.price}>
                    ${plan.price}
                    <span className={shared.per}>/month</span>
                  </p>
                  <p className={shared.limit}>{plan.customerLimit}</p>
                  <ul className={styles.features}>
                    {plan.features.map((feature, n) => (
                      <li key={feature} className={styles.feature}>
                        <svg
                          className={styles.tick}
                          viewBox="0 0 24 24"
                          fill="none"
                          style={vars({ "--n": n })}
                          aria-hidden="true"
                        >
                          <path
                            d="M5 12.5l4.5 4.5L19 7.5"
                            stroke="currentColor"
                            strokeWidth={3}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <a
                    href={`/signup?plan=${plan.key}`}
                    className={`${shared.btn} ${shared.btnBlock} ${plan.popular ? shared.btnInk : shared.btnOutline}`}
                  >
                    {plan.cta}
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.faq}>
        <div className={`${shared.wrap} ${styles.faqGrid}`}>
          <h2 className={`${shared.h2} ${shared.arriveRise}`} data-arrive>
            Frequently asked questions
          </h2>
          <div>
            {faqs.map((faq, index) => (
              <div
                key={faq.q}
                className={`${styles.faqRow} ${shared.arriveWipe}`}
                style={vars({ "--i": index })}
                data-arrive
              >
                <h3 className={styles.q}>{faq.q}</h3>
                <p className={styles.a}>{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className={shared.foot}>
        <div className={`${shared.wrap} ${shared.footRow}`}>
          <p>
            Questions? Email us at{" "}
            <a href="mailto:hello@pestdesk.ai" className={styles.mail}>
              hello@pestdesk.ai
            </a>
          </p>
          <div className={shared.footLinks}>
            <Link href="/tos" className={shared.footLink}>
              Terms of Service
            </Link>
            <span className={styles.sep} aria-hidden="true">
              |
            </span>
            <Link href="/privacy" className={shared.footLink}>
              Privacy Policy
            </Link>
            <span className={styles.sep} aria-hidden="true">
              |
            </span>
            <Link href="/accessibility" className={shared.footLink}>
              Accessibility
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
