import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { requireUser, sameOrigin } from "@/lib/security";
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    const { sb } = await requireUser();
    const input = z
      .object({
        lessonId: z.uuid(),
        provider: z.enum(["mux", "bunny"]),
        title: z.string().min(1).max(200),
      })
      .parse(await req.json());
    const { data: lesson } = await sb
      .from("lessons")
      .select("id,course_id")
      .eq("id", input.lessonId)
      .single();
    if (!lesson) throw Error("Choose an existing lesson first.");
    const { data: canManage } = await sb.rpc("can_manage", {
      cid: lesson.course_id,
    });
    if (!canManage) throw Error("Teacher access to this course is required.");
    if (input.provider === "mux") {
      if (!process.env.MUX_TOKEN_ID || !process.env.MUX_TOKEN_SECRET)
        throw Error("Mux upload credentials are not configured.");
      const r = await fetch("https://api.mux.com/video/v1/uploads", {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`).toString("base64")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cors_origin: process.env.NEXT_PUBLIC_APP_URL,
          new_asset_settings: {
            playback_policies: ["signed"],
            passthrough: lesson.id,
            video_quality: "basic",
          },
        }),
      });
      const d = await r.json();
      if (!r.ok) throw Error("Mux could not prepare this upload.");
      return NextResponse.json({ url: d.data.url, uploadId: d.data.id });
    }
    const library = process.env.BUNNY_STREAM_LIBRARY_ID,
      key = process.env.BUNNY_STREAM_API_KEY;
    if (!library || !key)
      throw Error("Bunny upload credentials are not configured.");
    const r = await fetch(
      `https://video.bunnycdn.com/library/${library}/videos`,
      {
        method: "POST",
        headers: { AccessKey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ title: input.title }),
      },
    );
    const d = await r.json();
    if (!r.ok) throw Error("Bunny could not prepare this upload.");
    const expires = String(Math.floor(Date.now() / 1000) + 86400);
    return NextResponse.json({
      videoId: d.guid,
      endpoint: "https://video.bunnycdn.com/tusupload",
      headers: {
        AuthorizationSignature: createHash("sha256")
          .update(library + key + expires + d.guid)
          .digest("hex"),
        AuthorizationExpire: expires,
        LibraryId: library,
        VideoId: d.guid,
      },
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Upload could not be prepared.",
      },
      { status: 400 },
    );
  }
}
