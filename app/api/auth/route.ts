import { registerDevice, deviceHash } from "@/lib/devices";
import { rateLimit, sameOrigin } from "@/lib/security";
import { cookies } from "next/headers";
import { service } from "@/lib/supabase";
import { NextResponse } from "next/server";
import { configured, supabase } from "@/lib/supabase";
import { z } from "zod";
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!(await rateLimit(req, "login", 10)))
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please try again later." },
      { status: 429 },
    );
  if (!configured())
    return NextResponse.json(
      {
        error:
          "Live authentication is not configured. Use the clearly labelled demo buttons below.",
      },
      { status: 503 },
    );
  const parsed = z
    .object({ email: z.email(), password: z.string().min(8).max(200) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter a valid email and password." },
      { status: 400 },
    );
  const sb = await supabase();
  const { data, error } = await sb.auth.signInWithPassword(parsed.data);
  if (error || !data.user)
    return NextResponse.json(
      { error: "Email or password is incorrect." },
      { status: 401 },
    );
  const { data: profile } = await sb
    .from("users")
    .select("role")
    .eq("id", data.user.id)
    .single();
  try {
    await registerDevice(
      data.user.id,
      req.headers.get("user-agent") || "Browser",
    );
  } catch {
    await sb.auth.signOut();
    return NextResponse.json(
      { error: "Could not establish your secure session." },
      { status: 403 },
    );
  }
  return NextResponse.json({
    redirect: ["admin", "assistant"].includes(profile?.role)
      ? "/admin"
      : "/student",
  });
}
export async function DELETE() {
  if (configured()) {
    const sb = await supabase();
    const jar = await cookies();
    const token = jar.get("academy-device")?.value;
    if (token)
      await service()
        .from("device_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("token_hash", deviceHash(token));
    jar.delete("academy-device");
    await sb.auth.signOut();
  }
  return NextResponse.json({ ok: true });
}
