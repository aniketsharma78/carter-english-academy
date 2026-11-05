"use client";
import { useState } from "react";
import { Button } from "./ui/button";
export default function CourseOrder({
  tables,
  notify,
  reload,
}: {
  tables: Record<string, Record<string, any>[]>;
  notify: (s: string) => void;
  reload: () => void;
}) {
  const [course, setCourse] = useState(""),
    [kind, setKind] = useState("lessons"),
    [order, setOrder] = useState<string[] | null>(null),
    [busy, setBusy] = useState(false);
  const source = (tables[kind] || [])
      .filter((l) => l.course_id === course)
      .sort((a, b) => a.position - b.position),
    ids = order || source.map((l) => l.id);
  function move(from: number, to: number) {
    const next = [...ids];
    const [value] = next.splice(from, 1);
    next.splice(to, 0, value);
    setOrder(next);
  }
  return (
    <details className="panel">
      <summary>Arrange your course roadmap</summary>
      <p className="fineprint">
        Drag a row to reorder, or use the arrow buttons. Save when the sequence
        feels right.
      </p>
      <div className="filter-bar">
        <select
          aria-label="Course to arrange"
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            setOrder(null);
          }}
        >
          <option value="">Choose a course...</option>
          {(tables.courses || []).map((c) => (
            <option value={c.id} key={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Arrange lessons or modules"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setOrder(null);
          }}
        >
          <option value="lessons">Lessons</option>
          <option value="modules">Modules</option>
        </select>
      </div>
      {ids.map((id, i) => (
        <div
          className="builder-row"
          key={id}
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const from = Number(e.dataTransfer.getData("text/plain"));
            if (Number.isInteger(from) && from >= 0 && from < ids.length)
              move(from, i);
          }}
        >
          <span aria-hidden="true">⠿</span>
          <span className="pill">{i + 1}</span>
          <strong>{source.find((l) => l.id === id)?.title}</strong>
          <button
            aria-label={`Move item ${i + 1} up`}
            disabled={i === 0}
            onClick={() => move(i, i - 1)}
          >
            ↑
          </button>
          <button
            aria-label={`Move item ${i + 1} down`}
            disabled={i === ids.length - 1}
            onClick={() => move(i, i + 1)}
          >
            ↓
          </button>
        </div>
      ))}
      {ids.length > 0 && (
        <Button
          className="small"
          disabled={!order || busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await fetch("/api/learning", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "reorder",
                  data: { course_id: course, kind, ids },
                }),
              });
              const d = await r.json();
              if (!r.ok) throw Error(d.error);
              notify("Course order saved.");
              setOrder(null);
              reload();
            } catch (e) {
              notify(
                e instanceof Error ? e.message : "Could not save this order.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          Save order
        </Button>
      )}
    </details>
  );
}
