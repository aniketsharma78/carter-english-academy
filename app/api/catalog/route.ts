import { NextResponse } from "next/server";
import { configured, publicClient } from "@/lib/supabase";
export async function GET(req: Request) {
  if (!configured()) return NextResponse.json({ demo: true });
  const sb = publicClient();
  const id = new URL(req.url).searchParams.get("course");
  const { data: course } = await sb
    .from("courses")
    .select("id")
    .eq("id", id)
    .eq("published", true)
    .single();
  if (!course)
    return NextResponse.json({ error: "Course not found." }, { status: 404 });
  const [{ data: modules }, { data: lessons }, { data: reviews }] =
    await Promise.all([
      sb.from("modules").select("*").eq("course_id", id).order("position"),
      sb.from("lessons").select("*").eq("course_id", id).order("position"),
      sb
        .from("reviews")
        .select("id,name,body,rating")
        .eq("course_id", id)
        .eq("approved", true),
    ]);
  return NextResponse.json({ modules, lessons, reviews });
}
