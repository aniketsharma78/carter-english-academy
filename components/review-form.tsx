"use client";
import { useState } from "react";
import { Button } from "./ui/button";
export default function ReviewForm({
  courses,
  notify,
}: {
  courses: Record<string, any>[];
  notify: (s: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <details className="panel">
      <summary>Share your learning experience</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const form = e.currentTarget;
          try {
            const f = new FormData(form);
            const r = await fetch("/api/learning", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "review",
                data: {
                  course_id: f.get("course_id"),
                  rating: Number(f.get("rating")),
                  body: f.get("body"),
                },
              }),
            });
            const d = await r.json();
            if (!r.ok) throw Error(d.error);
            notify(
              "Thank you. Your review will appear after your teacher approves it.",
            );
            form.reset();
          } catch (e) {
            notify(
              e instanceof Error ? e.message : "Could not submit your review.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="review-course">Course</label>
        <select id="review-course" name="course_id" required>
          <option value="">Choose a course...</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <label htmlFor="review-rating">Your rating</label>
        <select id="review-rating" name="rating" defaultValue="5">
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} / 5
            </option>
          ))}
        </select>
        <label htmlFor="review-body">Your experience</label>
        <textarea
          id="review-body"
          name="body"
          rows={4}
          required
          minLength={10}
          maxLength={2000}
        />
        <Button disabled={busy}>Submit review</Button>
      </form>
    </details>
  );
}
