import { createClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
const local = process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:55321";
test.skip(
  !local,
  "Real-backend tests only mutate the isolated local Carter Supabase project.",
);
test.beforeAll(async () => {
  if (!local) return;
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
  await db.from("request_limits").delete().neq("key", "");
});
async function login(page: Page, role: "teacher" | "student") {
  const password =
    role === "teacher"
      ? process.env.DEMO_ADMIN_PASSWORD
      : process.env.DEMO_STUDENT_PASSWORD;
  expect(Boolean(password)).toBe(true);
  const response = await page.request.post("/api/auth", {
    data: { email: `${role}@example.com`, password },
  });
  expect(response.status()).toBe(200);
}
test("teacher visual editor writes a real published course", async ({
  page,
}) => {
  await login(page, "teacher");
  await page.goto("/admin/courses");
  await expect(
    page.getByRole("heading", { name: "Build the next lightbulb moment." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const id = `verification-${Date.now()}`;
  await page.getByLabel("Course address / identifier").fill(id);
  await page
    .getByLabel("title", { exact: true })
    .fill("Local verification course");
  await page.getByLabel("price", { exact: true }).fill("0");
  await page.getByLabel("Publish this course").check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  const data = await (await page.request.get("/api/learning")).json();
  expect(data.data.courses.some((c: any) => c.id === id && c.published)).toBe(
    true,
  );
  const removed = await page.request.post("/api/learning", {
    data: { action: "admin-delete", entity: "courses", id, data: {} },
  });
  expect(removed.ok()).toBe(true);
});
test("student progress, unpaid access, timed quiz and private PDF work against Supabase", async ({
  page,
}) => {
  await login(page, "student");
  let data = await (await page.request.get("/api/learning")).json();
  const own = data.data.lessons.find(
    (l: any) => l.course_id === "ielts-masterclass",
  );
  expect(Boolean(own)).toBe(true);
  const save = await page.request.post("/api/learning", {
    data: {
      action: "progress",
      data: {
        lesson_id: own.id,
        course_id: own.course_id,
        position_seconds: 37,
        completed: true,
      },
    },
  });
  expect(save.ok()).toBe(true);
  data = await (await page.request.get("/api/learning")).json();
  expect(
    data.data.lesson_progress.some(
      (p: any) =>
        p.lesson_id === own.id && p.position_seconds === 37 && p.completed,
    ),
  ).toBe(true);
  const unpaid = data.data.lessons.find(
    (l: any) => l.course_id === "speak-with-confidence" && !l.preview,
  );
  const denied = await page.request.get(`/api/lesson?id=${unpaid.id}`);
  expect(denied.status()).toBe(403);
  const free = await page.request.post("/api/checkout", {
    data: { courseId: "ielts-starter" },
  });
  expect(free.ok()).toBe(true);
  data = await (await page.request.get("/api/learning")).json();
  const quiz = data.data.quizzes.find(
    (q: any) => q.course_id === "ielts-starter",
  );
  const start = await (
    await page.request.post("/api/learning", {
      data: { action: "quiz-start", data: { quiz_id: quiz.id } },
    })
  ).json();
  const question = data.data.questions.find((q: any) => q.quiz_id === quiz.id);
  const result = await (
    await page.request.post("/api/learning", {
      data: {
        action: "quiz",
        data: {
          quiz_id: quiz.id,
          attempt_id: start.attempt_id,
          answers: { [question.id]: "2" },
        },
      },
    })
  ).json();
  expect(result.score).toBe(100);
  const material = data.data.materials.find(
    (m: any) => m.course_id === "ielts-masterclass",
  );
  const view = await page.request.get(
    `/api/files?material=${material.id}&view=1`,
  );
  expect(view.ok()).toBe(true);
  const prepared = await view.json();
  const file = await page.request.get(prepared.url);
  expect(file.ok()).toBe(true);
  expect((await file.body()).subarray(0, 4).toString()).toBe("%PDF");
  await page.goto("/student");
  await expect(
    page.getByRole("heading", { name: "Your next chapter, in progress." }),
  ).toBeVisible();
});
test("doubt and teacher reply persist between independent authenticated browsers", async ({
  page,
  browser,
}) => {
  await login(page, "student");
  const title = `Local verification question ${Date.now()}`;
  const question = await page.request.post("/api/learning", {
    data: {
      action: "doubt",
      data: {
        course_id: "ielts-masterclass",
        title,
        body: "How can I improve topic sentences?",
      },
    },
  });
  expect(question.ok()).toBe(true);
  const context = await browser.newContext();
  const teacher = await context.newPage();
  await login(teacher, "teacher");
  const data = await (await teacher.request.get("/api/learning")).json();
  const doubt = data.data.doubts.find((d: any) => d.title === title);
  expect(Boolean(doubt)).toBe(true);
  const reply = await teacher.request.post("/api/learning", {
    data: {
      action: "admin-save",
      entity: "doubt_replies",
      data: {
        doubt_id: doubt.id,
        body: "Use one clear main idea, followed by a relevant example.",
      },
    },
  });
  expect(reply.ok()).toBe(true);
  const studentData = await (await page.request.get("/api/learning")).json();
  expect(
    studentData.data.doubt_replies.some(
      (r: any) =>
        r.doubt_id === doubt.id && r.body.includes("one clear main idea"),
    ),
  ).toBe(true);
  await context.close();
});
test("the third login revokes the oldest device session", async ({
  browser,
}) => {
  const contexts = await Promise.all([
    browser.newContext(),
    browser.newContext(),
    browser.newContext(),
  ]);
  const pages = [];
  for (const context of contexts) {
    const p = await context.newPage();
    await login(p, "student");
    pages.push(p);
  }
  expect((await pages[0].request.get("/api/learning")).status()).toBe(401);
  expect((await pages[2].request.get("/api/learning")).status()).toBe(200);
  for (const context of contexts) await context.close();
});

test("CSV invitation is captured locally and its callback establishes an account", async ({
  page,
}) => {
  await login(page, "teacher");
  const email = `local-invite-${Date.now()}@example.com`;
  const imported = await page.request.post("/api/students/import", {
    data: {
      invite: true,
      rows: [
        {
          full_name: "Invited local learner",
          email,
          course_id: "ielts-starter",
        },
      ],
    },
  });
  expect(imported.ok()).toBe(true);
  let messageId = "";
  await expect
    .poll(
      async () => {
        const response = await page.request.get(
          "http://127.0.0.1:55324/api/v1/messages",
        );
        const mailbox = await response.json();
        const message = (mailbox.messages || []).find((m: any) =>
          (m.To || []).some((recipient: any) => recipient.Address === email),
        );
        messageId = message?.ID || "";
        return Boolean(messageId);
      },
      { timeout: 15000 },
    )
    .toBe(true);
  const emailResponse = await page.request.get(
    `http://127.0.0.1:55324/api/v1/message/${messageId}`,
  );
  const mail = await emailResponse.json();
  const html = String(
    mail.HTML || mail.html || mail.Text || mail.text || "",
  ).replaceAll("&amp;", "&");
  const found = html.match(/https?:\/\/[^"'<>\s]+\/auth\/callback\?[^"'<>\s]+/);
  expect(Boolean(found)).toBe(true);
  const target = new URL(found![0]);
  await page.request.delete("/api/auth");
  let status = 0;
  try {
    const confirmed = await page.request.get(target.pathname + target.search);
    status = confirmed.status();
  } catch {
    throw Error("The local invitation callback could not be verified.");
  }
  expect(status).toBe(200);
  await page.goto("/student/profile");
  await expect(
    page.getByRole("heading", { name: "Make yourself at home." }),
  ).toBeVisible();
  const account = await (await page.request.get("/api/learning")).json();
  expect(account.user.email).toBe(email);
});
