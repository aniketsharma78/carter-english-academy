import { test, expect } from "@playwright/test";
test("public, student and teacher pages fit 375, 768 and 1440 pixels", async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of [
      "/",
      "/courses",
      "/courses/ielts-masterclass",
      "/about",
      "/resources",
      "/book-demo",
      "/contact",
      "/login",
      "/student",
      "/student/learn",
      "/student/classes",
      "/student/materials",
      "/student/assignments",
      "/student/quiz",
      "/student/doubts",
      "/student/certificates",
      "/student/payments",
      "/student/profile",
      "/admin",
      "/admin/courses",
      "/admin/students",
      "/admin/classes",
      "/admin/assignments",
      "/admin/doubts",
      "/admin/announcements",
      "/admin/bookings",
      "/admin/payments",
      "/admin/reviews",
      "/admin/settings",
    ]) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      expect(overflow, `${route} overflows at ${width}px`).toBe(false);
    }
  }
  expect(errors).toEqual([]);
});
test("booking, filtering, learning, quiz and teacher reply work in demo", async ({
  page,
}) => {
  await page.goto("/courses");
  await page.getByLabel("Search courses").fill("confidence");
  await expect(page.locator(".course-card")).toHaveCount(1);
  await page.goto("/book-demo");
  await page.getByRole("button", { name: "10:00 AM", exact: true }).click();
  await page.getByLabel("Your name", { exact: true }).fill("Alex Johnson");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("alex@example.com");
  await page.getByLabel("Phone / WhatsApp").fill("+12025550123");
  await page.getByRole("button", { name: "Book my free demo" }).click();
  await expect(page.getByText("You’ve taken the first step.")).toBeVisible();
  await page.goto("/admin/bookings");
  await expect(page.getByText("Alex Johnson · 10:00 AM")).toBeVisible();
  await page.goto("/student/learn");
  await page.getByRole("button", { name: "Mark complete & continue" }).click();
  await expect(
    page.getByRole("heading", {
      name: "Understanding the band descriptors",
      exact: true,
    }),
  ).toHaveCount(2);
  await page.goto("/student/quiz");
  await page.getByLabel("Four", { exact: true }).check();
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByText("Your score: 100%")).toBeVisible();
  await page.goto("/student/doubts");
  await page.getByLabel("A short title").fill("How do I structure my essay?");
  await page
    .getByLabel("Your question", { exact: true })
    .fill("Should each paragraph include an example?");
  await page.getByRole("button", { name: "Ask a doubt", exact: true }).click();
  await page.goto("/admin/doubts");
  await page
    .getByLabel("Reply to student")
    .fill("Yes. Use one relevant example to support your main point.");
  await page.getByRole("button", { name: "Reply & resolve" }).click();
  await page.goto("/student/doubts");
  await expect(
    page.getByText(
      "Coach’s reply: Yes. Use one relevant example to support your main point.",
    ),
  ).toBeVisible();
});
test("checkout is explicitly demo and privileged endpoints reject unauthorised requests", async ({
  request,
}) => {
  const checkout = await request.post("/api/checkout", {
    data: { courseId: "ielts-masterclass" },
  });
  expect(await checkout.json()).toEqual({ demo: true });
  expect((await request.get("/api/automations")).status()).toBe(401);
  expect(
    (
      await request.post("/api/auth", {
        data: { email: "fake@example.com", password: "password123" },
      })
    ).status(),
  ).toBe(503);
  expect(
    (await request.post("/api/demo-booking", { data: { name: "" } })).status(),
  ).toBe(400);
});
