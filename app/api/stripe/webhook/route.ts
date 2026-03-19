import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getDb, organizations } from "@/lib/db";
import { eq } from "drizzle-orm";

function getStripe() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2026-02-25.clover",
  });
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature")!;

  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const db = getDb();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const orgId = session.metadata?.organizationId;
      if (orgId) {
        await db
          .update(organizations)
          .set({
            stripeCustomerId: session.customer as string,
            stripeSubscriptionId: session.subscription as string,
            plan: "pro",
            updatedAt: new Date(),
          })
          .where(eq(organizations.id, orgId));
      }
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      await db
        .update(organizations)
        .set({ plan: "free", updatedAt: new Date() })
        .where(eq(organizations.stripeSubscriptionId, sub.id));
      break;
    }
  }

  return NextResponse.json({ ok: true });
}
