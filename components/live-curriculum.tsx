"use client";
import { useEffect, useState } from "react";
import { Play, Lock, ChevronDown, X } from "lucide-react";
type Lesson = {
  id: string;
  title: string;
  module_id: string;
  preview: boolean;
};
export default function LiveCurriculum({
  course,
  notify,
}: {
  course: string;
  notify: (s: string) => void;
}) {
  const [modules, setModules] = useState<{ id: string; title: string }[]>([]),
    [lessons, setLessons] = useState<Lesson[]>([]),
    [ready, setReady] = useState(false),
    [preview, setPreview] = useState("");
  useEffect(() => {
    fetch(`/api/catalog?course=${encodeURIComponent(course)}`)
      .then((r) => r.json())
      .then((d) => {
        setModules(d.modules || []);
        setLessons(d.lessons || []);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [course]);
  async function open(l: Lesson) {
    if (!l.preview) return notify("Enrol to unlock this lesson.");
    const r = await fetch(`/api/lesson?id=${l.id}`);
    const d = await r.json();
    if (!r.ok) return notify(d.error);
    setPreview(d.content?.text || "Your teacher is preparing this preview.");
  }
  const groups = [
    ...modules,
    ...(lessons.some((l) => !l.module_id)
      ? [{ id: "", title: "Your learning roadmap" }]
      : []),
  ];
  return (
    <>
      {!ready ? (
        <div className="skeleton" style={{ height: 150 }} />
      ) : groups.length ? (
        groups.map((m) => (
          <details className="curriculum" key={m.id} open>
            <summary>
              {m.title}
              <ChevronDown size={16} />
            </summary>
            {lessons
              .filter((l) => (l.module_id || "") === m.id)
              .map((l) => (
                <button key={l.id} onClick={() => open(l)}>
                  <Play size={14} />
                  {l.title}
                  <small>
                    {l.preview ? "FREE PREVIEW" : <Lock size={13} />}
                  </small>
                </button>
              ))}
          </details>
        ))
      ) : (
        <p className="muted">
          Your teacher will publish the learning roadmap here.
        </p>
      )}
      {preview && (
        <div className="modal-backdrop">
          <div
            className="modal"
            role="dialog"
            aria-label="Free lesson preview"
            aria-modal="true"
          >
            <button
              className="modal-close"
              aria-label="Close preview"
              onClick={() => setPreview("")}
            >
              <X />
            </button>
            <p className="eyebrow">YOUR FREE LESSON PREVIEW</p>
            <h2>A little practice, a new beginning.</h2>
            <p style={{ whiteSpace: "pre-wrap" }}>{preview}</p>
            <a className="btn small" href="/login">
              Start your learning journey
            </a>
          </div>
        </div>
      )}
    </>
  );
}
