import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { zoomSignature } from "@/lib/webhook-signature";
import { service } from "@/lib/supabase";
export async function POST(req: Request) {
  const secret = process.env.ZOOM_WEBHOOK_SECRET;
  if (!secret)
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const raw = await req.text();
  if (
    !zoomSignature(
      raw,
      req.headers.get("x-zm-request-timestamp") || "",
      req.headers.get("x-zm-signature") || "",
      secret,
    )
  )
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (event.event === "endpoint.url_validation") {
      const plainToken = String(event.payload?.plainToken || "");
      return NextResponse.json({
        plainToken,
        encryptedToken: createHmac("sha256", secret)
          .update(plainToken)
          .digest("hex"),
      });
    }
    if (event.event !== "recording.completed")
      return NextResponse.json({ received: true });
    const object = event.payload?.object,
      file = object?.recording_files?.find(
        (f: any) => f.file_type === "MP4" && f.status === "completed",
      );
    if (!file) return NextResponse.json({ received: true });
    const url = new URL(file.download_url);
    if (
      url.protocol !== "https:" ||
      !(url.hostname === "zoom.us" || url.hostname.endsWith(".zoom.us"))
    )
      return NextResponse.json(
        { error: "Unexpected download host" },
        { status: 400 },
      );
    const start = new Date(object.start_time);
    if (Number.isNaN(start.getTime()))
      return NextResponse.json(
        { error: "Recording start time is missing" },
        { status: 400 },
      );
    const db = service();
    const { data: session } = await db
      .from("live_sessions")
      .select("id")
      .eq("external_meeting_id", String(object.id))
      .gte("starts_at", new Date(start.getTime() - 12 * 3600000).toISOString())
      .lte("starts_at", new Date(start.getTime() + 3 * 3600000).toISOString())
      .order("starts_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!session) return NextResponse.json({ received: true, matched: false });
    const { error } = await db.from("recording_imports").upsert(
      {
        id: String(file.id),
        session_id: session.id,
        download_url: url.href,
        download_token: event.download_token || null,
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (error)
      return NextResponse.json(
        { error: "Could not queue recording" },
        { status: 500 },
      );
    return NextResponse.json({ received: true, queued: true });
  } catch {
    return NextResponse.json(
      { error: "Invalid recording event" },
      { status: 400 },
    );
  }
}
