// src/app/api/billing/route.ts
import { NextRequest } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-04-10",
});

export const PLANS = {
  FREE: { name: "Free", price: 0, requests: 50, model: "gpt-4o-mini" },
  PRO: {
    name: "Pro",
    price: 19,
    requests: 2000,
    model: "gpt-4o",
    stripePriceId: process.env.STRIPE_PRO_PRICE_ID,
  },
  ENTERPRISE: {
    name: "Enterprise",
    price: 99,
    requests: Infinity,
    model: "gpt-4o",
    stripePriceId: process.env.STRIPE_ENTERPRISE_PRICE_ID,
  },
};

// POST /api/billing — create checkout session
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { plan } = await req.json();
  const planConfig = PLANS[plan as keyof typeof PLANS];

  if (!planConfig || plan === "FREE") {
    return Response.json({ error: "Invalid plan" }, { status: 400 });
  }

  // Get or create Stripe customer
  let user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { subscription: true },
  });

  let stripeCustomerId = user?.subscription?.stripeCustomerId;

  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      email: session.user.email!,
      name: session.user.name || undefined,
      metadata: { userId: session.user.id },
    });
    stripeCustomerId = customer.id;
  }

  const checkoutSession = await stripe.checkout.sessions.create({
    customer: stripeCustomerId,
    payment_method_types: ["card"],
    line_items: [{ price: planConfig.stripePriceId, quantity: 1 }],
    mode: "subscription",
    success_url: `${process.env.NEXTAUTH_URL}/dashboard?upgrade=success`,
    cancel_url: `${process.env.NEXTAUTH_URL}/dashboard?upgrade=cancelled`,
    metadata: { userId: session.user.id, plan },
  });

  return Response.json({ url: checkoutSession.url });
}

// POST /api/billing/webhook — Stripe webhook handler
export async function PUT(req: NextRequest) {
  const sig = req.headers.get("stripe-signature")!;
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body, sig, process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch {
    return Response.json({ error: "Webhook signature failed" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.CheckoutSession;
    const { userId, plan } = session.metadata!;

    await prisma.subscription.upsert({
      where: { userId },
      create: {
        userId,
        plan,
        stripeCustomerId: session.customer as string,
        stripeSubscriptionId: session.subscription as string,
        status: "ACTIVE",
      },
      update: {
        plan,
        stripeSubscriptionId: session.subscription as string,
        status: "ACTIVE",
      },
    });
  }

  if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: sub.id },
      data: { plan: "FREE", status: "CANCELLED" },
    });
  }

  return Response.json({ received: true });
}
