import {registerDevice} from "@/lib/devices";
import { rateLimit, sameOrigin } from "@/lib/security";
import { NextResponse } from "next/server";
import { z } from "zod";
import { configured, supabase } from "@/lib/supabase";
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!(await rateLimit(req, "signup", 5)))
    return NextResponse.json(
      { error: "Please wait before trying again." },
      { status: 429 },
    );
  if (!configured())
    return NextResponse.json(
      {
        error:
          "Live account registration is not configured. Explore the local demo.",
      },
      { status: 503 },
    );
  const input = z
    .object({
      email: z.email(),
      password: z.string().min(12).max(200),
      full_name: z.string().trim().min(1).max(100),
    })
    .safeParse(await req.json().catch(() => null));
  if (!input.success)
    return NextResponse.json(
      {
        error:
          "Enter your name, email, and a password of at least 12 characters.",
      },
      { status: 400 },
    );
  const sb = await supabase();
  const { data,error } = await sb.auth.signUp({
    email: input.data.email,
    password: input.data.password,
    options: { data: { full_name: input.data.full_name } },
  });
  if (error)
    return NextResponse.json(
      {
        error:
          "Unable to create an account. Check your details or try signing in.",
      },
      { status: 400 },
    );
  if(data.session&&data.user){await registerDevice(data.user.id,req.headers.get("user-agent")||"Browser");return NextResponse.json({redirect:"/student"})}
  return NextResponse.json({
    message: "Check your email to confirm your account, then sign in.",
  });
}
