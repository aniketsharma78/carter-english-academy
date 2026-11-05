import { NextResponse } from "next/server";
import { z } from "zod";
import { configured, service } from "@/lib/supabase";
import { rateLimit, sameOrigin } from "@/lib/security";
import { priceFor } from "@/lib/pricing";
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!configured())
    return NextResponse.json(
      { error: "Live pricing is not configured." },
      { status: 503 },
    );
  if (!(await rateLimit(req, "price", 30)))
    return NextResponse.json(
      { error: "Please wait before checking another coupon." },
      { status: 429 },
    );
  try {
    const input = z
      .object({
        courseId: z.string(),
        currency: z.enum(["INR", "USD"]),
        coupon: z.string().max(50).optional(),
      })
      .parse(await req.json());
    const db = service();
    const { data: c } = await db
      .from("courses")
      .select("*")
      .eq("id", input.courseId)
      .eq("published", true)
      .single();
    if (!c) throw Error("Course unavailable.");
    let discount = 0;
    if (input.coupon) {
      const { data: coupon } = await db
        .from("coupons")
        .select("*")
        .eq("code", input.coupon.toUpperCase())
        .single();
      if (
        !coupon ||
        (coupon.expires_at && new Date(coupon.expires_at) < new Date())
      )
        throw Error("This coupon is invalid or expired.");
      discount = coupon.percent;
    }
    return NextResponse.json({
      ...priceFor(c, input.currency, discount),
      discount,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not check this price." },
      { status: 400 },
    );
  }
}
