import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { readFile, writeFile } from "node:fs/promises";

process.loadEnvFile?.(".env.local");

const teacherPassword = process.env.DEMO_ADMIN_PASSWORD;
const studentPassword = process.env.DEMO_STUDENT_PASSWORD;

if (!teacherPassword || !studentPassword) {
  throw new Error("Local teacher and student credentials are unavailable.");
}

const pdf = await PDFDocument.create();
pdf.setTitle("Carter English Academy — Project Handover");
pdf.setAuthor("Carter English Academy");
pdf.setSubject("Private project summary and local development credentials");

const page = pdf.addPage([595.28, 841.89]);
const regular = await pdf.embedFont(StandardFonts.Helvetica);
const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
const navy = rgb(0.05, 0.11, 0.2);
const blue = rgb(0.12, 0.33, 0.63);
const lightBlue = rgb(0.92, 0.96, 1);
const gray = rgb(0.35, 0.4, 0.47);
const white = rgb(1, 1, 1);
const margin = 48;
let y = 793;

page.drawRectangle({ x: 0, y: 741, width: 595.28, height: 101, color: navy });
page.drawText("CARTER ENGLISH ACADEMY", {
  x: margin,
  y: 793,
  size: 11,
  font: bold,
  color: rgb(0.44, 0.75, 1),
});
page.drawText("Project handover", {
  x: margin,
  y: 760,
  size: 26,
  font: bold,
  color: white,
});
y = 712;

function heading(text) {
  page.drawText(text, { x: margin, y, size: 13, font: bold, color: navy });
  y -= 22;
}

function line(label, value, options = {}) {
  page.drawText(label, { x: margin, y, size: 9.5, font: bold, color: gray });
  page.drawText(value, {
    x: options.valueX || 155,
    y,
    size: options.size || 9.5,
    font: options.bold ? bold : regular,
    color: options.color || navy,
  });
  y -= options.gap || 17;
}

function paragraph(lines) {
  for (const text of lines) {
    page.drawText(text, { x: margin, y, size: 9.5, font: regular, color: gray });
    y -= 15;
  }
}

heading("Project links");
line("Live website", "https://carter-english-academy.vercel.app", { color: blue });
line("GitHub", "https://github.com/aniketsharma78/carter-english-academy", {
  color: blue,
  size: 8.7,
});
line("Local website", "http://127.0.0.1:3000");
y -= 8;

heading("Current status");
paragraph([
  "The responsive Next.js application is deployed to Vercel and connected to GitHub.",
  "The hosted site currently runs in demo mode until a cloud Supabase project is connected.",
  "The full local Supabase database, authentication and private storage work with Docker.",
]);
y -= 8;

heading("Main features");
paragraph([
  "Public marketing site, course catalogue, demo booking and contact capture.",
  "Student learning portal with lessons, quizzes, classes, materials, doubts and certificates.",
  "Teacher workspace with course editing, learners, schedules, grading and automations.",
  "Responsive layouts verified at 375 px, 768 px and 1440 px across 29 routes.",
]);
y -= 11;

page.drawRectangle({
  x: margin,
  y: y - 142,
  width: 499,
  height: 158,
  color: lightBlue,
  borderColor: rgb(0.72, 0.84, 0.96),
  borderWidth: 1,
});
y -= 8;
page.drawText("PRIVATE LOCAL LOGIN DETAILS", {
  x: margin + 16,
  y,
  size: 10,
  font: bold,
  color: blue,
});
y -= 26;
line("Teacher email", "teacher@example.com", { valueX: 170, bold: true });
line("Teacher password", teacherPassword, { valueX: 170, bold: true });
y -= 3;
line("Student email", "student@example.com", { valueX: 170, bold: true });
line("Student password", studentPassword, { valueX: 170, bold: true });
y -= 7;
page.drawText("These credentials work only with the local Supabase project.", {
  x: margin + 16,
  y,
  size: 8.5,
  font: regular,
  color: gray,
});
y -= 43;

heading("Next production step");
paragraph([
  "Create a free hosted Supabase project, apply the migrations, and add its URL and keys",
  "to Vercel. Then create separate production teacher/student accounts with new passwords.",
]);

page.drawText("CONFIDENTIAL • Keep this document private", {
  x: margin,
  y: 28,
  size: 8,
  font: bold,
  color: gray,
});
page.drawText("Generated 5 November 2026", {
  x: 420,
  y: 28,
  size: 8,
  font: regular,
  color: gray,
});

await writeFile("Carter-Academy-Handover.private.pdf", await pdf.save(), {
  mode: 0o600,
});

// Confirm that a readable PDF was written without logging credential values.
const output = await readFile("Carter-Academy-Handover.private.pdf");
if (!output.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
  throw new Error("Generated handover is not a valid PDF file.");
}
console.log(`Private handover PDF generated (${output.length} bytes).`);
