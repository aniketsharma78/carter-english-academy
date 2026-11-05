import { createHash } from "node:crypto";
import { service } from "@/lib/supabase";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function proxy(request: NextRequest) {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
    return NextResponse.next();
  let response = NextResponse.next({ request });
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: { name: "carter-academy-auth" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values) => {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );
  const {
    data: { user },
  } = await sb.auth.getUser();
  const api = request.nextUrl.pathname.startsWith("/api/");
  const denied = () =>
    api
      ? NextResponse.json(
          { error: "Your session has ended. Please sign in again." },
          { status: 401 },
        )
      : NextResponse.redirect(new URL("/login?session=expired", request.url));
  if (!user) return denied();
  const token = request.cookies.get("academy-device")?.value;
  if (!token) return denied();
  const db = service();
  const { data: device } = await db
    .from("device_sessions")
    .select("id")
    .eq("user_id", user.id)
    .eq("token_hash", createHash("sha256").update(token).digest("hex"))
    .is("revoked_at", null)
    .single();
  const { data: account } = await sb
    .from("users")
    .select("blocked")
    .eq("id", user.id)
    .single();
  if (!device || account?.blocked) return denied();
  if (request.nextUrl.pathname.startsWith("/admin")) {
    const { data } = await sb
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();
    if (!["admin", "assistant"].includes(data?.role))
      return NextResponse.redirect(new URL("/student", request.url));
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/student/:path*",
    "/admin/:path*",
    "/api/learning",
    "/api/files/:path*",
    "/api/video/:path*",
    "/api/submission-file",
    "/api/devices",
    "/api/billing",
    "/api/students/:path*",
  ],
};
