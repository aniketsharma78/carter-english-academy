import { NextResponse } from "next/server";
import { registerDevice } from "@/lib/devices";
import { supabase } from "@/lib/supabase";
export async function GET(req: Request) {
  const url = new URL(req.url),
    sb = await supabase();
  const code = url.searchParams.get("code"),
    token_hash = url.searchParams.get("token_hash"),
    type = url.searchParams.get("type");
  let ok = false;
  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (
    token_hash &&
    ["invite", "recovery", "email", "signup"].includes(type || "")
  ) {
    const { error } = await sb.auth.verifyOtp({
      token_hash,
      type: type as "invite" | "recovery" | "email" | "signup",
    });
    ok = !error;
  }
  if (ok) {
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (user)
      await registerDevice(user.id, req.headers.get("user-agent") || "Browser");
  }
  return NextResponse.redirect(
    new URL(ok ? "/student/profile" : "/login?error=confirmation", url.origin),
  );
}
