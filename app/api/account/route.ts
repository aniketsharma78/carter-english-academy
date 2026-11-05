import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, requireUser, sameOrigin } from "@/lib/security";
import { configured, supabase } from "@/lib/supabase";
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) throw Error("Invalid origin");
    const body = await req.json();
    if (body.action === "reset") {
      if (!configured())
        throw Error("Live email authentication is not configured.");
      if (!(await rateLimit(req, "password-reset", 5)))
        return NextResponse.json(
          { error: "Please wait before requesting another reset." },
          { status: 429 },
        );
      const email = z.email().parse(body.email);
      const sb = await supabase();
      await sb.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
      });
      return NextResponse.json({
        message:
          "If this account exists, a password reset link will be emailed to you.",
      });
    }
    const { sb } = await requireUser();
    const password = z.string().min(12).max(200).parse(body.password);
    const { error } = await sb.auth.updateUser({ password });
    if (error)
      throw Error(
        "Could not update your password. Please sign in again and retry.",
      );
    return NextResponse.json({ message: "Your password has been updated." });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof z.ZodError
            ? "Enter a valid email or a password of at least 12 characters."
            : e instanceof Error
              ? e.message
              : "Account update failed.",
      },
      { status: 400 },
    );
  }
}
