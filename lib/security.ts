import "server-only";
import { checkDevice } from "./devices";
import { createHash } from "node:crypto";
import { configured, service, supabase } from "./supabase";
import { validOrigin } from "./origin";
export async function requireUser(admin = false) {
  if (!configured()) throw Error("Live services are not configured.");
  const sb = await supabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) throw Error("Sign in to continue.");
  const { data: profile } = await sb
    .from("users")
    .select("*")
    .eq("id", user.id)
    .single();
  if (!profile || profile.blocked)
    throw Error("Account access is paused. Contact your teacher.");
  await checkDevice(user.id);
  if (admin && profile.role !== "admin")
    throw Error("Teacher access is required.");
  return { sb, user, profile };
}
export async function rateLimit(
  req: Request,
  scope: string,
  max = 10,
  seconds = 600,
) {
  if (!configured()) return true;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const key = createHash("sha256").update(`${scope}:${ip}`).digest("hex");
  const { data, error } = await service().rpc("consume_limit", {
    p_key: key,
    p_max: max,
    p_seconds: seconds,
  });
  return !error && data === true;
}
export function sameOrigin(req: Request) {
  return validOrigin(
    req,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NODE_ENV === "production",
  );
}
