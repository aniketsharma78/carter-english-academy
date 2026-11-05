import { NextResponse } from "next/server";
import Stripe from "stripe";
import Razorpay from "razorpay";
import { z } from "zod";
import { requireUser, sameOrigin } from "@/lib/security";
import { service } from "@/lib/supabase";
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) throw Error("Invalid origin");
    const input = z
      .object({
        action: z.enum(["refund", "portal", "cancel"]),
        paymentId: z.uuid().optional(),
        requestKey: z.uuid().optional(),
        subscriptionId: z.uuid().optional(),
      })
      .parse(await req.json());
    const { user, profile, sb } = await requireUser();
    const db = service();
    if (input.action === "refund") {
      if (profile.role !== "admin" || !input.paymentId || !input.requestKey)
        throw Error("Teacher access and a payment are required.");
      const { data: payment } = await db
        .from("payments")
        .select("*")
        .eq("id", input.paymentId)
        .single();
      if (!payment || payment.status !== "paid")
        throw Error("Only a captured, unrefunded payment can be refunded.");
      const existing = await db
        .from("refunds")
        .select("*")
        .eq("request_key", input.requestKey)
        .maybeSingle();
      if (existing.data)
        return NextResponse.json({
          message: `Refund ${existing.data.status}.`,
        });
      const { data: refund, error } = await db
        .from("refunds")
        .insert({
          payment_id: payment.id,
          amount: payment.amount,
          request_key: input.requestKey,
          status: "pending",
        })
        .select()
        .single();
      if (error)
        throw Error("A refund is already in progress for this payment.");
      try {
        let result: { id: string; status?: string | null };
        if (payment.provider === "stripe") {
          if (!process.env.STRIPE_SECRET_KEY)
            throw Error("Stripe is not configured.");
          const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
          let intent = payment.provider_payment_id;
          if (!intent && payment.provider_id.startsWith("cs_")) {
            const session = await stripe.checkout.sessions.retrieve(
              payment.provider_id,
            );
            intent =
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id;
          }
          if (!intent)
            throw Error("This payment has no refundable provider reference.");
          result = await stripe.refunds.create(
            {
              payment_intent: intent,
              amount: Math.round(payment.amount * 100),
            },
            { idempotencyKey: input.requestKey },
          );
        } else {
          if (
            !payment.provider_payment_id ||
            !process.env.RAZORPAY_KEY_ID ||
            !process.env.RAZORPAY_KEY_SECRET
          )
            throw Error(
              "Razorpay refund configuration or payment reference is missing.",
            );
          result = await new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
          }).payments.refund(payment.provider_payment_id, {
            amount: Math.round(payment.amount * 100),
            receipt: refund.id,
          });
        }
        const receipt = await db.rpc("finish_refund", {
          p_payment: payment.id,
          p_provider_id: result.id,
          p_status: ["succeeded", "processed"].includes(result.status || "")
            ? "processed"
            : "submitted",
        });
        if (receipt.error)
          throw Error(
            "Refund submitted, but its receipt needs reconciliation. Do not submit another refund.",
          );
        return NextResponse.json({
          message:
            "Refund submitted to the original payment method. Access updates after provider confirmation.",
        });
      } catch (e) {
        await db
          .from("refunds")
          .update({
            status: "needs_review",
            reason: e instanceof Error ? e.message : "Provider request failed",
          })
          .eq("id", refund.id);
        throw e;
      }
    }
    const { data: subscription } = await sb
      .from("billing_subscriptions")
      .select("*")
      .eq("id", input.subscriptionId)
      .eq("user_id", user.id)
      .single();
    if (!subscription) throw Error("Subscription not found.");
    if (input.action === "portal") {
      if (
        subscription.provider !== "stripe" ||
        !subscription.customer_id ||
        !process.env.STRIPE_SECRET_KEY
      )
        throw Error("Billing portal is unavailable.");
      const session = await new Stripe(
        process.env.STRIPE_SECRET_KEY,
      ).billingPortal.sessions.create({
        customer: subscription.customer_id,
        return_url: `${process.env.NEXT_PUBLIC_APP_URL}/student/payments`,
      });
      return NextResponse.json({ url: session.url });
    }
    if (
      subscription.provider !== "razorpay" ||
      !process.env.RAZORPAY_KEY_ID ||
      !process.env.RAZORPAY_KEY_SECRET
    )
      throw Error("Subscription cancellation is unavailable.");
    await new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    }).subscriptions.cancel(subscription.provider_id, true);
    await db
      .from("billing_subscriptions")
      .update({ status: "cancel_scheduled" })
      .eq("id", subscription.id);
    return NextResponse.json({
      message:
        "Renewal cancelled. Access continues until the end of your paid period.",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Billing update failed." },
      { status: 400 },
    );
  }
}
