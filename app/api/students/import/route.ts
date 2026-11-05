import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, sameOrigin } from "@/lib/security";
import { service } from "@/lib/supabase";
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) throw Error("Invalid origin");
    await requireUser(true);
    const input = z
      .object({
        rows: z
          .array(
            z.object({
              full_name: z.string().trim().min(1).max(100),
              email: z.email().transform((v) => v.toLowerCase()),
              course_id: z.string().min(1),
              phone: z.string().max(30).optional(),
              expires_at: z.string().optional(),
            }),
          )
          .min(1)
          .max(200),
        invite: z.boolean().default(false),
      })
      .parse(await req.json());
    const db = service();
    const known = new Map<string, string>();
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await db.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (error) throw Error("Could not read the learner directory.");
      data.users.forEach((u) => {
        if (u.email) known.set(u.email.toLowerCase(), u.id);
      });
      if (data.users.length < 1000) break;
    }
    const results = [];
    for (const row of input.rows) {
      try {
        const { data: course } = await db
          .from("courses")
          .select("id")
          .eq("id", row.course_id)
          .single();
        if (!course) throw Error("Course not found.");
        let id = known.get(row.email);
        if (!id) {
          const result = input.invite
            ? await db.auth.admin.inviteUserByEmail(row.email, {
                data: { full_name: row.full_name },
                redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
              })
            : await db.auth.admin.createUser({
                email: row.email,
                email_confirm: false,
                user_metadata: { full_name: row.full_name },
              });
          if (result.error || !result.data.user)
            throw Error("Could not create this account.");
          id = result.data.user.id;
          known.set(row.email, id);
        }
        const { error: profile } = await db
          .from("users")
          .update({ full_name: row.full_name, phone: row.phone || null })
          .eq("id", id);
        if (profile) throw Error("Could not update learner profile.");
        const expires = row.expires_at ? new Date(row.expires_at) : null;
        if (expires && Number.isNaN(expires.getTime()))
          throw Error("Invalid access end date.");
        const { error } = await db.from("enrollments").upsert(
          {
            user_id: id,
            course_id: course.id,
            status: "active",
            expires_at: expires?.toISOString() || null,
          },
          { onConflict: "user_id,course_id" },
        );
        if (error)
          throw Error("Account exists but enrolment could not be saved.");
        results.push({
          email: row.email,
          status: input.invite
            ? "Enrolled; invitation requested for new accounts"
            : "Enrolled. New accounts need an invitation or password setup.",
        });
      } catch (e) {
        results.push({
          email: row.email,
          status: e instanceof Error ? e.message : "Import failed.",
        });
      }
    }
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof z.ZodError
            ? "Check the CSV email addresses and required fields."
            : e instanceof Error
              ? e.message
              : "Import failed.",
      },
      { status: 400 },
    );
  }
}
