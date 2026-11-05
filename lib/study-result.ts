export function groundedAnswer(response: Record<string, any>) {
  const outputs = Array.isArray(response.output) ? response.output : [];
  const results = outputs
    .filter((o: any) => o.type === "file_search_call")
    .flatMap((o: any) => o.results || []);
  const messages = outputs
    .filter((o: any) => o.type === "message")
    .flatMap((o: any) => o.content || []);
  const citations = messages.flatMap((m: any) =>
    (m.annotations || []).filter((a: any) => a.type === "file_citation"),
  );
  if (!results.length || !citations.length) return null;
  const allowed = new Set(results.map((r: any) => r.file_id));
  if (citations.some((c: any) => !allowed.has(c.file_id))) return null;
  const text = messages
    .filter((m: any) => m.type === "output_text")
    .map((m: any) => m.text)
    .join("\n")
    .replace(/\uE200filecite.*?\uE201/g, "");
  return text
    ? {
        text,
        sources: [
          ...new Set(
            citations.map((c: any) => String(c.filename || "Course notes")),
          ),
        ],
      }
    : null;
}
