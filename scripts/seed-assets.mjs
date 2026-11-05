import { createClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts } from "pdf-lib";
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY)
  throw Error("Configure Supabase before uploading seed materials.");
const sb = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const pdf = await PDFDocument.create();
const page = pdf.addPage();
const font = await pdf.embedFont(StandardFonts.Helvetica);
const lines = [
  "IELTS Writing Task 2: Your planning checklist",
  "Carter English Academy",
  "1. Read the prompt twice. Identify both views and the question.",
  "2. Decide on your position before writing.",
  "3. Plan one main point and a relevant example per paragraph.",
  "4. Write a clear introduction and a concise conclusion.",
  "5. Check subject-verb agreement, articles, and punctuation.",
  "Practice prompt: Should schools teach practical life skills?",
  "Plan for 5 minutes. Write for 30. Review for 5.",
];
lines.forEach((t, i) =>
  page.drawText(t, { x: 50, y: 780 - i * 35, size: i === 0 ? 17 : 11, font }),
);
const path = "ielts-masterclass/writing-checklist.pdf";
const { error } = await sb.storage
  .from("course-materials")
  .upload(path, await pdf.save(), {
    contentType: "application/pdf",
    upsert: true,
  });
if (error) throw error;
const { data: existing } = await sb
  .from("materials")
  .select("id")
  .eq("storage_path", path)
  .limit(1);
if (!existing?.length) {
  const { error } = await sb.from("materials").insert({
    course_id: "ielts-masterclass",
    title: "Writing Task 2: Your planning checklist",
    storage_path: path,
    allow_download: true,
  });
  if (error) throw error;
}
console.log("Uploaded a private study PDF and linked the material record.");
