import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, sameOrigin } from "@/lib/security";
import { service } from "@/lib/supabase";
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) throw Error("Invalid origin");
    const { user } = await requireUser();
    const { id } = z.object({ id: z.uuid() }).parse(await req.json());
    const { error } = await service()
      .from("device_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw Error("Could not end this device session.");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Session update failed." },
      { status: 400 },
    );
  }
}
