import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
export async function learningPdf(text: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Carter English Academy · Learning notes");
  pdf.setAuthor("Carter English Academy");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  let page = pdf.addPage([595, 842]),
    y = 782;
  const safe = text.replace(/[^\x20-\x7E\n]/g, " ");
  for (const paragraph of safe.split("\n")) {
    const words = paragraph.split(/\s+/);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, 11) > 485) {
        page.drawText(line, {
          x: 55,
          y,
          size: 11,
          font,
          color: rgb(0.08, 0.17, 0.28),
        });
        y -= 19;
        line = word;
        if (y < 60) {
          page = pdf.addPage([595, 842]);
          y = 782;
        }
      } else line = candidate;
    }
    page.drawText(line, {
      x: 55,
      y,
      size: 11,
      font,
      color: rgb(0.08, 0.17, 0.28),
    });
    y -= 22;
    if (y < 60) {
      page = pdf.addPage([595, 842]);
      y = 782;
    }
  }
  for (const [i, p] of pdf.getPages().entries()) {
    p.drawText(`CARTER ENGLISH ACADEMY | Practice with purpose | ${i + 1}`, {
      x: 55,
      y: 30,
      size: 8,
      font,
      color: rgb(0.4, 0.46, 0.55),
    });
  }
  return pdf.save();
}
export async function downloadPdf(name: string, text: string) {
  const bytes = await learningPdf(text);
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
