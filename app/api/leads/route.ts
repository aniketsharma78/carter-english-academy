import { NextResponse } from "next/server";
import { z } from "zod";
import { configured, service } from "@/lib/supabase";
import { rateLimit, sameOrigin } from "@/lib/security";
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const input = z
    .object({ email: z.email(), resource: z.string().min(1).max(200) })
    .safeParse(await req.json().catch(() => null));
  if (!input.success)
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  if (!configured()) return NextResponse.json({ demo: true });
  if (!(await rateLimit(req, "lead", 10)))
    return NextResponse.json(
      { error: "Please wait before requesting another guide." },
      { status: 429 },
    );
  const { error } = await service()
    .from("leads")
    .upsert(input.data, { onConflict: "email,resource" });
  if (error)
    return NextResponse.json(
      { error: "Could not save your request. Please try again." },
      { status: 500 },
    );
  return NextResponse.json({ ok: true });
}
