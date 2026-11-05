"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, X, Check, Trash2, Upload } from "lucide-react";
import { Button } from "./ui/button";
import VideoUpload from "./video-upload";
type Row = Record<string, any>;
type Props = {
  table: string;
  row: Row;
  tables: Record<string, Row[]>;
  fields: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (value: Row, id?: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  notify: (s: string) => void;
};
const relations: Record<string, string> = {
  course_id: "courses",
  module_id: "modules",
  lesson_id: "lessons",
  user_id: "users",
  batch_id: "batches",
  quiz_id: "quizzes",
  question_id: "questions",
  doubt_id: "doubts",
  session_id: "live_sessions",
};
const booleans = [
  "published",
  "preview",
  "allow_download",
  "approved",
  "attended",
  "blocked",
  "after_previous",
];
const numbers = [
  "price",
  "position",
  "grade",
  "duration_minutes",
  "percent",
  "rating",
];
const structured = [
  "metadata",
  "schedule",
  "content",
  "choices",
  "answer",
  "value",
];
const fieldLabel = (k: string) =>
  (
    ({
      id: "Course address / identifier",
      course_id: "Course",
      module_id: "Module",
      lesson_id: "Lesson",
      user_id: "Learner",
      quiz_id: "Quiz",
      question_id: "Question",
      doubt_id: "Question to reply to",
      session_id: "Live session",
      batch_id: "Batch",
      storage_path: "Uploaded file",
      unlock_at: "Unlock on",
      starts_at: "Start time",
      due_at: "Due date",
      expires_at: "Access ends",
      join_url: "Zoom / Google Meet link",
      recording_id: "Recording video ID (bunny:ID or mux:ID)",
      duration_minutes: "Time limit (minutes)",
      full_name: "Full name",
      allow_download: "Allow downloads",
      preview: "Free preview",
      published: "Publish this course",
      blocked: "Pause this account",
    }) as Record<string, string>
  )[k] || k.replaceAll("_", " ");
function title(r: Row) {
  return r.title || r.full_name || r.name || r.prompt || r.id;
}
export default function RecordEditor({
  table,
  row,
  tables,
  fields,
  busy,
  onClose,
  onSave,
  onDelete,
  notify,
}: Props) {
  const [value, setValue] = useState<Row>({ ...row }),
    [choices, setChoices] = useState<string[]>(row.choices || ["", ""]),
    [answer, setAnswer] = useState<any>(row.answer ?? "0");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    return () => dialog.current?.close();
  }, []);
  const set = (k: string, v: any) => setValue((s) => ({ ...s, [k]: v }));
  const nested = (parent: string, k: string, v: any) =>
    setValue((s) => ({ ...s, [parent]: { ...(s[parent] || {}), [k]: v } }));
  function simple(
    label: string,
    parent: string,
    key: string,
    type = "text",
    options?: string[],
  ) {
    const id = `${parent}-${key}`;
    return (
      <div key={id}>
        <label htmlFor={id}>{label}</label>
        {options ? (
          <select
            id={id}
            value={value[parent]?.[key] ?? options[0]}
            onChange={(e) => nested(parent, key, e.target.value)}
          >
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : type === "textarea" ? (
          <textarea
            id={id}
            rows={4}
            value={value[parent]?.[key] || ""}
            onChange={(e) => nested(parent, key, e.target.value)}
          />
        ) : type === "checkbox" ? (
          <input
            id={id}
            type="checkbox"
            checked={Boolean(value[parent]?.[key])}
            onChange={(e) => nested(parent, key, e.target.checked)}
          />
        ) : (
          <input
            id={id}
            type={type}
            value={value[parent]?.[key] ?? ""}
            onChange={(e) =>
              nested(
                parent,
                key,
                type === "number" ? Number(e.target.value) : e.target.value,
              )
            }
          />
        )}
      </div>
    );
  }
  async function upload(file: File, bucket: string) {
    const prepare = await fetch("/api/files/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: file.name,
        type: file.type,
        size: file.size,
        bucket,
        course_id: value.course_id,
      }),
    });
    const target = await prepare.json();
    if (!prepare.ok) throw Error(target.error);
    const res = await fetch(target.url, {
      method: "PUT",
      headers: { "Content-Type": file.type, "x-upsert": "false" },
      body: file,
    });
    if (!res.ok) throw Error("Upload failed. Please try again.");
    return target;
  }
  return (
    <dialog
      ref={dialog}
      className="record-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="record-dialog-body">
        <button
          className="modal-close"
          aria-label="Close editor"
          onClick={onClose}
        >
          <X />
        </button>
        <p className="eyebrow">YOUR TEACHING WORKSPACE</p>
        <h2>
          {row.id || row.lesson_id || row.question_id ? "Edit" : "Create"}{" "}
          {table.replaceAll("_", " ")}
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const clean: Row = {};
            for (const k of fields) {
              if (k === "id" && row.id) continue;
              if (structured.includes(k))
                clean[k] =
                  k === "choices"
                    ? choices
                    : k === "answer"
                      ? answer
                      : value[k] || {};
              else if (booleans.includes(k)) clean[k] = Boolean(value[k]);
              else if (numbers.includes(k)) clean[k] = Number(value[k] || 0);
              else if (value[k] !== undefined && value[k] !== "")
                clean[k] = value[k];
              else if (row[k] != null) clean[k] = null;
            }
            await onSave(clean, row.id || row.lesson_id || row.question_id);
          }}
        >
          {fields
            .filter((k) => !structured.includes(k) && !(k === "id" && row.id))
            .map((k) => (
              <div key={k}>
                <label htmlFor={`record-${k}`}>
                  {fieldLabel(k)}
                  {k.endsWith("_at") ? " (your local time)" : ""}
                </label>
                {booleans.includes(k) ? (
                  <input
                    id={`record-${k}`}
                    type="checkbox"
                    checked={Boolean(value[k])}
                    onChange={(e) => set(k, e.target.checked)}
                  />
                ) : relations[k] ? (
                  <select
                    id={`record-${k}`}
                    value={value[k] || ""}
                    onChange={(e) => set(k, e.target.value)}
                    required={[
                      "course_id",
                      "user_id",
                      "lesson_id",
                      "quiz_id",
                      "question_id",
                      "doubt_id",
                    ].includes(k)}
                  >
                    <option value="">
                      Choose {fieldLabel(k).toLowerCase()}...
                    </option>
                    {(tables[relations[k]] || [])
                      .filter(
                        (r) =>
                          !value.course_id ||
                          !r.course_id ||
                          r.course_id === value.course_id,
                      )
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {title(r)}
                        </option>
                      ))}
                  </select>
                ) : k === "type" || k === "status" ? (
                  <select
                    id={`record-${k}`}
                    value={
                      value[k] ||
                      (k === "type"
                        ? table === "questions"
                          ? "mcq"
                          : "video"
                        : table === "doubts"
                          ? "open"
                          : "active")
                    }
                    onChange={(e) => set(k, e.target.value)}
                  >
                    {(k === "type"
                      ? table === "questions"
                        ? ["mcq", "multi-select", "fill"]
                        : ["video", "text", "pdf", "quiz", "assignment", "live"]
                      : table === "doubts"
                        ? ["open", "resolved"]
                        : ["active", "paused", "expired"]
                    ).map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : [
                    "description",
                    "instructions",
                    "body",
                    "feedback",
                    "explanation",
                  ].includes(k) ? (
                  <textarea
                    id={`record-${k}`}
                    rows={4}
                    value={value[k] || ""}
                    onChange={(e) => set(k, e.target.value)}
                  />
                ) : (
                  <input
                    id={`record-${k}`}
                    type={
                      k.endsWith("_at")
                        ? "datetime-local"
                        : numbers.includes(k)
                          ? "number"
                          : k.includes("url")
                            ? "url"
                            : "text"
                    }
                    value={
                      k.endsWith("_at") && value[k]
                        ? new Date(
                            new Date(value[k]).getTime() -
                              new Date(value[k]).getTimezoneOffset() * 60000,
                          )
                            .toISOString()
                            .slice(0, 16)
                        : (value[k] ?? "")
                    }
                    onChange={(e) =>
                      set(
                        k,
                        k.endsWith("_at") && e.target.value
                          ? new Date(e.target.value).toISOString()
                          : e.target.value,
                      )
                    }
                    min={numbers.includes(k) ? 0 : undefined}
                    step={numbers.includes(k) ? "any" : undefined}
                    required={["title", "id", "prompt"].includes(k)}
                  />
                )}
              </div>
            ))}
          {fields.includes("metadata") && (
            <fieldset>
              <legend>Course details & pricing</legend>
              {simple("Short description", "metadata", "subtitle")}
              {simple("Level", "metadata", "level", "text", [
                "Beginner",
                "Intermediate",
                "Advanced",
              ])}
              {simple("Format", "metadata", "mode", "text", [
                "Recorded",
                "Live",
                "Live + recorded",
              ])}
              {simple("Category", "metadata", "category")}
              {simple("Language", "metadata", "language")}
              {simple("Duration", "metadata", "duration")}
              {simple("Original price", "metadata", "oldPrice", "number")}
              {simple(
                "International price (USD)",
                "metadata",
                "internationalPrice",
                "number",
              )}
              {simple("Payment plan", "metadata", "pricing", "text", [
                "one-time",
                "subscription",
                "installments",
              ])}
              {simple(
                "Number of monthly instalments",
                "metadata",
                "installment_count",
                "number",
              )}
              {simple("Subscription period", "metadata", "interval", "text", [
                "month",
                "year",
              ])}
              <label>Include these courses in a bundle</label>
              {(tables.courses || [])
                .filter((c) => c.id !== row.id)
                .map((c) => (
                  <label className="checkbox" key={c.id}>
                    <input
                      type="checkbox"
                      checked={(value.metadata?.bundle_courses || []).includes(
                        c.id,
                      )}
                      onChange={(e) =>
                        nested(
                          "metadata",
                          "bundle_courses",
                          e.target.checked
                            ? [...(value.metadata?.bundle_courses || []), c.id]
                            : (value.metadata?.bundle_courses || []).filter(
                                (id: string) => id !== c.id,
                              ),
                        )
                      }
                    />
                    {c.title}
                  </label>
                ))}
            </fieldset>
          )}
          {fields.includes("content") && (
            <fieldset>
              <legend>Lesson content</legend>
              {simple("Lesson notes", "content", "text", "textarea")}
              {simple("Bunny video ID", "content", "bunny_video_id")}
              {simple("Mux playback ID", "content", "mux_playback_id")}
              <VideoUpload
                lessonId={value.lesson_id}
                onReady={(v) =>
                  setValue((s) => ({
                    ...s,
                    content: { ...(s.content || {}), ...v },
                  }))
                }
                notify={notify}
              />
              <label>Chapters</label>
              {(value.content?.chapters || []).map((c: Row, i: number) => (
                <div className="chapter-editor" key={i}>
                  <input
                    aria-label={`Chapter ${i + 1} title`}
                    placeholder="Chapter title"
                    value={c.title}
                    onChange={(e) =>
                      nested(
                        "content",
                        "chapters",
                        value.content.chapters.map((x: Row, j: number) =>
                          j === i ? { ...x, title: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <input
                    type="number"
                    min="0"
                    aria-label={`Chapter ${i + 1} seconds`}
                    value={c.seconds}
                    onChange={(e) =>
                      nested(
                        "content",
                        "chapters",
                        value.content.chapters.map((x: Row, j: number) =>
                          j === i
                            ? { ...x, seconds: Number(e.target.value) }
                            : x,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label="Remove chapter"
                    onClick={() =>
                      nested(
                        "content",
                        "chapters",
                        value.content.chapters.filter(
                          (_: Row, j: number) => i !== j,
                        ),
                      )
                    }
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
              <button
                className="text-link"
                type="button"
                onClick={() =>
                  nested("content", "chapters", [
                    ...(value.content?.chapters || []),
                    { title: "", seconds: 0 },
                  ])
                }
              >
                <Plus size={15} />
                Add chapter
              </button>
            </fieldset>
          )}
          {fields.includes("schedule") && (
            <fieldset>
              <legend>Batch schedule</legend>
              {simple("Time zone", "schedule", "timezone")}
              {simple("Class time", "schedule", "time", "time")}
              <label>Class days</label>
              {[
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday",
              ].map((day) => (
                <label key={day} className="checkbox">
                  <input
                    type="checkbox"
                    checked={(value.schedule?.days || []).includes(day)}
                    onChange={(e) =>
                      nested(
                        "schedule",
                        "days",
                        e.target.checked
                          ? [...(value.schedule?.days || []), day]
                          : (value.schedule?.days || []).filter(
                              (x: string) => x !== day,
                            ),
                      )
                    }
                  />
                  {day}
                </label>
              ))}
            </fieldset>
          )}
          {fields.includes("choices") && (
            <fieldset>
              <legend>Answer choices</legend>
              {choices.map((c, i) => (
                <div key={i} className="chapter-editor">
                  <input
                    aria-label={`Choice ${i + 1}`}
                    required
                    value={c}
                    onChange={(e) =>
                      setChoices(
                        choices.map((v, j) => (i === j ? e.target.value : v)),
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Remove choice ${i + 1}`}
                    onClick={() =>
                      setChoices(choices.filter((_, j) => j !== i))
                    }
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="text-link"
                onClick={() => setChoices([...choices, ""])}
              >
                <Plus size={15} />
                Add choice
              </button>
            </fieldset>
          )}
          {fields.includes("answer") && (
            <fieldset>
              <legend>Correct answer</legend>
              <p className="fineprint">
                Choose the question above first. Answers are only visible to the
                teacher.
              </p>
              {(() => {
                const q = tables.questions?.find(
                  (q) => q.id === value.question_id,
                );
                return q?.type === "fill" ? (
                  <input
                    aria-label="Correct text answer"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                ) : q?.type === "multi-select" ? (
                  (q.choices || []).map((c: string, i: number) => (
                    <label className="checkbox" key={i}>
                      <input
                        type="checkbox"
                        checked={
                          Array.isArray(answer) && answer.includes(String(i))
                        }
                        onChange={(e) =>
                          setAnswer(
                            e.target.checked
                              ? [
                                  ...(Array.isArray(answer) ? answer : []),
                                  String(i),
                                ]
                              : (Array.isArray(answer) ? answer : []).filter(
                                  (a: string) => a !== String(i),
                                ),
                          )
                        }
                      />
                      {c}
                    </label>
                  ))
                ) : (
                  <select
                    aria-label="Correct answer"
                    value={String(answer)}
                    onChange={(e) => setAnswer(e.target.value)}
                  >
                    {(q?.choices || []).map((c: string, i: number) => (
                      <option value={i} key={i}>
                        {c}
                      </option>
                    ))}
                  </select>
                );
              })()}
            </fieldset>
          )}
          {fields.includes("value") && (
            <fieldset>
              <legend>Your website</legend>
              {simple(
                "Enable notes-based AI helper",
                "value",
                "ai",
                "checkbox",
              )}
              {simple("Academy name", "value", "brand")}
              {simple("Teacher name", "value", "teacher")}
              {simple("Hero headline", "value", "headline")}
              {simple("Hero description", "value", "subheadline", "textarea")}
              {simple("About your teaching", "value", "about", "textarea")}
              {simple(
                "Qualifications (one per line)",
                "value",
                "qualifications",
                "textarea",
              )}
              {simple("Teacher photo URL", "value", "teacherPhoto", "url")}
              {simple("Logo URL", "value", "logo", "url")}
              {simple("Brand colour", "value", "color", "color")}
              {simple("Accent colour", "value", "accent", "color")}
              {simple("WhatsApp number", "value", "whatsapp", "tel")}
              {simple("Contact email", "value", "contactEmail", "email")}
              {simple("Payment provider", "value", "paymentProvider", "text", [
                "razorpay",
                "stripe",
              ])}
              {simple(
                "Maximum active devices",
                "value",
                "maxDevices",
                "number",
              )}
              {simple(
                "Pause access on overdue fees",
                "value",
                "pauseOnNonpayment",
                "checkbox",
              )}
              {simple("Students taught", "value", "studentsTaught", "number")}
              {simple(
                "Target score success rate (%)",
                "value",
                "successRate",
                "number",
              )}
              {simple("Years teaching", "value", "yearsTeaching", "number")}
              {simple("Hero introduction label", "value", "heroEyebrow")}
              {simple("SEO title", "value", "seoTitle")}
              {simple("SEO description", "value", "seoDescription", "textarea")}
              {simple("Instagram URL", "value", "instagram", "url")}
              {simple("YouTube URL", "value", "youtube", "url")}
              <label className="upload-label">
                Upload teacher photo / logo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const target = await upload(f, "public-assets");
                      nested("value", "teacherPhoto", target.publicUrl);
                      notify(
                        "Photo uploaded. Save your settings to publish it.",
                      );
                    } catch (e) {
                      notify(e instanceof Error ? e.message : "Upload failed.");
                    }
                  }}
                />
              </label>
            </fieldset>
          )}
          {table === "materials" && (
            <label className="upload-label">
              Upload study material
              <input
                type="file"
                accept=".pdf,.txt,.jpg,.png,.docx,.pptx"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const target = await upload(f, "course-materials");
                    set("storage_path", target.path);
                    notify("File uploaded. Save the material to share it.");
                  } catch (e) {
                    notify(e instanceof Error ? e.message : "Upload failed.");
                  }
                }}
              />
            </label>
          )}
          <Button disabled={busy}>
            Save changes <Check size={16} />
          </Button>
        </form>
        {row.id && !["users", "settings"].includes(table) && (
          <button
            className="text-link danger"
            style={{ marginTop: 24 }}
            onClick={async () => {
              if (
                confirm(
                  "Delete this record? Linked records may also be removed.",
                )
              )
                await onDelete(row.id);
            }}
          >
            <Trash2 size={15} />
            Delete record
          </button>
        )}
      </div>
    </dialog>
  );
}
