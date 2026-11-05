import { NextResponse } from "next/server";
import { configured, service } from "@/lib/supabase";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!configured()) return NextResponse.json({ verified: false, demo: true });
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id))
    return NextResponse.json({ verified: false }, { status: 404 });
  const { data: cert } = await service()
    .from("certificates")
    .select("id,course_id,issued_at")
    .eq("id", id)
    .single();
  if (!cert) return NextResponse.json({ verified: false }, { status: 404 });
  const { data: course } = await service()
    .from("courses")
    .select("title")
    .eq("id", cert.course_id)
    .single();
  return NextResponse.json({
    verified: true,
    id: cert.id,
    course: course?.title,
    issued_at: cert.issued_at,
  });
}
