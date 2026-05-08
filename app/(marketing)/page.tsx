import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-green-50 via-background to-background" />
        <div className="mx-auto max-w-5xl px-4 pb-20 pt-24 text-center sm:pb-28 sm:pt-32">
          <Badge variant="secondary" className="mb-6 text-sm font-normal">
            Built for pest control companies
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Your AI front desk.
            <br />
            <span className="text-green-600">Always on. Always booking.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            PestDesk answers your website visitors and phone calls with AI —
            qualifying leads, booking appointments, and following up
            automatically. You handle the bugs, we handle the phones.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup">
              <Button size="lg" className="w-full sm:w-auto text-base px-8">
                Start Free Trial
              </Button>
            </Link>
            <Link href="/pricing">
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto text-base px-8"
              >
                See Pricing
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            14-day free trial &middot; No credit card required
          </p>
        </div>
      </section>

      {/* Pain Points */}
      <section className="border-y bg-muted/40 py-16">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">
            Sound familiar?
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {[
              {
                icon: "📞",
                title: "Missed calls = missed revenue",
                text: "You're on a job and can't pick up. That homeowner calls the next company on Google instead.",
              },
              {
                icon: "💬",
                title: "Website visitors leave",
                text: 'Someone lands on your site at 9pm with a roach problem. No one\'s there to say "we can help."',
              },
              {
                icon: "📋",
                title: "Admin eats your day",
                text: "Scheduling, follow-ups, reminders — you started a pest control company, not a call center.",
              },
            ].map((item) => (
              <Card key={item.title} className="border-0 bg-transparent shadow-none">
                <CardContent className="pt-6 text-center">
                  <div className="text-3xl">{item.icon}</div>
                  <h3 className="mt-3 font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {item.text}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">
            Up and running in 10 minutes
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-muted-foreground">
            Sign up, paste one line of code on your site, and PestDesk starts
            working for you.
          </p>
          <div className="mt-14 grid gap-10 sm:grid-cols-3">
            {[
              {
                step: "1",
                title: "Create your account",
                text: "Tell us about your business, your services, and your service area. We configure your AI agent to sound like you.",
              },
              {
                step: "2",
                title: "Add the widget",
                text: "Drop a single script tag on your website. PestDesk appears as a chat bubble — ready to greet every visitor.",
              },
              {
                step: "3",
                title: "Watch leads roll in",
                text: "Your dashboard fills up with qualified leads, booked appointments, and conversation transcripts. No extra work.",
              },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-green-600 text-sm font-bold text-white">
                  {item.step}
                </div>
                <h3 className="mt-4 font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y bg-muted/40 py-20">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">
            Everything you need to never miss a lead
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: (
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                  </svg>
                ),
                title: "AI Chat Widget",
                text: "Answers visitor questions, qualifies leads, and books appointments 24/7 — in your company's voice.",
              },
              {
                icon: (
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
                  </svg>
                ),
                title: "AI Voice Agent",
                text: "Picks up when you can't. Handles inbound calls with natural conversation, takes details, and schedules jobs.",
              },
              {
                icon: (
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                  </svg>
                ),
                title: "Smart Scheduling",
                text: "Syncs with Google Calendar. Finds open slots, books appointments, and sends confirmation emails automatically.",
              },
              {
                icon: (
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z" />
                  </svg>
                ),
                title: "SMS Follow-ups",
                text: "Automatic appointment reminders and follow-up texts keep customers in the loop without any manual work.",
              },
              {
                icon: (
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
                  </svg>
                ),
                title: "Analytics Dashboard",
                text: "See every lead, conversation, and booking in one place. Track what's converting and where visitors come from.",
              },
              {
                icon: (
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 0 0-3.7-3.7 48.678 48.678 0 0 0-7.324 0 4.006 4.006 0 0 0-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 0 0 3.7 3.7 48.656 48.656 0 0 0 7.324 0 4.006 4.006 0 0 0 3.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3-3 3" />
                  </svg>
                ),
                title: "Recurring Services",
                text: "Set quarterly treatments on autopilot. PestDesk schedules the next visit and notifies the homeowner for you.",
              },
            ].map((feature) => (
              <Card key={feature.title} className="border bg-background">
                <CardContent className="pt-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 text-green-700">
                    {feature.icon}
                  </div>
                  <h3 className="mt-4 font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {feature.text}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Social Proof / Quote */}
      <section className="py-20">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <div className="text-4xl">🐜</div>
          <blockquote className="mt-6 text-xl font-medium italic leading-relaxed">
            &ldquo;We were losing 3-4 calls a day while out on jobs. PestDesk
            picks up every one of them now. It paid for itself in the first
            week.&rdquo;
          </blockquote>
          <p className="mt-4 text-sm text-muted-foreground">
            — Pest control operator, Utah
          </p>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="border-t bg-muted/40 py-20">
        <div className="mx-auto max-w-5xl px-4 text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Pricing that scales with your business
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Invoicing, CRM, scheduling, and AI — all in one platform.
            No hidden fees.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-3 sm:max-w-3xl sm:mx-auto">
            <Card className="text-left">
              <CardContent className="pt-6">
                <p className="text-sm font-medium text-muted-foreground">Starter</p>
                <p className="mt-1 text-3xl font-bold">
                  $99<span className="text-base font-normal text-muted-foreground">/mo</span>
                </p>
                <p className="mt-1 text-xs font-medium text-primary">Up to 200 customers</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  CRM + invoicing + AI chat widget
                </p>
              </CardContent>
            </Card>
            <Card className="text-left border-green-600 shadow-md">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">Pro</p>
                  <Badge className="bg-green-600 text-white hover:bg-green-700">Popular</Badge>
                </div>
                <p className="mt-1 text-3xl font-bold">
                  $199<span className="text-base font-normal text-muted-foreground">/mo</span>
                </p>
                <p className="mt-1 text-xs font-medium text-primary">Up to 1,000 customers</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Everything + voice agent + SMS reminders
                </p>
              </CardContent>
            </Card>
            <Card className="text-left">
              <CardContent className="pt-6">
                <p className="text-sm font-medium text-muted-foreground">Business</p>
                <p className="mt-1 text-3xl font-bold">
                  $349<span className="text-base font-normal text-muted-foreground">/mo</span>
                </p>
                <p className="mt-1 text-xs font-medium text-primary">Unlimited customers</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Everything + online payments + batch invoicing
                </p>
              </CardContent>
            </Card>
          </div>
          <div className="mt-8">
            <Link href="/pricing">
              <Button size="lg" className="px-8">
                See Full Pricing
              </Button>
            </Link>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            14-day free trial &middot; Cancel anytime
          </p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Stop losing leads to your voicemail
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Join pest control companies that are booking more jobs with less
            work. Set up takes 10 minutes.
          </p>
          <div className="mt-8">
            <Link href="/signup">
              <Button size="lg" className="px-10 text-base">
                Get Started Free
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 sm:flex-row">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} PestDesk. All rights reserved.
          </p>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <Link href="/pricing" className="hover:text-foreground">
              Pricing
            </Link>
            <Link href="/tos" className="hover:text-foreground">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <a href="mailto:hello@pestdesk.ai" className="hover:text-foreground">
              Contact
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
