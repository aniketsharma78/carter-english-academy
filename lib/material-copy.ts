import "server-only";
import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { service } from "./supabase";
export async function materialCopy(
  row: Record<string, any>,
  user: { id: string; email?: string },
) {
  const db = service();
  let path = row.storage_path;
  if (/\.pdf$/i.test(path)) {
    const key = createHash("sha256")
      .update(`${row.id}:${path}:${user.id}:${user.email}`)
      .digest("hex");
    const { data: cached } = await db
      .from("viewer_copies")
      .select("*")
      .eq("cache_key", key)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (cached) path = cached.path;
    else {
      const { data: file, error } = await db.storage
        .from("course-materials")
        .download(path);
      if (error || !file) throw Error("File is unavailable.");
      let bytes: Uint8Array;
      try {
        const pdf = await PDFDocument.load(await file.arrayBuffer()),
          font = await pdf.embedFont(StandardFonts.Helvetica);
        for (const page of pdf.getPages())
          page.drawText((user.email || user.id).replace(/[^\x20-\x7e]/g, ""), {
            x: 35,
            y: page.getHeight() / 2,
            size: 18,
            font,
            color: rgb(0.45, 0.5, 0.6),
            opacity: 0.2,
            rotate: degrees(30),
          });
        bytes = new Uint8Array(await pdf.save());
      } catch {
        throw Error(
          "This PDF could not be prepared. Ask your teacher for an unlocked source PDF.",
        );
      }
      path = `_viewer/${user.id}/${key}-${new Date().toISOString().slice(0, 10)}.pdf`;
      const { error: upload } = await db.storage
        .from("course-materials")
        .upload(path, bytes, { contentType: "application/pdf", upsert: true });
      if (upload) throw Error("Could not prepare your watermarked copy.");
      const { error: receipt } = await db
        .from("viewer_copies")
        .upsert({
          cache_key: key,
          user_id: user.id,
          path,
          expires_at: new Date(Date.now() + 86400000).toISOString(),
        });
      if (receipt) throw Error("Could not save your viewer copy.");
    }
  } else if (!row.allow_download && !/\.(png|jpe?g|webp)$/i.test(path))
    throw Error(
      "Preview-only files must be PDF or images. Ask your teacher to enable downloads for this file.",
    );
  const { data, error } = await db.storage
    .from("course-materials")
    .createSignedUrl(path, 120);
  if (error) throw Error("File is unavailable.");
  let downloadUrl;
  if (row.allow_download) {
    const signed = await db.storage
      .from("course-materials")
      .createSignedUrl(path, 120, {
        download: row.storage_path.split("/").pop(),
      });
    downloadUrl = signed.data?.signedUrl;
  }
  return {
    url: data.signedUrl,
    downloadUrl,
    allowDownload: Boolean(row.allow_download),
  };
}
export async function purgeViewerCopies() {
  const db = service();
  const { data: rows } = await db
    .from("viewer_copies")
    .select("cache_key,path")
    .lt("expires_at", new Date().toISOString())
    .limit(100);
  if (!rows?.length) return;
  const { error } = await db.storage
    .from("course-materials")
    .remove(rows.map((r) => r.path));
  if (!error)
    for (const row of rows)
      await db
        .from("viewer_copies")
        .delete()
        .eq("cache_key", row.cache_key)
        .eq("path", row.path)
        .lt("expires_at", new Date().toISOString());
}
