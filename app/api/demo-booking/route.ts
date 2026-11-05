import { rateLimit, sameOrigin } from "@/lib/security";
import { NextResponse } from "next/server";
import { z } from "zod";
import { configured, service } from "@/lib/supabase";
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!(await rateLimit(req, "booking", 10)))
    return NextResponse.json(
      { error: "Please wait before trying again." },
      { status: 429 },
    );
  const p = z
    .object({
      name: z.string().trim().min(1).max(100),
      email: z.email(),
      phone: z.string().min(7).max(30),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().regex(/^(0?[1-9]|1[0-2]):[0-5][0-9] (AM|PM)$/),
    })
    .safeParse(await req.json().catch(() => null));
  if (!p.success)
    return NextResponse.json(
      { error: "Please choose a slot and enter valid contact details." },
      { status: 400 },
    );
  if (!configured()) return NextResponse.json({ demo: true });
  const [clock, period] = p.data.time.split(" ");
  const [hour, minute] = clock.split(":").map(Number);
  const hour24 = (hour % 12) + (period === "PM" ? 12 : 0);
  const starts = new Date(
    `${p.data.date}T${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+05:30`,
  );
  if (starts.getTime() < Date.now())
    return NextResponse.json(
      { error: "Please choose a future date." },
      { status: 400 },
    );
  const sb = service();
  const { data: slot } = await sb
    .from("demo_slots")
    .select("id")
    .eq("starts_at", starts.toISOString())
    .eq("booked", false)
    .single();
  if (!slot)
    return NextResponse.json(
      {
        error:
          "That time is not available. Please choose another slot or contact the teacher.",
      },
      { status: 409 },
    );
  const { error } = await sb.rpc("book_demo", {
    p_slot: slot.id,
    p_name: p.data.name,
    p_email: p.data.email,
    p_phone: p.data.phone,
  });
  if (error)
    return NextResponse.json(
      { error: "This slot was just booked. Please choose another." },
      { status: 409 },
    );
  return NextResponse.json({ ok: true });
}
