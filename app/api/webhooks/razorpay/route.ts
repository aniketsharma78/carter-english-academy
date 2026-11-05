import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { service } from "@/lib/supabase";
import { syncSubscription } from "@/lib/subscriptions";
export async function POST(req: Request) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET)
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const raw = await req.text(),
    expected = createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(raw)
      .digest("hex"),
    sig = req.headers.get("x-razorpay-signature") || "";
  if (
    sig.length !== expected.length ||
    !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  )
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  try {
    const event = JSON.parse(raw),
      db = service();
    if (event.event === "payment.captured") {
      const p = event.payload?.payment?.entity;
      if (!p?.order_id) throw Error("Invalid event");
      const { data: order } = await db
        .from("payments")
        .select("*")
        .eq("provider_id", p.order_id)
        .single();
      if (order) {
        if (
          Math.round(order.amount * 100) !== p.amount ||
          order.currency !== p.currency
        )
          throw Error("Order mismatch");
        const { data: attempt } = await db
          .from("checkout_attempts")
          .select("installment_id")
          .eq("provider_id", p.order_id)
          .maybeSingle();
        const { error } = await db.rpc("fulfil_payment", {
          p_provider: "razorpay",
          p_provider_id: p.order_id,
          p_user: order.user_id,
          p_course: order.course_id,
          p_amount: p.amount / 100,
          p_currency: p.currency,
          p_installment: attempt?.installment_id || null,
          p_payment_id: p.id,
        });
        if (error) throw error;
      }
    }
    if (event.event === "subscription.charged") {
      const s = event.payload?.subscription?.entity,
        p = event.payload?.payment?.entity,
        m = s?.notes;
      if (!m?.user_id || !m?.course_id || !p)
        throw Error("Subscription metadata missing");
      const { error } = await db.rpc("fulfil_payment", {
        p_provider: "razorpay",
        p_provider_id: p.id,
        p_user: m.user_id,
        p_course: m.course_id,
        p_amount: p.amount / 100,
        p_currency: p.currency,
        p_payment_id: p.id,
      });
      if (error) throw error;
      const { data: receipt } = await db
        .from("payments")
        .select("status")
        .eq("provider_id", p.id)
        .single();
      if (receipt?.status !== "paid")
        return NextResponse.json({ received: true });
      await syncSubscription({
        provider: "razorpay",
        id: s.id,
        user: m.user_id,
        course: m.course_id,
        status: s.status,
        periodEnd: s.current_end,
        active: true,
      });
    }
    if (
      [
        "subscription.cancelled",
        "subscription.halted",
        "subscription.completed",
        "subscription.paused",
      ].includes(event.event)
    ) {
      const s = event.payload?.subscription?.entity,
        m = s?.notes;
      if (m?.user_id && m?.course_id)
        await syncSubscription({
          provider: "razorpay",
          id: s.id,
          user: m.user_id,
          course: m.course_id,
          status: s.status,
          periodEnd: s.current_end || Math.floor(Date.now() / 1000),
          active: s.status === "cancelled" && s.current_end > Date.now() / 1000,
        });
    }
    if (["refund.processed", "refund.failed"].includes(event.event)) {
      const refund = event.payload?.refund?.entity;
      if (refund) {
        const { data: payments } = await db
          .from("payments")
          .select("id,amount")
          .eq("provider_payment_id", refund.payment_id);
        for (const p of payments || []) {
          if (refund.amount !== Math.round(Number(p.amount) * 100)) continue;
          const { error } = await db.rpc("finish_refund", {
            p_payment: p.id,
            p_provider_id: refund.id,
            p_status:
              event.event === "refund.processed" ? "processed" : "failed",
          });
          if (error) throw error;
        }
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Payment processing failed; retry the event." },
      { status: 500 },
    );
  }
}
