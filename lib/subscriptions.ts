import "server-only";
import { service } from "./supabase";
export async function syncSubscription(input: {
  provider: string;
  id: string;
  user: string;
  course: string;
  customer?: string;
  status: string;
  periodEnd: number;
  active: boolean;
}) {
  const db = service();
  const end = new Date(input.periodEnd * 1000).toISOString();
  const { error } = await db.from("billing_subscriptions").upsert(
    {
      provider: input.provider,
      provider_id: input.id,
      user_id: input.user,
      course_id: input.course,
      customer_id: input.customer || null,
      status: input.status,
      period_end: end,
    },
    { onConflict: "provider_id" },
  );
  if (error) throw Error("Could not save subscription state.");
  const { data: course } = await db
    .from("courses")
    .select("metadata")
    .eq("id", input.course)
    .single();
  const ids = [
    input.course,
    ...(Array.isArray(course?.metadata?.bundle_courses)
      ? course.metadata.bundle_courses
      : []),
  ];
  for (const course_id of ids) {
    const { error } = await db.from("enrollments").upsert(
      {
        user_id: input.user,
        course_id,
        status: input.active ? "active" : "paused",
        expires_at: end,
      },
      { onConflict: "user_id,course_id" },
    );
    if (error) throw Error("Could not update subscription access.");
  }
}
