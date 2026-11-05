import { NextResponse } from "next/server";
import { materialCopy } from "@/lib/material-copy";
import { configured, supabase, service } from "@/lib/supabase";
export async function POST(req: Request) {
  if (!configured())
    return NextResponse.json(
      { error: "Storage is not configured." },
      { status: 503 },
    );
  const sb = await supabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 10 * 1024 * 1024)
    return NextResponse.json(
      { error: "Choose a file smaller than 10 MB." },
      { status: 400 },
    );
  const allowed = [
    "application/pdf",
    "text/plain",
    "image/jpeg",
    "image/png",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ];
  if (!allowed.includes(file.type))
    return NextResponse.json(
      { error: "Use a PDF, TXT, JPG, PNG, DOCX or PPTX file." },
      { status: 400 },
    );
  const { data: profile } = await sb
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();
  const bucket =
    form.get("bucket") === "course-materials" && profile?.role === "admin"
      ? "course-materials"
      : "submissions";
  const path = `${bucket === "course-materials" ? String(form.get("course_id") || "general").replace(/[^a-zA-Z0-9_-]/g, "") : user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await sb.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error)
    return NextResponse.json(
      { error: "Upload failed. Check your storage configuration." },
      { status: 400 },
    );
  return NextResponse.json({ path, bucket });
}
export async function GET(req: Request) {
  if (!configured())
    return NextResponse.json(
      { error: "Storage is not configured." },
      { status: 503 },
    );
  const sb = await supabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const material = new URL(req.url).searchParams.get("material");
  if (!material)
    return NextResponse.json(
      { error: "Material is required." },
      { status: 400 },
    );
  const { data: row } = await sb
    .from("materials")
    .select("*")
    .eq("id", material)
    .single();
  if (!row)
    return NextResponse.json(
      { error: "No access to this file." },
      { status: 403 },
    );
  try {
    if (
      new URL(req.url).searchParams.get("view") !== "1" &&
      !row.allow_download
    )
      return NextResponse.json(
        { error: "This material is available in the in-app viewer only." },
        { status: 403 },
      );
    return NextResponse.json(await materialCopy(row, user), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Could not prepare this file.",
      },
      { status: 422 },
    );
  }
}
