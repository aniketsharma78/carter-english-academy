import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, sameOrigin } from "@/lib/security";
import { service } from "@/lib/supabase";
export const maxDuration = 60;
export async function POST(req: Request) {
  let locked: { course: string; token: string } | undefined;
  try {
    if (!sameOrigin(req)) throw Error("Invalid origin");
    await requireUser(true);
    if (!process.env.OPENAI_API_KEY)
      throw Error("The study assistant API key is not configured.");
    const { materialId } = z
      .object({ materialId: z.uuid() })
      .parse(await req.json());
    const db = service();
    const { data: material } = await db
      .from("materials")
      .select("*")
      .eq("id", materialId)
      .single();
    if (!material) throw Error("Study material not found.");
    if (!/\.(pdf|txt|docx|pptx)$/i.test(material.storage_path))
      throw Error("Use PDF, TXT, DOCX or PPTX notes for the study assistant.");
    const { data: existing } = await db
      .from("material_knowledge")
      .select("*")
      .eq("material_id", material.id)
      .maybeSingle();
    if (existing?.file_id && existing.storage_path === material.storage_path)
      return NextResponse.json({ message: "These notes are already indexed." });
    const token = crypto.randomUUID();
    const { data: claimed } = await db.rpc("claim_knowledge", {
      p_course: material.course_id,
      p_token: token,
    });
    if (!claimed)
      throw Error(
        "Another file in this course is being prepared. Try again shortly.",
      );
    locked = { course: material.course_id, token };
    const headers = { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` };
    const { data: knowledge } = await db
      .from("course_knowledge")
      .select("*")
      .eq("course_id", material.course_id)
      .single();
    let store = knowledge?.vector_store_id;
    if (!store) {
      const r = await fetch("https://api.openai.com/v1/vector_stores", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Course ${material.course_id}` }),
        signal: AbortSignal.timeout(20000),
      });
      const d = await r.json();
      if (!r.ok) throw Error("Could not create the course knowledge library.");
      store = d.id;
      const { error } = await db
        .from("course_knowledge")
        .update({ vector_store_id: store })
        .eq("course_id", material.course_id)
        .eq("claim_token", token);
      if (error) throw Error("Could not save the knowledge library reference.");
    }
    const { data: file, error } = await db.storage
      .from("course-materials")
      .download(material.storage_path);
    if (error || !file) throw Error("The original study file is unavailable.");
    const form = new FormData();
    form.set("purpose", "assistants");
    form.set("file", file, material.storage_path.split("/").pop());
    const upload = await fetch("https://api.openai.com/v1/files", {
      method: "POST",
      headers,
      body: form,
      signal: AbortSignal.timeout(25000),
    });
    const uploaded = await upload.json();
    if (!upload.ok)
      throw Error("The AI provider could not accept these notes.");
    const attach = await fetch(
      `https://api.openai.com/v1/vector_stores/${store}/files`,
      {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ file_id: uploaded.id }),
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!attach.ok)
      throw Error("Could not add these notes to the course knowledge library.");
    const { error: save } = await db.from("material_knowledge").upsert({
      material_id: material.id,
      course_id: material.course_id,
      file_id: uploaded.id,
      storage_path: material.storage_path,
      status: "submitted",
    });
    if (save)
      throw Error(
        "Indexing was submitted but the local receipt could not be saved.",
      );
    if (existing?.file_id) {
      await fetch(
        `https://api.openai.com/v1/vector_stores/${store}/files/${existing.file_id}`,
        { method: "DELETE", headers },
      );
      await fetch(`https://api.openai.com/v1/files/${existing.file_id}`, {
        method: "DELETE",
        headers,
      });
    }
    return NextResponse.json({
      message:
        "Notes submitted for indexing. They become searchable after the provider finishes processing.",
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Could not index these notes.",
      },
      { status: 400 },
    );
  } finally {
    if (locked)
      await service()
        .from("course_knowledge")
        .update({ locked_until: null, claim_token: null })
        .eq("course_id", locked.course)
        .eq("claim_token", locked.token);
  }
}

export async function DELETE(req: Request) {
  try {
    if (!sameOrigin(req)) throw Error("Invalid origin");
    await requireUser(true);
    if (!process.env.OPENAI_API_KEY)
      throw Error("The AI provider is not configured.");
    const { materialId } = z
      .object({ materialId: z.uuid() })
      .parse(await req.json());
    const db = service();
    const { data: file } = await db
      .from("material_knowledge")
      .select("*")
      .eq("material_id", materialId)
      .single();
    if (!file)
      return NextResponse.json({ message: "These notes are not indexed." });
    const { data: store } = await db
      .from("course_knowledge")
      .select("vector_store_id")
      .eq("course_id", file.course_id)
      .single();
    const headers = { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` };
    if (store?.vector_store_id) {
      const r = await fetch(
        `https://api.openai.com/v1/vector_stores/${store.vector_store_id}/files/${file.file_id}`,
        { method: "DELETE", headers },
      );
      if (!r.ok && r.status !== 404)
        throw Error("The provider could not remove this indexed file.");
    }
    const r = await fetch(`https://api.openai.com/v1/files/${file.file_id}`, {
      method: "DELETE",
      headers,
    });
    if (!r.ok && r.status !== 404)
      throw Error("The provider could not delete this file.");
    await db.from("material_knowledge").delete().eq("material_id", materialId);
    return NextResponse.json({
      message: "Notes removed from the AI knowledge library.",
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Could not remove these notes.",
      },
      { status: 400 },
    );
  }
}
