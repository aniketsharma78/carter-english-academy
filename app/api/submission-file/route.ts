import { NextResponse } from "next/server";
import { configured, supabase, service } from "@/lib/supabase";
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
  const id = new URL(req.url).searchParams.get("id");
  const { data: row } = await sb
    .from("submissions")
    .select("storage_path")
    .eq("id", id)
    .single();
  if (!row?.storage_path)
    return NextResponse.json(
      { error: "No accessible attachment was found." },
      { status: 404 },
    );
  const { data, error } = await service()
    .storage.from("submissions")
    .createSignedUrl(row.storage_path, 120);
  if (error)
    return NextResponse.json(
      { error: "The file is unavailable." },
      { status: 404 },
    );
  return NextResponse.json(
    { url: data.signedUrl },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
