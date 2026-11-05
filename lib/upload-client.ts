"use client";
export async function uploadFile(
  file: File,
  bucket = "submissions",
  course_id?: string,
) {
  const prepare = await fetch("/api/files/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: file.name,
      type: file.type,
      size: file.size,
      bucket,
      course_id,
    }),
  });
  const target = await prepare.json();
  if (!prepare.ok) throw Error(target.error);
  const response = await fetch(target.url, {
    method: "PUT",
    headers: { "Content-Type": file.type, "x-upsert": "false" },
    body: file,
  });
  if (!response.ok) throw Error("The file upload failed. Please try again.");
  return target.path as string;
}
