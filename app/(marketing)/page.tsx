import Link from "next/link";
import { ClipboardList, MessageSquareOff, PhoneMissed } from "lucide-react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HeroDemo } from "./home-motion";
import styles from "./home.module.css";
import shared from "./marketing.module.css";

const PAINS = [
  {
    icon: PhoneMissed,
    title: "Missed calls = missed revenue",
    text: "You're on a job and can't pick up. That homeowner calls the next company on Google instead.",
  },
  {
    icon: MessageSquareOff,
    title: "Website visitors leave",
    text: 'Someone lands on your site at 9pm with a roach problem. No one\'s there to say "we can help."',
  },
  {
    icon: ClipboardList,
    title: "Admin eats your day",
    text: "Scheduling, follow-ups, reminders — you started a pest control company, not a call center.",
  },
];

const STEPS = [
  {
    title: "Create your account",
    text: "Tell us about your business, your services, and your service area. We configure your AI agent to sound like you.",
  },
  {
    title: "Add the widget",
    text: "Drop a single script tag on your website. PestDesk appears as a chat bubble — ready to greet every visitor.",
    code: '<script src="…/embed.js"></script>',
  },
  {
    title: "Watch leads roll in",
    text: "Your dashboard fills up with qualified leads, booked appointments, and conversation transcripts. No extra work.",
  },
];

const FEATURES = [
  {
    title: "AI Chat Widget",
    text: "Answers visitor questions, qualifies leads, and books appointments 24/7 — in your company's voice.",
  },
  {
    title: "AI Voice Agent",
    text: "Picks up when you can't. Handles inbound calls with natural conversation, takes details, and schedules jobs.",
  },
  {
    title: "Smart Scheduling",
    text: "Syncs with Google Calendar. Finds open slots, books appointments, and sends confirmation emails automatically.",
  },
  {
    title: "SMS Follow-ups",
    text: "Automatic appointment reminders and follow-up texts keep customers in the loop without any manual work.",
  },
  {
    title: "Analytics Dashboard",
    text: "See every lead, conversation, and booking in one place. Track what's converting and where visitors come from.",
  },
  {
    title: "Recurring Services",
    text: "Set quarterly treatments on autopilot. PestDesk schedules the next visit and notifies the homeowner for you.",
  },
];

const PLANS = [
  { name: "Starter", price: "$99", limit: "Up to 200 customers", includes: "CRM + invoicing + AI chat widget", side: -1 },
  { name: "Pro", price: "$199", limit: "Up to 1,000 customers", includes: "Everything + voice agent + SMS reminders", side: 0, popular: true },
  { name: "Business", price: "$349", limit: "Unlimited customers", includes: "Everything + online payments + batch invoicing", side: 1 },
];

const QUOTE =
  "“We were losing 3-4 calls a day while out on jobs. PestDesk picks up every one of them now. It paid for itself in the first week.”";

const vars = (values: Record<string, number>) => values as React.CSSProperties;

export default async function LandingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <>
      {/* Hero */}
      <section className={`${styles.hero} ${shared.inkGround}`}>
        <div className={`${shared.wrap} ${styles.heroGrid}`}>
          <div>
            <span className={`${shared.chip} ${shared.follow}`} style={vars({ "--i": 0 })}>
              Built for pest control companies
            </span>
            <h1 className={shared.h1}>
              <span className={shared.line}>
                <span style={vars({ "--i": 0 })}>Your AI</span>
              </span>
              <span className={shared.line}>
                <span style={vars({ "--i": 1 })}>front desk.</span>
              </span>
              <span className={shared.line}>
                <span className={shared.accent} style={vars({ "--i": 2 })}>
                  Always on.
                </span>
              </span>
              <span className={shared.line}>
                <span className={shared.accent} style={vars({ "--i": 3 })}>
                  Always booking.
                </span>
              </span>
            </h1>
            <p className={`${styles.lead} ${shared.follow}`} style={vars({ "--i": 1 })}>
              PestDesk answers your website visitors and phone calls with AI —
              qualifying leads, booking appointments, and following up
              automatically. You handle the bugs, we handle the phones.
            </p>
            <div className={`${styles.ctaRow} ${shared.follow}`} style={vars({ "--i": 2 })}>
              <Link href="/signup" className={`${shared.btn} ${shared.btnHivis}`}>
                Start Free Trial
              </Link>
              <Link href="/pricing" className={`${shared.btn} ${shared.btnGhost}`}>
                See Pricing
              </Link>
            </div>
            <p className={`${styles.fine} ${shared.follow}`} style={vars({ "--i": 3 })}>
              14-day free trial &middot; No credit card required
            </p>
          </div>
          <HeroDemo />
        </div>
      </section>

      {/* Pain Points */}
      <section className={styles.pain}>
        <div className={`${shared.wrap} ${styles.painGrid}`}>
          <h2 className={`${shared.h2} ${shared.arriveRise}`} data-arrive>
            Sound familiar?
          </h2>
          <div className={styles.painList}>
            {PAINS.map((item, index) => (
              <div
                key={item.title}
                className={`${styles.painRow} ${shared.arriveWipe}`}
                style={vars({ "--i": index })}
                data-arrive
              >
                <span className={styles.painIcon}>
                  <item.icon size={20} aria-hidden="true" />
                </span>
                <div>
                  <h3 className={styles.painTitle}>{item.title}</h3>
                  <p className={styles.painText}>{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className={styles.steps}>
        <div className={shared.wrap}>
          <h2 className={`${shared.h2} ${shared.arriveRise}`} data-arrive>
            Up and running in 10 minutes
          </h2>
          <p className={`${shared.sub} ${shared.muted}`}>
            Sign up, paste one line of code on your site, and PestDesk starts
            working for you.
          </p>
          <ol className={styles.route} data-arrive>
            <li className={styles.routeLine} aria-hidden="true" />
            {STEPS.map((item, index) => (
              <li key={item.title} className={styles.stop} style={vars({ "--i": index })}>
                <span className={styles.stopNo}>{index + 1}</span>
                <h3 className={styles.stopTitle}>{item.title}</h3>
                <p className={styles.stopText}>{item.text}</p>
                {item.code && <code className={styles.code}>{item.code}</code>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section className={`${styles.work} ${shared.inkGround}`}>
        <div className={`${shared.wrap} ${styles.workGrid}`}>
          <div className={styles.workHead}>
            <h2 className={`${shared.h2} ${shared.arriveRise}`} data-arrive>
              Everything you need to never miss a lead
            </h2>
          </div>
          <div className={styles.sheet} data-arrive>
            <div className={styles.sheetHead}>
              <span>Work order</span>
              <span>Handled by PestDesk</span>
            </div>
            {FEATURES.map((feature, index) => (
              <div key={feature.title} className={styles.check}>
                <svg
                  className={styles.box}
                  viewBox="0 0 24 24"
                  fill="none"
                  style={vars({ "--i": index })}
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
                <div>
                  <h3 className={styles.checkTitle}>{feature.title}</h3>
                  <p className={styles.checkText}>{feature.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Social Proof / Quote */}
      <section className={styles.quote}>
        <div className={shared.wrap}>
          <blockquote className={styles.quoteText}>
            {QUOTE.split(" ").map((word, index) => (
              <span key={index} style={vars({ "--w": index })}>
                {word}{" "}
              </span>
            ))}
          </blockquote>
          <p className={styles.quoteBy}>— Pest control operator, Utah</p>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className={styles.pricing}>
        <div className={shared.wrap}>
          <h2 className={`${shared.h2} ${shared.arriveRise}`} data-arrive>
            Pricing that scales with your business
          </h2>
          <p className={`${shared.sub} ${shared.muted}`}>
            Invoicing, CRM, scheduling, and AI — all in one platform.
            No hidden fees.
          </p>
          <div className={shared.tickets} data-arrive>
            {PLANS.map((plan, index) => (
              <div
                key={plan.name}
                className={`${shared.ticket} ${plan.popular ? shared.ticketPro : ""}`}
                style={vars({ "--i": index, "--side": plan.side })}
              >
                <div className={shared.ticketBody}>
                  <div className={shared.planRow}>
                    <p className={shared.plan}>{plan.name}</p>
                    {plan.popular && <span className={shared.popular}>Popular</span>}
                  </div>
                  <p className={shared.price}>
                    {plan.price}
                    <span className={shared.per}>/mo</span>
                  </p>
                  <p className={shared.limit}>{plan.limit}</p>
                  <p className={shared.includes}>{plan.includes}</p>
                </div>
              </div>
            ))}
          </div>
          <div className={styles.pricingCta}>
            <Link href="/pricing" className={`${shared.btn} ${shared.btnGreen}`}>
              See Full Pricing
            </Link>
            <span>14-day free trial &middot; Cancel anytime</span>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className={styles.final}>
        <div className={shared.wrap}>
          <h2 className={`${styles.finalTitle} ${shared.arriveRise}`} data-arrive>
            Stop losing leads to your voicemail
          </h2>
          <div className={styles.finalRow}>
            <Link
              href="/signup"
              className={`${shared.btn} ${shared.btnInk} ${styles.magnet}`}
              data-magnetic
            >
              Get Started Free
            </Link>
            <p className={styles.finalText}>
              Join pest control companies that are booking more jobs with less
              work. Set up takes 10 minutes.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={shared.foot}>
        <div className={`${shared.wrap} ${shared.footRow}`}>
          <p>&copy; {new Date().getFullYear()} PestDesk. All rights reserved.</p>
          <div className={shared.footLinks}>
            <Link href="/pricing" className={shared.footLink}>
              Pricing
            </Link>
            <Link href="/tos" className={shared.footLink}>
              Terms
            </Link>
            <Link href="/privacy" className={shared.footLink}>
              Privacy
            </Link>
            <Link href="/accessibility" className={shared.footLink}>
              Accessibility
            </Link>
            <a href="mailto:hello@pestdesk.ai" className={shared.footLink}>
              Contact
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
