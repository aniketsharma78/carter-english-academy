import { NextResponse } from "next/server";
import { z } from "zod";
import Stripe from "stripe";
import Razorpay from "razorpay";
import { configured, service } from "@/lib/supabase";
import { requireUser, sameOrigin, rateLimit } from "@/lib/security";
import { priceFor } from "@/lib/pricing";
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    const input = z
      .object({
        courseId: z.string().min(1).max(100),
        coupon: z.string().max(50).optional(),
        currency: z.enum(["INR", "USD"]).default("INR"),
        installmentId: z.uuid().optional(),
      })
      .parse(await req.json());
    if (!configured()) return NextResponse.json({ demo: true });
    if (!(await rateLimit(req, "checkout", 30)))
      return NextResponse.json(
        { error: "Please wait before starting another checkout." },
        { status: 429 },
      );
    const { user } = await requireUser();
    const db = service();
    const { data: course } = await db
      .from("courses")
      .select("*")
      .eq("id", input.courseId)
      .eq("published", true)
      .single();
    if (!course) throw Error("Course is unavailable.");
    let discount = 0;
    if (input.coupon) {
      const { data: c } = await db
        .from("coupons")
        .select("*")
        .eq("code", input.coupon.toUpperCase())
        .single();
      if (!c || (c.expires_at && new Date(c.expires_at) < new Date()))
        throw Error("Invalid or expired coupon.");
      discount = c.percent;
    }
    const pricing = priceFor(course, input.currency, discount);
    let amount = pricing.amount;
    let installmentId = input.installmentId;
    const mode = course.metadata?.pricing || "one-time";
    if (mode === "installments" && !installmentId) {
      const { data, error } = await db.rpc("prepare_installments", {
        p_user: user.id,
        p_course: course.id,
        p_count: Number(course.metadata.installment_count) || 3,
        p_total: amount,
        p_currency: pricing.currency,
      });
      if (error) throw Error("Your instalment plan could not be prepared.");
      installmentId = data;
    }
    if (installmentId) {
      const { data: i } = await db
        .from("installments")
        .select("*")
        .eq("id", installmentId)
        .eq("user_id", user.id)
        .eq("course_id", course.id)
        .eq("status", "pending")
        .single();
      if (!i) throw Error("This instalment is not payable.");
      if (i.currency !== input.currency)
        throw Error(
          `Your existing instalment plan uses ${i.currency}. Choose that currency to continue.`,
        );
      amount = Number(i.amount);
      pricing.currency = i.currency;
      pricing.minor = Math.round(amount * 100);
    }
    if (amount === 0) {
      const { error } = await db
        .from("enrollments")
        .upsert(
          { user_id: user.id, course_id: course.id, status: "active" },
          { onConflict: "user_id,course_id" },
        );
      if (error) throw Error("Could not enrol. Please try again.");
      return NextResponse.json({ url: "/student" });
    }
    const { data: settings } = await db
      .from("settings")
      .select("value")
      .eq("id", "site")
      .single();
    const provider =
      pricing.currency === "USD"
        ? "stripe"
        : settings?.value?.paymentProvider || "razorpay";
    const app = process.env.NEXT_PUBLIC_APP_URL;
    if (!app) throw Error("App URL is not configured.");
    const metadata = {
      user_id: user.id,
      course_id: course.id,
      installment_id: installmentId || "",
    };
    let providerId = "",
      url: string | null = null,
      razorpay: Record<string, unknown> | undefined;
    if (provider === "stripe") {
      if (!process.env.STRIPE_SECRET_KEY)
        throw Error("Stripe is not configured. No payment was taken.");
      const recurring =
        mode === "subscription"
          ? {
              interval:
                course.metadata.interval === "year"
                  ? ("year" as const)
                  : ("month" as const),
            }
          : undefined;
      const session = await new Stripe(
        process.env.STRIPE_SECRET_KEY,
      ).checkout.sessions.create({
        mode: recurring ? "subscription" : "payment",
        customer_email: user.email,
        line_items: [
          {
            price_data: {
              currency: pricing.currency.toLowerCase(),
              unit_amount: Math.round(amount * 100),
              product_data: { name: course.title },
              recurring,
            },
            quantity: 1,
          },
        ],
        metadata,
        ...(recurring ? { subscription_data: { metadata } } : {}),
        success_url: `${app}/student/payments?status=processing`,
        cancel_url: `${app}/courses/${course.id}`,
      });
      providerId = session.id;
      url = session.url;
    } else {
      if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
        throw Error("Razorpay is not configured. No payment was taken.");
      const rp = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });
      if (mode === "subscription") {
        const plan = await rp.plans.create({
          period: course.metadata.interval === "year" ? "yearly" : "monthly",
          interval: 1,
          item: {
            name: course.title,
            amount: Math.round(amount * 100),
            currency: "INR",
          },
        });
        const subscription = await rp.subscriptions.create({
          plan_id: plan.id,
          total_count: course.metadata.interval === "year" ? 10 : 120,
          quantity: 1,
          notes: metadata,
        });
        providerId = subscription.id;
        razorpay = {
          subscription_id: subscription.id,
          key: process.env.RAZORPAY_KEY_ID,
          name: "Carter English Academy",
          description: course.title,
        };
      } else {
        const order = await rp.orders.create({
          amount: Math.round(amount * 100),
          currency: "INR",
          notes: metadata,
        });
        providerId = order.id;
        const { error } = await db.from("payments").insert({
          user_id: user.id,
          course_id: course.id,
          provider: "razorpay",
          provider_id: order.id,
          amount,
          currency: "INR",
          status: "pending",
        });
        if (error) throw Error("Unable to prepare payment.");
        razorpay = {
          order_id: order.id,
          key: process.env.RAZORPAY_KEY_ID,
          amount: order.amount,
          currency: "INR",
          name: "Carter English Academy",
          description: course.title,
        };
      }
    }
    const { error } = await db.from("checkout_attempts").insert({
      user_id: user.id,
      course_id: course.id,
      provider,
      provider_id: providerId,
      installment_id: installmentId || null,
    });
    if (error) throw Error("Checkout could not be recorded. Please retry.");
    return NextResponse.json(url ? { url } : { razorpay });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof z.ZodError
            ? "Choose a valid course and currency."
            : e instanceof Error
              ? e.message
              : "Checkout could not be prepared.",
      },
      { status: 400 },
    );
  }
}
