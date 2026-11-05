import { requireUser, sameOrigin } from "@/lib/security";
import { NextResponse } from "next/server";
import { configured, supabase, service } from "@/lib/supabase";
import { z } from "zod";
const entities = [
  "courses",
  "modules",
  "lessons",
  "lesson_content",
  "enrollments",
  "batches",
  "live_sessions",
  "materials",
  "assignments",
  "submissions",
  "quizzes",
  "questions",
  "answer_keys",
  "quiz_attempts",
  "doubts",
  "doubt_replies",
  "announcements",
  "payments",
  "coupons",
  "demo_slots",
  "demo_bookings",
  "reviews",
  "certificates",
  "settings",
  "users",
  "lesson_progress",
  "attendance",
  "billing_subscriptions",
  "installments",
  "refunds",
  "device_sessions",
  "material_knowledge",
  "notification_jobs",
] as const;
const fields: Record<string, string[]> = {
  courses: ["id", "title", "description", "price", "published", "metadata"],
  modules: ["course_id", "title", "position"],
  lessons: [
    "course_id",
    "module_id",
    "title",
    "type",
    "preview",
    "position",
    "unlock_at",
    "after_previous",
  ],
  lesson_content: ["lesson_id", "course_id", "content"],
  enrollments: ["user_id", "course_id", "status", "expires_at"],
  batches: ["course_id", "title", "schedule"],
  live_sessions: [
    "course_id",
    "batch_id",
    "title",
    "starts_at",
    "join_url",
    "recording_id",
    "external_meeting_id",
  ],
  materials: ["course_id", "title", "storage_path", "allow_download"],
  assignments: ["course_id", "title", "instructions", "due_at"],
  submissions: ["grade", "feedback"],
  quizzes: ["course_id", "title", "duration_minutes"],
  questions: ["quiz_id", "course_id", "prompt", "type", "choices"],
  answer_keys: ["question_id", "answer", "explanation"],
  doubts: ["status"],
  doubt_replies: ["doubt_id", "body"],
  announcements: ["course_id", "title", "body"],
  coupons: ["code", "percent", "expires_at"],
  demo_slots: ["starts_at"],
  reviews: ["approved", "name", "body", "rating", "course_id"],
  settings: ["id", "value"],
  users: ["full_name", "phone", "blocked"],
  attendance: ["user_id", "session_id", "course_id", "attended"],
};
export async function GET() {
  if (!configured()) return NextResponse.json({ demo: true });
  let auth;
  try {
    auth = await requireUser();
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Sign in to continue." },
      { status: 401 },
    );
  }
  const { sb, user, profile } = auth;
  const tables =
    profile?.role === "assistant"
      ? entities.filter(
          (e) =>
            ![
              "payments",
              "refunds",
              "billing_subscriptions",
              "installments",
              "settings",
              "coupons",
              "demo_bookings",
              "demo_slots",
              "device_sessions",
              "material_knowledge",
              "notification_jobs",
            ].includes(e),
        )
      : profile?.role === "admin"
        ? entities
        : entities.filter(
            (e) =>
              ![
                "answer_keys",
                "settings",
                "users",
                "coupons",
                "demo_bookings",
                "demo_slots",
                "lesson_content",
                "material_knowledge",
                "notification_jobs",
              ].includes(e),
          );
  const results = await Promise.all(
    tables.map(async (table) => {
      const { data, error } = await sb.from(table).select("*").limit(500);
      if (error) throw Error(`Could not load ${table}`);
      return [table, data] as const;
    }),
  );
  const { data: settings } = await service()
    .from("settings")
    .select("value")
    .eq("id", "site")
    .single();
  return NextResponse.json(
    {
      user: { id: user.id, email: user.email, ...profile },
      data: Object.fromEntries(results),
      features: { study: Boolean(settings?.value?.ai) },
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!configured())
    return NextResponse.json(
      { error: "Live database is not configured." },
      { status: 503 },
    );
  let auth;
  try {
    auth = await requireUser();
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Sign in to continue." },
      { status: 401 },
    );
  }
  const { sb, user, profile } = auth;
  const parsed = z
    .object({
      action: z.string(),
      entity: z.string().optional(),
      id: z.string().optional(),
      data: z.record(z.string(), z.unknown()).default({}),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const { action, entity, id, data } = parsed.data;
  try {
    if (action === "reorder") {
      const input = z
        .object({
          course_id: z.string(),
          kind: z.enum(["lessons", "modules"]),
          ids: z.array(z.uuid()).max(1000),
        })
        .parse(data);
      const { error } = await sb.rpc("reorder_course", {
        p_course: input.course_id,
        p_kind: input.kind,
        p_ids: input.ids,
      });
      if (error)
        throw Error(
          "Could not save this order. Reload the course and try again.",
        );
      return NextResponse.json({ ok: true });
    }
    if (action === "retry-notification") {
      if (profile.role !== "admin") throw Error("Teacher access required.");
      const { id } = z.object({ id: z.uuid() }).parse(data);
      const db = service();
      const { data: job } = await db
        .from("notification_jobs")
        .select("id,sent_at,locked_until")
        .eq("id", id)
        .single();
      if (!job || job.sent_at)
        throw Error("This reminder is already delivered or unavailable.");
      if (job.locked_until && new Date(job.locked_until) > new Date())
        throw Error("This reminder is currently being processed.");
      const { error } = await db
        .from("notification_jobs")
        .update({
          attempts: 0,
          failed_at: null,
          last_error: null,
          scheduled_at: new Date().toISOString(),
          claim_token: null,
          locked_until: null,
        })
        .eq("id", id);
      if (error) throw Error("Could not schedule this reminder for retry.");
      return NextResponse.json({ ok: true });
    }
    if (action === "assistant") {
      if (profile.role !== "admin") throw Error("Teacher access required.");
      const input = z
        .object({ user_id: z.uuid(), courses: z.array(z.string()).max(100) })
        .parse(data);
      const { error } = await sb.rpc("assign_assistant", {
        p_user: input.user_id,
        p_courses: input.courses,
      });
      if (error) throw Error("Could not update assistant access.");
      return NextResponse.json({ ok: true });
    }
    if (action === "admin-save" || action === "admin-delete") {
      if (
        profile?.role !== "admin" &&
        !(
          profile.role === "assistant" &&
          entity &&
          [
            "modules",
            "lessons",
            "lesson_content",
            "batches",
            "live_sessions",
            "materials",
            "assignments",
            "quizzes",
            "questions",
            "answer_keys",
            "submissions",
            "doubts",
            "doubt_replies",
            "announcements",
          ].includes(entity)
        )
      )
        return NextResponse.json(
          { error: "Teacher access required." },
          { status: 403 },
        );
      if (!entity || !fields[entity])
        return NextResponse.json(
          { error: "This record cannot be edited here." },
          { status: 400 },
        );
      const clean = Object.fromEntries(
        Object.entries(data).filter(([key]) => fields[entity].includes(key)),
      );
      if (entity === "doubt_replies") clean.user_id = user.id;
      let result;
      if (action === "admin-delete") {
        if (entity === "materials") {
          const { data: indexed } = await service()
            .from("material_knowledge")
            .select("material_id")
            .eq("material_id", id)
            .maybeSingle();
          if (indexed)
            throw Error(
              "Remove this material from AI study notes before deleting it.",
            );
        }
        if (
          !id ||
          ["users", "settings", "lesson_content", "answer_keys"].includes(
            entity,
          )
        )
          return NextResponse.json(
            { error: "Deletion is not allowed." },
            { status: 400 },
          );
        result = await sb.from(entity).delete().eq("id", id);
      } else if (id)
        result = await sb
          .from(entity)
          .update(clean)
          .eq(
            entity === "lesson_content"
              ? "lesson_id"
              : entity === "answer_keys"
                ? "question_id"
                : "id",
            id,
          )
          .select();
      else result = await sb.from(entity).insert(clean).select();
      if (result.error)
        throw Error(
          "Could not save the record. Check required fields and linked records.",
        );
      return NextResponse.json({ ok: true, data: result.data });
    }
    if (action === "join") {
      const input = z.object({ session_id: z.uuid() }).parse(data);
      const { data: url, error } = await sb.rpc("join_session", {
        p_session: input.session_id,
      });
      if (error) throw Error("This class is not available to join yet.");
      return NextResponse.json({ ok: true, url });
    }
    if (action === "class-series") {
      if (profile.role !== "admin") throw Error("Teacher access required.");
      const input = z
        .object({
          course_id: z.string(),
          batch_id: z.string().optional(),
          title: z.string().min(1).max(200),
          start: z.iso.datetime(),
          weeks: z.number().int().min(1).max(52),
          timezone: z.string(),
          url: z.url().refine((s) => s.startsWith("https://")),
        })
        .parse(data);
      const { data: count, error } = await sb.rpc("create_class_series", {
        p_course: input.course_id,
        p_batch: input.batch_id || null,
        p_title: input.title,
        p_start: input.start,
        p_url: input.url,
        p_weeks: input.weeks,
        p_timezone: input.timezone,
      });
      if (error)
        throw Error(
          "Could not schedule these sessions. Check the course, batch, and future start time.",
        );
      return NextResponse.json({ ok: true, count });
    }
    if (action === "progress") {
      const input = z
        .object({
          lesson_id: z.uuid(),
          course_id: z.string(),
          completed: z.boolean(),
          position_seconds: z.number().int().min(0).default(0),
        })
        .parse(data);
      const { data: lesson } = await sb
        .from("lessons")
        .select("course_id")
        .eq("id", input.lesson_id)
        .single();
      if (!lesson || lesson.course_id !== input.course_id)
        throw Error("Lesson is unavailable.");
      const { error } = await sb
        .from("lesson_progress")
        .upsert(
          { ...input, user_id: user.id },
          { onConflict: "user_id,lesson_id" },
        );
      if (error) throw Error("Enrol in this course before saving progress.");
      return NextResponse.json({ ok: true });
    }
    if (action === "doubt") {
      const input = z
        .object({
          course_id: z.string(),
          title: z.string().trim().min(1).max(200),
          body: z.string().trim().min(1).max(5000),
        })
        .parse(data);
      const { error } = await sb
        .from("doubts")
        .insert({ ...input, user_id: user.id });
      if (error)
        throw Error("Could not save your question. Check your course access.");
      return NextResponse.json({ ok: true });
    }
    if (action === "submit") {
      const input = z
        .object({
          assignment_id: z.uuid(),
          answer: z.string().trim().min(1).max(30000),
          storage_path: z.string().optional(),
        })
        .parse(data);
      const { data: assignment } = await sb
        .from("assignments")
        .select("course_id")
        .eq("id", input.assignment_id)
        .single();
      if (!assignment) throw Error("Assignment is unavailable.");
      if (input.storage_path && !input.storage_path.startsWith(`${user.id}/`))
        throw Error("Invalid attachment.");
      const { error } = await sb.from("submissions").insert({
        ...input,
        course_id: assignment.course_id,
        user_id: user.id,
      });
      if (error) throw Error("Could not submit your work.");
      return NextResponse.json({ ok: true });
    }
    if (action === "quiz-start") {
      const input = z.object({ quiz_id: z.uuid() }).parse(data);
      const { data: quiz } = await sb
        .from("quizzes")
        .select("*")
        .eq("id", input.quiz_id)
        .single();
      if (!quiz) throw Error("Quiz is unavailable.");
      const { data: attempt, error } = await service()
        .from("quiz_attempts")
        .insert({
          quiz_id: quiz.id,
          course_id: quiz.course_id,
          user_id: user.id,
        })
        .select()
        .single();
      if (error) throw Error("Could not start your quiz.");
      return NextResponse.json({
        ok: true,
        attempt_id: attempt.id,
        expires_at: new Date(
          new Date(attempt.created_at).getTime() +
            (quiz.duration_minutes || 10) * 60000,
        ).toISOString(),
      });
    }
    if (action === "quiz") {
      const input = z
        .object({
          quiz_id: z.uuid(),
          attempt_id: z.uuid(),
          answers: z.record(z.string(), z.unknown()),
        })
        .parse(data);
      const { data: quiz } = await sb
        .from("quizzes")
        .select("*")
        .eq("id", input.quiz_id)
        .single();
      if (!quiz) throw Error("Enrol in this course before taking a quiz.");
      const { data: attempt } = await sb
        .from("quiz_attempts")
        .select("*")
        .eq("id", input.attempt_id)
        .eq("user_id", user.id)
        .eq("quiz_id", quiz.id)
        .is("score", null)
        .single();
      if (!attempt) throw Error("Start a new quiz attempt before submitting.");
      if (
        Date.now() >
        new Date(attempt.created_at).getTime() +
          (quiz.duration_minutes || 10) * 60000 +
          30000
      )
        throw Error(
          "This timed attempt has expired. Start a new practice attempt.",
        );
      const { data: questions } = await sb
        .from("questions")
        .select("*")
        .eq("quiz_id", quiz.id);
      if (!questions?.length) throw Error("This quiz has no questions yet.");
      const { data: keys } = await service()
        .from("answer_keys")
        .select("*")
        .in(
          "question_id",
          questions.map((q) => q.id),
        );
      if (!keys || keys.length !== questions.length)
        throw Error("Your teacher is still preparing this quiz.");
      const normalize = (v: unknown) =>
        Array.isArray(v)
          ? JSON.stringify([...v].sort())
          : String(v ?? "")
              .trim()
              .toLowerCase();
      let correct = 0;
      const explanations = questions.map((q) => {
        const key = keys.find((k) => k.question_id === q.id)!;
        const passed = normalize(input.answers[q.id]) === normalize(key.answer);
        if (passed) correct++;
        return {
          question: q.prompt,
          correct: passed,
          explanation: key.explanation,
        };
      });
      const score = Math.round((correct / questions.length) * 100);
      const { data: saved, error } = await service()
        .from("quiz_attempts")
        .update({ answers: input.answers, score })
        .eq("id", attempt.id)
        .is("score", null)
        .select();
      if (error || !saved?.length)
        throw Error("Could not save your quiz result.");
      return NextResponse.json({ ok: true, score, explanations });
    }
    if (action === "review") {
      const input = z
        .object({
          course_id: z.string(),
          rating: z.number().int().min(1).max(5),
          body: z.string().trim().min(10).max(2000),
        })
        .parse(data);
      const { error } = await sb
        .from("reviews")
        .insert({
          ...input,
          user_id: user.id,
          name: profile.full_name,
          approved: false,
        });
      if (error)
        throw Error("You must be enrolled in this course to submit a review.");
      return NextResponse.json({ ok: true });
    }
    if (action === "profile") {
      const input = z
        .object({
          full_name: z.string().trim().min(1).max(100),
          phone: z.string().max(30).optional(),
          preferences: z
            .object({
              email: z.boolean(),
              whatsapp: z.boolean(),
              weekly: z.boolean(),
            })
            .optional(),
        })
        .parse(data);
      const { error } = await service()
        .from("users")
        .update(input)
        .eq("id", user.id);
      if (error) throw Error("Could not update your profile.");
      return NextResponse.json({ ok: true });
    }
    if (action === "certificate") {
      const input = z.object({ course_id: z.string() }).parse(data);
      const { data: enrol } = await sb
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", input.course_id)
        .eq("status", "active")
        .single();
      const { data: ls } = await sb
        .from("lessons")
        .select("id")
        .eq("course_id", input.course_id);
      const { data: progress } = await sb
        .from("lesson_progress")
        .select("lesson_id")
        .eq("course_id", input.course_id)
        .eq("user_id", user.id)
        .eq("completed", true);
      if (
        !enrol ||
        !ls?.length ||
        !ls.every((l) => progress?.some((p) => p.lesson_id === l.id))
      )
        throw Error(
          "Complete every lesson in an active course to earn your certificate.",
        );
      const { data: cert, error } = await service()
        .from("certificates")
        .upsert(
          { user_id: user.id, course_id: input.course_id },
          { onConflict: "user_id,course_id" },
        )
        .select()
        .single();
      if (error) throw Error("Could not create your certificate.");
      return NextResponse.json({ ok: true, certificate: cert });
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof z.ZodError
            ? "Please check the required fields."
            : e instanceof Error
              ? e.message
              : "The request could not be completed.",
      },
      { status: 400 },
    );
  }
}
