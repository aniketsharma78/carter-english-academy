import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { requireUser } from "@/lib/security";
const ascii = (v: unknown) =>
  String(v ?? "")
    .replace(/[^\x20-\x7e]/g, " ")
    .slice(0, 120);
export async function GET(req: Request) {
  try {
    const { sb, user, profile } = await requireUser();
    const params = new URL(req.url).searchParams,
      cert = params.get("certificate"),
      payment = params.get("payment");
    const pdf = await PDFDocument.create(),
      font = await pdf.embedFont(StandardFonts.Helvetica),
      bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    let filename = "academy-document.pdf";
    if (cert) {
      const { data: c } = await sb
        .from("certificates")
        .select("*")
        .eq("id", cert)
        .single();
      if (!c) throw Error("Certificate not found.");
      const { data: course } = await sb
        .from("courses")
        .select("title")
        .eq("id", c.course_id)
        .single();
      const page = pdf.addPage([842, 595]);
      page.drawRectangle({
        x: 22,
        y: 22,
        width: 798,
        height: 551,
        borderWidth: 2,
        borderColor: rgb(0.04, 0.35, 0.83),
      });
      const center = (s: string, y: number, size: number, strong = false) => {
        const f = strong ? bold : font,
          t = ascii(s);
        page.drawText(t, {
          x: (842 - f.widthOfTextAtSize(t, size)) / 2,
          y,
          size,
          font: f,
          color: rgb(0.08, 0.17, 0.28),
        });
      };
      center("CARTER ENGLISH ACADEMY", 510, 15, true);
      center("Certificate of Completion", 420, 34);
      center("This recognises the learning milestone achieved by", 365, 13);
      let name = profile.full_name;
      if (c.user_id !== user.id) {
        const { data: learner } = await sb
          .from("users")
          .select("full_name")
          .eq("id", c.user_id)
          .single();
        name = learner?.full_name;
      }
      center(name || "Learner", 310, 26, true);
      center(course?.title || c.course_id, 255, 20);
      center(
        `Issued ${new Date(c.issued_at).toISOString().slice(0, 10)}`,
        190,
        11,
      );
      center(`${process.env.NEXT_PUBLIC_APP_URL}/verify/${c.id}`, 115, 9);
      center(
        "Course completion recognition. Not an accredited qualification.",
        75,
        9,
      );
      filename = `certificate-${c.id}.pdf`;
    } else if (payment) {
      const { data: p } = await sb
        .from("payments")
        .select("*")
        .eq("id", payment)
        .single();
      if (!p || p.status !== "paid")
        throw Error("A paid transaction is required.");
      const { data: course } = await sb
        .from("courses")
        .select("title")
        .eq("id", p.course_id)
        .single();
      const page = pdf.addPage([595, 842]);
      const lines = [
        "CARTER ENGLISH ACADEMY",
        "PAYMENT RECEIPT",
        `Receipt: ${p.id}`,
        `Date: ${new Date(p.created_at).toISOString().slice(0, 10)}`,
        `Course: ${course?.title || p.course_id}`,
        `Paid: ${p.currency.toUpperCase()} ${Number(p.amount).toFixed(2)}`,
        `Provider: ${p.provider}`,
        `Reference: ${p.provider_id}`,
        `Account: ${user.email}`,
        "This receipt confirms payment. It is not a tax invoice.",
      ];
      lines.forEach((line, i) =>
        page.drawText(ascii(line), {
          x: 45,
          y: 780 - i * 42,
          font: i < 2 ? bold : font,
          size: i === 0 ? 20 : 11,
        }),
      );
      filename = `receipt-${p.id}.pdf`;
    } else throw Error("Choose a certificate or payment.");
    return new Response(new Uint8Array(await pdf.save()), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Document is unavailable." },
      { status: 400 },
    );
  }
}
