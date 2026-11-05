import { NextResponse } from "next/server";
import { configured, publicClient } from "@/lib/supabase";
export async function GET() {
  if (!configured()) return NextResponse.json({ demo: true, slots: [] });
  const sb = publicClient();
  const { data, error } = await sb
    .from("demo_slots")
    .select("id,starts_at")
    .eq("booked", false)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(100);
  if (error)
    return NextResponse.json(
      { error: "Availability is temporarily unavailable." },
      { status: 503 },
    );
  return NextResponse.json({ slots: data });
}
