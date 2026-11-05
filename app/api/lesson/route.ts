import { checkDevice } from "@/lib/devices";
import { NextResponse } from "next/server";
import { configured, supabase } from "@/lib/supabase";
export async function GET(req: Request) {
  if (!configured())
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const sb = await supabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  const id = new URL(req.url).searchParams.get("id");
  const { data: lesson } = await sb
    .from("lessons")
    .select("id,unlock_at,preview")
    .eq("id", id)
    .single();
  if (!user && !lesson?.preview)
    return NextResponse.json(
      { error: "Sign in to view this lesson." },
      { status: 401 },
    );
  if (!lesson || (lesson.unlock_at && new Date(lesson.unlock_at) > new Date()))
    return NextResponse.json(
      { error: "This lesson has not unlocked yet." },
      { status: 403 },
    );
  if (user && !lesson.preview) {
    try {
      await checkDevice(user.id);
    } catch {
      return NextResponse.json(
        { error: "Please sign in again." },
        { status: 401 },
      );
    }
  }
  const { data } = await sb
    .from("lesson_content")
    .select("content")
    .eq("lesson_id", id)
    .single();
  if (!data)
    return NextResponse.json(
      { error: "Enrol to unlock this lesson." },
      { status: 403 },
    );
  return NextResponse.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
