# PestDesk

Business software for small pest control companies: customers, recurring service plans, scheduling and routes, invoicing and payments, contracts, and an AI receptionist that answers the phone and the website chat when the owner is out on a job.

**Live:** [pestdesk.ai](https://pestdesk.ai) · Built and maintained by [Waylan Abbott](https://github.com/waylanabbott)

## Why I built it

Owners of 1–10 truck pest control companies told me the same three things in customer-discovery calls: invoicing eats hours every week, they miss calls while they're on a job, and the incumbent tools are expensive and built for much larger operations. PestDesk puts the whole back office in one app and covers the missed calls with an AI agent that books the appointment instead of sending it to voicemail.

## What it does

| Area | Features |
|---|---|
| **Customers and leads** | Customer records, lead pipeline with source tracking, CSV import, FieldRoutes/PestRoutes import and sync, Google Business Profile import |
| **Service plans** | Recurring plans (monthly, quarterly, custom); visits are generated 8 weeks ahead by a daily cron, with idempotent inserts so a re-run never doubles a visit |
| **Scheduling and routes** | Calendar with time slots and technician assignment, route zones, Google Calendar sync, drag-and-drop ordering |
| **Billing** | Invoices, recurring invoices, autopay, late fees and monthly statements on crons; Stripe Connect so each company is paid directly; public pay links for customers |
| **Contracts** | Templates, e-signature links (`/sign/[token]`), signed copies stored per customer |
| **Customer portal** | Token-based portal where a customer sees visits, invoices and agreements without an account |
| **AI receptionist (voice)** | Twilio Media Streams into a standalone WebSocket server: Deepgram live transcription, Claude for the conversation, ElevenLabs for the voice; books into the schedule and transfers to a human on request |
| **AI chat widget** | Embeddable website chat per company that answers from the company's own services and pricing and captures leads |
| **SMS** | Visit reminders on a daily cron, with opt-out handling |
| **SaaS layer** | Self-serve signup and onboarding wizard, Stripe subscription plans, onboarding email sequence, admin console |

## Architecture

```
Next.js 16 (App Router) on Vercel ── Supabase (Postgres + Auth + RLS)
   │  pages, API routes, 7 Vercel crons          51 SQL migrations, row-level security
   │                                              scoped per company
   ├── Stripe + Stripe Connect (subscriptions, customer payments, webhooks)
   ├── Twilio (numbers, SMS, call webhooks) ──► voice-server.ts (WebSocket, separate process)
   │                                              Deepgram STT → Claude → ElevenLabs TTS
   ├── Anthropic Claude (chat widget, voice agent, website scraping for setup)
   ├── Google APIs (Calendar sync, Business Profile import)
   ├── Resend (transactional and onboarding email)
   └── Upstash Redis (rate limiting on public endpoints)
```

Next.js route handlers can't hold a WebSocket open, so the voice agent runs as its own small Node server (`lib/voice-server.ts`) that Twilio streams call audio to.

## Security and data isolation

- Every table is scoped by `company_id`, and Postgres row-level security enforces it, so one company can never read another's data even through a bug in the app layer.
- Public links (pay, portal, sign) use unguessable tokens and expose only that one record.
- Webhooks (Stripe, Twilio) are signature-verified; public endpoints are rate-limited with Upstash.
- User-supplied HTML is sanitized (DOMPurify), and outbound URL fetches are validated to block internal addresses.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase · Stripe · Twilio · Deepgram · ElevenLabs · Anthropic Claude · Resend · Upstash · Vercel

## Running locally

```bash
npm install
cp .env.local.example .env.local   # Supabase, Stripe, Twilio, Anthropic, Deepgram, ElevenLabs, Resend keys
npm run dev                   # http://localhost:3000
npx tsx lib/voice-server.ts   # voice agent WebSocket server on :8081 (optional)
```

Apply the migrations in `supabase/migrations/` to a Supabase project, and run `npx tsx scripts/setup-stripe-plans.ts` once to create the subscription plans in Stripe.
