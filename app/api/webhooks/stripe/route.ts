import { NextResponse } from "next/server";
import Stripe from "stripe";
import { service } from "@/lib/supabase";
import { syncSubscription } from "@/lib/subscriptions";
export async function POST(req: Request) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET)
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature") || "",
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  try {
    const db = service();
    const object = event.data.object as any;
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      if (object.mode === "subscription") {
        await db
          .from("checkout_attempts")
          .update({ status: "completed" })
          .eq("provider_id", object.id);
      } else if (object.payment_status === "paid") {
        const m = object.metadata;
        if (!m?.user_id || !m?.course_id)
          throw Error("Missing payment metadata.");
        const { error } = await db.rpc("fulfil_payment", {
          p_provider: "stripe",
          p_provider_id: object.id,
          p_user: m.user_id,
          p_course: m.course_id,
          p_amount: (object.amount_total || 0) / 100,
          p_currency: object.currency || "inr",
          p_installment: m.installment_id || null,
          p_payment_id:
            typeof object.payment_intent === "string"
              ? object.payment_intent
              : null,
        });
        if (error) throw error;
      }
    }
    if (event.type === "invoice.paid") {
      const subscriptionId =
        object.parent?.subscription_details?.subscription ||
        object.subscription;
      if (subscriptionId) {
        const sub = (await stripe.subscriptions.retrieve(
          subscriptionId,
        )) as any;
        const m = sub.metadata;
        if (!m?.user_id || !m?.course_id)
          throw Error("Missing subscription metadata.");
        const { error } = await db.rpc("fulfil_payment", {
          p_provider: "stripe",
          p_provider_id: object.id,
          p_user: m.user_id,
          p_course: m.course_id,
          p_amount: object.amount_paid / 100,
          p_currency: object.currency,
          p_payment_id:
            object.payment_intent ||
            object.payments?.data?.[0]?.payment?.payment_intent ||
            null,
        });
        if (error) throw error;
        const { data: receipt } = await db
          .from("payments")
          .select("status")
          .eq("provider_id", object.id)
          .single();
        if (receipt?.status !== "paid")
          return NextResponse.json({ received: true });
        await syncSubscription({
          provider: "stripe",
          id: sub.id,
          user: m.user_id,
          course: m.course_id,
          customer:
            typeof sub.customer === "string" ? sub.customer : sub.customer.id,
          status: sub.status,
          periodEnd:
            sub.current_period_end || sub.items?.data?.[0]?.current_period_end,
          active: true,
        });
      }
    }
    if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const m = object.metadata;
      if (m?.user_id && m?.course_id) {
        const end =
          object.current_period_end ||
          object.items?.data?.[0]?.current_period_end ||
          Math.floor(Date.now() / 1000);
        await syncSubscription({
          provider: "stripe",
          id: object.id,
          user: m.user_id,
          course: m.course_id,
          customer:
            typeof object.customer === "string"
              ? object.customer
              : object.customer?.id,
          status: object.status,
          periodEnd: end,
          active: ["active", "trialing"].includes(object.status),
        });
      }
    }
    if (
      ["refund.created", "refund.updated", "refund.failed"].includes(
        event.type,
      ) &&
      object.payment_intent
    ) {
      const { data: payments } = await db
        .from("payments")
        .select("id,amount")
        .eq(
          "provider_payment_id",
          typeof object.payment_intent === "string"
            ? object.payment_intent
            : object.payment_intent.id,
        );
      for (const p of payments || []) {
        if (object.amount !== Math.round(Number(p.amount) * 100)) continue;
        const { error } = await db.rpc("finish_refund", {
          p_payment: p.id,
          p_provider_id: object.id,
          p_status:
            object.status === "succeeded"
              ? "processed"
              : object.status === "failed" || object.status === "canceled"
                ? "failed"
                : "submitted",
        });
        if (error) throw error;
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Fulfilment failed; retry this event." },
      { status: 500 },
    );
  }
}
