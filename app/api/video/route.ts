import { NextResponse } from "next/server";
import { configured, supabase } from "@/lib/supabase";
import { signedVideo } from "@/lib/video";
export async function GET(req: Request) {
  if (!configured())
    return NextResponse.json(
      { error: "Video provider is not configured." },
      { status: 503 },
    );
  const sb = await supabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("lesson");
  if (!id)
    return NextResponse.json({ error: "Lesson required" }, { status: 400 });
  const { data: content } = await sb
    .from("lesson_content")
    .select("content,course_id")
    .eq("lesson_id", id)
    .single();
  if (!content)
    return NextResponse.json(
      { error: "No access to this lesson." },
      { status: 403 },
    );
  try {
    const { data: progress } = await sb
      .from("lesson_progress")
      .select("position_seconds")
      .eq("user_id", user.id)
      .eq("lesson_id", id)
      .maybeSingle();
    return NextResponse.json(
      {
        ...(await signedVideo(
          content.content,
          progress?.position_seconds || 0,
        )),
        watermark: user.email,
        chapters: content.content?.chapters || [],
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Video is unavailable." },
      { status: 503 },
    );
  }
}
