import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, sameOrigin } from "@/lib/security";
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) throw Error("Invalid origin");
    const { sb, user, profile } = await requireUser();
    const p = z
      .object({
        name: z.string().min(1).max(180),
        type: z.enum([
          "application/pdf",
          "text/plain",
          "image/jpeg",
          "image/png",
          "image/webp",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        ]),
        size: z
          .number()
          .int()
          .positive()
          .max(25 * 1024 * 1024),
        bucket: z
          .enum(["submissions", "course-materials", "public-assets"])
          .default("submissions"),
        course_id: z.string().optional(),
      })
      .parse(await req.json());
    const { data: manage } = p.course_id
      ? await sb.rpc("can_manage", { cid: p.course_id })
      : { data: false };
    if (
      p.bucket !== "submissions" &&
      profile.role !== "admin" &&
      !(p.bucket === "course-materials" && manage)
    )
      throw Error("Teacher access required.");
    if (p.bucket === "public-assets" && p.size > 5 * 1024 * 1024)
      throw Error("Use a branding image smaller than 5 MB.");
    if (p.bucket === "public-assets" && !p.type.startsWith("image/"))
      throw Error("Public assets must be images.");
    const prefix =
      p.bucket === "submissions"
        ? user.id
        : p.bucket === "public-assets"
          ? "branding"
          : p.course_id;
    if (!prefix || !/^[a-zA-Z0-9_-]+$/.test(prefix))
      throw Error("Choose a course first.");
    const path = `${prefix}/${crypto.randomUUID()}-${p.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { data, error } = await sb.storage
      .from(p.bucket)
      .createSignedUploadUrl(path);
    if (error)
      throw Error(
        "Could not prepare a private upload. Check your storage configuration.",
      );
    return NextResponse.json({
      url: data.signedUrl,
      path,
      publicUrl:
        p.bucket === "public-assets"
          ? sb.storage.from(p.bucket).getPublicUrl(path).data.publicUrl
          : undefined,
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
