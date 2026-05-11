import Stripe from "stripe";
import { readFileSync } from "fs";
import { resolve } from "path";

const envPath = resolve(process.cwd(), ".env.local");
const envContent = readFileSync(envPath, "utf-8");
for (const line of envContent.split("\n")) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim();
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-04-22.dahlia",
});

const plans = [
  {
    name: "PestDesk Starter",
    price: 9900,
    envKey: "STRIPE_STARTER_PRICE_ID",
    description: "Up to 200 customers — CRM, invoicing, AI chat widget, 200 AI conversations/mo",
  },
  {
    name: "PestDesk Pro",
    price: 19900,
    envKey: "STRIPE_PRO_PRICE_ID",
    description: "Up to 1,000 customers — everything in Starter + voice agent, SMS, 1,000 AI conversations/mo",
  },
  {
    name: "PestDesk Business",
    price: 34900,
    envKey: "STRIPE_BUSINESS_PRICE_ID",
    description: "Unlimited customers — everything in Pro + online payments, batch invoicing, unlimited AI",
  },
];

async function main() {
  console.log("Creating Stripe products and prices...\n");

  const results: string[] = [];

  for (const plan of plans) {
    const product = await stripe.products.create({
      name: plan.name,
      description: plan.description,
    });

    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: plan.price,
      currency: "usd",
      recurring: { interval: "month" },
    });

    console.log(`${plan.name}: ${price.id}`);
    results.push(`${plan.envKey}=${price.id}`);
  }

  console.log("\n--- Add these to your .env.local and Vercel env vars ---\n");
  for (const line of results) {
    console.log(line);
  }
}

main().catch(console.error);
