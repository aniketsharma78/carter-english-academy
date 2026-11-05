export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted)
    throw Error("A quoted field is missing its closing quotation mark.");
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  if (!rows.length) return [];
  const headers = rows.shift()!.map((h) => h.trim().toLowerCase());
  if (new Set(headers).size !== headers.length)
    throw Error("CSV headers must be unique.");
  return rows.map((values, i) => {
    if (values.length !== headers.length)
      throw Error(
        `Row ${i + 2} has ${values.length} fields; expected ${headers.length}.`,
      );
    return Object.fromEntries(headers.map((h, j) => [h, values[j].trim()]));
  });
}
export function toCsv(
  rows: Record<string, unknown>[],
  headers = Object.keys(rows[0] || {}),
) {
  const quote = (v: unknown) => {
    let s = typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return `"${s.replaceAll('"', '""')}"`;
  };
  return [
    headers.map(quote).join(","),
    ...rows.map((r) => headers.map((h) => quote(r[h])).join(",")),
  ].join("\r\n");
}
