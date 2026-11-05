import { rateLimit, sameOrigin } from "@/lib/security";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sendEmail } from "@/lib/notifications";
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!(await rateLimit(req, "contact", 5)))
    return NextResponse.json(
      { error: "Please wait before trying again." },
      { status: 429 },
    );
  const p = z
    .object({
      name: z.string().trim().min(1).max(100),
      email: z.email(),
      message: z.string().trim().min(1).max(5000),
    })
    .safeParse(await req.json().catch(() => null));
  if (!p.success)
    return NextResponse.json(
      { error: "Please complete your name, email, and message." },
      { status: 400 },
    );
  if (!process.env.CONTACT_EMAIL) return NextResponse.json({ demo: true });
  try {
    const result = await sendEmail(
      process.env.CONTACT_EMAIL,
      "New Carter Academy enquiry",
      `From: ${p.data.name} <${p.data.email}>\n\n${p.data.message}`,
    );
    return NextResponse.json({ demo: !result.sent });
  } catch {
    return NextResponse.json(
      { error: "Message delivery failed. Please try again." },
      { status: 502 },
    );
  }
}
