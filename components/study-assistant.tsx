"use client";
import { useState } from "react";
import { Button } from "./ui/button";
export default function StudyAssistant({
  courses,
}: {
  courses: Record<string, any>[];
}) {
  const [course, setCourse] = useState(""),
    [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false),
    [answer, setAnswer] = useState<{
      text: string;
      sources: string[];
      fallback: boolean;
    } | null>(null);
  return (
    <details className="panel">
      <summary>Your notes-based study helper</summary>
      <p className="fineprint">
        Uses your teacher's indexed course notes. Check the cited source and ask
        your teacher when you need more guidance. Your question and relevant
        notes are processed by the configured AI provider.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const r = await fetch("/api/study", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ courseId: course, question }),
            });
            const d = await r.json();
            setAnswer(
              d.error ? { text: d.error, sources: [], fallback: true } : d,
            );
          } catch {
            setAnswer({
              text: "Could not connect. Please ask your teacher or try again later.",
              sources: [],
              fallback: true,
            });
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="study-course">Course</label>
        <select
          id="study-course"
          value={course}
          onChange={(e) => setCourse(e.target.value)}
          required
        >
          <option value="">Choose your course...</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <label htmlFor="study-question">
          What would you like to understand?
        </label>
        <textarea
          id="study-question"
          rows={3}
          required
          minLength={3}
          maxLength={1500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <Button className="small" disabled={busy}>
          {busy ? "Checking your notes..." : "Ask about my notes"}
        </Button>
      </form>
      {answer && (
        <div className="lesson-note" role="status">
          <p style={{ whiteSpace: "pre-wrap" }}>{answer.text}</p>
          {answer.sources.map((s) => (
            <small key={s}>
              Source: {s}
              <br />
            </small>
          ))}
          <a className="text-link" href="/student/doubts">
            Ask your teacher
          </a>
        </div>
      )}
    </details>
  );
}
