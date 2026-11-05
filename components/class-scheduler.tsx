"use client";
import { useState } from "react";
import { Button } from "./ui/button";
export default function ClassScheduler({
  courses,
  batches,
  notify,
  reload,
}: {
  courses: Record<string, any>[];
  batches: Record<string, any>[];
  notify: (s: string) => void;
  reload: () => void;
}) {
  const [course, setCourse] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <details className="panel">
      <summary>Schedule a class or a weekly series</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const f = new FormData(e.currentTarget);
            const data = Object.fromEntries(f);
            const r = await fetch("/api/learning", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "class-series",
                data: {
                  ...data,
                  start: new Date(String(data.start)).toISOString(),
                  weeks: Number(data.weeks),
                },
              }),
            });
            const d = await r.json();
            if (!r.ok) throw Error(d.error);
            notify(`${d.count} class sessions scheduled.`);
            reload();
          } catch (e) {
            notify(
              e instanceof Error ? e.message : "Could not create the schedule.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="series-title">Class title</label>
        <input id="series-title" name="title" required />
        <label htmlFor="series-course">Course</label>
        <select
          id="series-course"
          name="course_id"
          required
          value={course}
          onChange={(e) => setCourse(e.target.value)}
        >
          <option value="">Choose a course...</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <label htmlFor="series-batch">Batch (optional)</label>
        <select id="series-batch" name="batch_id">
          <option value="">All course learners</option>
          {batches
            .filter((b) => b.course_id === course)
            .map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
        </select>
        <label htmlFor="series-start">
          First class (your local date and time)
        </label>
        <input id="series-start" name="start" type="datetime-local" required />
        <label htmlFor="series-zone">Recurring schedule time zone</label>
        <select id="series-zone" name="timezone" defaultValue="Asia/Kolkata">
          {[
            "Asia/Kolkata",
            "America/New_York",
            "America/Chicago",
            "America/Los_Angeles",
            "Europe/London",
            "Australia/Sydney",
            "UTC",
          ].map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
        <label htmlFor="series-weeks">Number of weekly sessions</label>
        <input
          id="series-weeks"
          name="weeks"
          type="number"
          min="1"
          max="52"
          defaultValue="1"
          required
        />
        <label htmlFor="series-url">Zoom / Google Meet URL</label>
        <input
          id="series-url"
          name="url"
          type="url"
          required
          placeholder="https://meet.google.com/..."
        />
        <Button disabled={busy}>Create schedule</Button>
      </form>
    </details>
  );
}
