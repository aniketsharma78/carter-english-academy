import { createClient } from "@supabase/supabase-js";
const {
  NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  DEMO_ADMIN_PASSWORD,
  DEMO_STUDENT_PASSWORD,
} = process.env;
if (
  !NEXT_PUBLIC_SUPABASE_URL ||
  !SUPABASE_SERVICE_ROLE_KEY ||
  !DEMO_ADMIN_PASSWORD ||
  !DEMO_STUDENT_PASSWORD
)
  throw Error(
    "Set Supabase credentials and both DEMO_*_PASSWORD variables. Never use shared passwords in production.",
  );
const sb = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
for (const [email, password, role, name] of [
  ["teacher@example.com", DEMO_ADMIN_PASSWORD, "admin", "Dr. Emily Carter"],
  ["student@example.com", DEMO_STUDENT_PASSWORD, "student", "Alex Johnson"],
]) {
  if (password.length < 12)
    throw Error("Use passwords of at least 12 characters.");
  let data;
  const existing = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (existing.error) throw existing.error;
  const found = existing.data.users.find((u) => u.email === email);
  if (found && NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:55321") {
    const result = await sb.auth.admin.updateUserById(found.id, {
      password,
      user_metadata: { full_name: name },
      email_confirm: true,
    });
    if (result.error) throw result.error;
    data = { user: result.data.user };
  } else {
    const result = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (result.error)
      throw Error(`Could not create ${role} account: ${result.error.message}`);
    data = result.data;
  }
  const { error: profileError } = await sb
    .from("users")
    .update({ role })
    .eq("id", data.user.id);
  if (profileError) throw profileError;
  if (role === "student") {
    const { error: enrolError } = await sb.from("enrollments").upsert(
      {
        user_id: data.user.id,
        course_id: "ielts-masterclass",
        status: "active",
      },
      { onConflict: "user_id,course_id" },
    );
    if (enrolError) throw enrolError;
  }
  console.log(`Created ${role}: ${email}`);
}
