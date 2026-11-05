"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Plus,
  RefreshCw,
  BookOpen,
  Check,
  Play,
  Download,
  Send,
  FileText,
  Lock,
  Award,
  Trash2,
  X,
  LogOut,
} from "lucide-react";
import { Button } from "./ui/button";
import { uploadFile } from "@/lib/upload-client";
import { toCsv } from "@/lib/csv";
import RecordEditor from "./record-editor";
import ProtectedPlayer from "./protected-player";
import MaterialsViewer from "./materials-viewer";
import StudentImport from "./student-import";
import BillingPanel from "./billing-panel";
import ProfileSettings from "./profile-settings";
import ClassScheduler from "./class-scheduler";
import StaffAccess from "./staff-access";
import StudyAssistant from "./study-assistant";
import ReviewForm from "./review-form";
import CourseOrder from "./course-order";
// Database rows are intentionally dynamic here: the admin editor is driven by a
// finite server-side entity/column allowlist, never by arbitrary table names.
type Row = Record<string, any>;
type Tables = Record<string, Row[]>;
const names: Record<string, string> = {
  courses: "Courses",
  modules: "Modules",
  lessons: "Lessons",
  lesson_content: "Lesson content",
  enrollments: "Enrolments",
  batches: "Batches",
  live_sessions: "Live sessions",
  materials: "Study materials",
  assignments: "Assignments",
  submissions: "Submissions",
  quizzes: "Quizzes",
  questions: "Questions",
  answer_keys: "Answer keys",
  quiz_attempts: "Quiz attempts",
  doubts: "Doubts",
  doubt_replies: "Replies",
  announcements: "Announcements",
  payments: "Transactions",
  coupons: "Coupons",
  demo_slots: "Demo availability",
  demo_bookings: "Demo requests",
  reviews: "Testimonials",
  certificates: "Certificates",
  settings: "Site settings",
  notification_jobs: "Notification delivery",
  users: "Students",
  lesson_progress: "Lesson progress",
  attendance: "Attendance",
};
const editors: Record<string, string[]> = {
  courses: ["id", "title", "description", "price", "published", "metadata"],
  modules: ["course_id", "title", "position"],
  lessons: [
    "course_id",
    "module_id",
    "title",
    "type",
    "preview",
    "position",
    "unlock_at",
    "after_previous",
  ],
  lesson_content: ["lesson_id", "course_id", "content"],
  enrollments: ["user_id", "course_id", "status", "expires_at"],
  batches: ["course_id", "title", "schedule"],
  live_sessions: [
    "course_id",
    "batch_id",
    "title",
    "starts_at",
    "join_url",
    "recording_id",
    "external_meeting_id",
  ],
  materials: ["course_id", "title", "storage_path", "allow_download"],
  assignments: ["course_id", "title", "instructions", "due_at"],
  submissions: ["grade", "feedback"],
  quizzes: ["course_id", "title", "duration_minutes"],
  questions: ["quiz_id", "course_id", "prompt", "type", "choices"],
  answer_keys: ["question_id", "answer", "explanation"],
  doubts: ["status"],
  doubt_replies: ["doubt_id", "body"],
  announcements: ["course_id", "title", "body"],
  coupons: ["code", "percent", "expires_at"],
  demo_slots: ["starts_at"],
  reviews: ["course_id", "name", "body", "rating", "approved"],
  settings: ["id", "value"],
  users: ["full_name", "phone", "blocked"],
  attendance: ["user_id", "session_id", "course_id", "attended"],
};
const relation: Record<string, string> = {
  course_id: "courses",
  module_id: "modules",
  lesson_id: "lessons",
  user_id: "users",
  batch_id: "batches",
  quiz_id: "quizzes",
  question_id: "questions",
  assignment_id: "assignments",
  doubt_id: "doubts",
  session_id: "live_sessions",
};
const booleans = [
  "published",
  "preview",
  "allow_download",
  "approved",
  "attended",
];
const numbers = [
  "price",
  "position",
  "grade",
  "duration_minutes",
  "percent",
  "rating",
];
const json = ["metadata", "schedule", "content", "choices", "answer", "value"];
const titles: Record<string, string> = {
  overview: "Your next chapter, in progress.",
  learn: "Your classroom, your pace.",
  classes: "Make time for real connection.",
  materials: "Your learning library.",
  assignments: "Put your learning into practice.",
  quiz: "Practice with purpose.",
  doubts: "Every question deserves an answer.",
  certificates: "Milestones worth celebrating.",
  payments: "A clear view of your investment.",
  profile: "Make yourself at home.",
  courses: "Build the next lightbulb moment.",
  students: "Your learning community.",
  bookings: "Every conversation is a beginning.",
  announcements: "A thoughtful update goes a long way.",
  settings: "Make this academy yours.",
  reviews: "Let your learners tell the story.",
};
function label(row: Row) {
  return String(
    row.title ||
      row.full_name ||
      row.name ||
      row.code ||
      row.prompt ||
      row.kind ||
      row.id ||
      row.lesson_id ||
      row.question_id ||
      "Record",
  );
}
async function request(
  action: string,
  data: Row = {},
  entity?: string,
  id?: string,
) {
  const res = await fetch("/api/learning", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, data, entity, id }),
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "The request could not be completed.");
  return body;
}
export default function LiveWorkspace({
  admin,
  tab,
  notify,
}: {
  admin: boolean;
  tab: string;
  notify: (s: string) => void;
}) {
  const [data, setData] = useState<Tables>({}),
    [features, setFeatures] = useState<{ study?: boolean }>({}),
    [user, setUser] = useState<Row>({}),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [entity, setEntity] = useState(""),
    [editing, setEditing] = useState<Row | null>(null),
    [search, setSearch] = useState(""),
    [selectedLesson, setSelectedLesson] = useState<Row | null>(null),
    [video, setVideo] = useState(""),
    [lessonText, setLessonText] = useState(""),
    [course, setCourse] = useState(""),
    [quiz, setQuiz] = useState<Row | null>(null),
    [answers, setAnswers] = useState<Row>({}),
    [result, setResult] = useState<Row | null>(null),
    [busy, setBusy] = useState(false),
    [seconds, setSeconds] = useState(0),
    [material, setMaterial] = useState<string | null>(null),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (tab !== "classes") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [tab]);
  useEffect(() => {
    if (!quiz?.expires_at) return;
    const tick = () =>
      setSeconds(
        Math.max(
          0,
          Math.ceil((new Date(quiz.expires_at).getTime() - Date.now()) / 1000),
        ),
      );
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [quiz]);
  async function load() {
    setError("");
    try {
      const r = await fetch("/api/learning", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setData(d.data);
      setFeatures(d.features || {});
      setUser(d.user);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not load your workspace.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    setEntity("");
    setSearch("");
    setEditing(null);
    setSelectedLesson(null);
    setVideo("");
    setQuiz(null);
    setResult(null);
  }, [tab]);
  async function run(
    action: string,
    values: Row = {},
    table?: string,
    id?: string,
  ) {
    setBusy(true);
    try {
      const r = await request(action, values, table, id);
      notify("Saved successfully.");
      await load();
      return r;
    } catch (e) {
      notify(e instanceof Error ? e.message : "Please try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function lessonOpen(l: Row) {
    setSelectedLesson(l);
    setLessonText("");
    setVideo("");
    const r = await fetch(`/api/lesson?id=${encodeURIComponent(l.id)}`);
    const d = await r.json();
    if (!r.ok) return notify(d.error);
    setLessonText(
      d.content?.text || "Use the lesson notes and practice activities below.",
    );
    if (false && d.content?.bunny_video_id) {
      const v = await fetch(`/api/video?lesson=${l.id}`);
      const vd = await v.json();
      if (v.ok) setVideo(vd.url);
      else notify(vd.error);
    }
  }
  async function openFile(id: string) {
    const r = await fetch(`/api/files?material=${id}`);
    const d = await r.json();
    if (r.ok) window.open(d.url, "_blank", "noopener,noreferrer");
    else notify(d.error);
  }
  const mine = (data.courses || []).filter((c) =>
    (data.enrollments || []).some(
      (e) =>
        e.course_id === c.id && e.user_id === user.id && e.status === "active",
    ),
  );
  const title = (id: string) =>
    data.courses?.find((c) => c.id === id)?.title || id;
  if (loading)
    return (
      <div aria-busy="true">
        <h1>Opening your workspace…</h1>
        <div className="skeleton" style={{ height: 240, marginTop: 25 }} />
      </div>
    );
  if (error)
    return (
      <div className="panel empty">
        <h1>Let’s reconnect.</h1>
        <p>{error}</p>
        <Button onClick={load}>
          <RefreshCw size={16} />
          Try again
        </Button>
      </div>
    );
  const heading = (
    <div className="portal-title">
      <div>
        <p className="eyebrow">
          {admin
            ? "YOUR TEACHING WORKSPACE"
            : `WELCOME, ${user.full_name || "LEARNER"}`}
        </p>
        <h1>{titles[tab] || "Your workspace"}</h1>
        <p className="muted">
          {admin
            ? "Live records from your academy."
            : "Your learning, connected and up to date."}
        </p>
      </div>
      <button className="btn secondary small" onClick={load}>
        <RefreshCw size={14} />
        Refresh
      </button>
    </div>
  );
  if (admin) {
    const groups: Record<string, string[]> = {
      overview: ["courses", "enrollments", "payments", "lesson_progress"],
      courses: [
        "courses",
        "modules",
        "lessons",
        "lesson_content",
        "materials",
        "quizzes",
        "questions",
        "answer_keys",
        "coupons",
      ],
      classes: ["batches", "live_sessions", "attendance"],
      students: ["users", "enrollments", "lesson_progress", "attendance"],
      assignments: [
        "assignments",
        "submissions",
        "quizzes",
        "questions",
        "answer_keys",
        "quiz_attempts",
      ],
      doubts: ["doubts", "doubt_replies"],
      announcements: ["announcements", "notification_jobs"],
      bookings: ["demo_bookings", "demo_slots"],
      payments: ["payments", "coupons"],
      reviews: ["reviews"],
      settings: ["settings"],
    };
    const available = (groups[tab] || ["courses"]).filter(
      (t) =>
        user.role !== "assistant" ||
        ![
          "payments",
          "coupons",
          "settings",
          "users",
          "demo_bookings",
          "demo_slots",
        ].includes(t),
    );
    if (!available.length)
      return (
        <>
          {heading}
          <div className="panel">
            <p>This area is managed by the academy owner.</p>
          </div>
        </>
      );
    const table = available.includes(entity) ? entity : available[0];
    const rows = (data[table] || []).filter((r) =>
      JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
    );
    return (
      <>
        {heading}
        {tab === "settings" && user.role === "admin" && (
          <StaffAccess
            users={data.users || []}
            courses={data.courses || []}
            notify={notify}
            reload={load}
          />
        )}
        {tab === "classes" && (
          <ClassScheduler
            courses={data.courses || []}
            batches={data.batches || []}
            notify={notify}
            reload={load}
          />
        )}{" "}
        {tab === "students" && <StudentImport notify={notify} onDone={load} />}{" "}
        {tab === "payments" && (
          <BillingPanel admin data={data} notify={notify} reload={load} />
        )}{" "}
        {tab === "overview" && (
          <div className="admin-stat-grid">
            {[
              [
                "Active students",
                String(
                  new Set(
                    (data.enrollments || [])
                      .filter((r) => r.status === "active")
                      .map((r) => r.user_id),
                  ).size,
                ),
              ],
              [
                "Paid revenue (INR)",
                `₹${(data.payments || [])
                  .filter(
                    (p) =>
                      p.status === "paid" &&
                      String(p.currency).toLowerCase() === "inr",
                  )
                  .reduce((a, p) => a + Number(p.amount), 0)
                  .toLocaleString("en-IN")}`,
              ],
              ["Demo requests", String(data.demo_bookings?.length || 0)],
              [
                "Open doubts",
                String(
                  (data.doubts || []).filter((d) => d.status === "open").length,
                ),
              ],
            ].map(([n, v]) => (
              <div className="metric" key={n}>
                <small>{n}</small>
                <strong>{v}</strong>
                <p>Live academy data</p>
              </div>
            ))}
          </div>
        )}
        <div className="filter-bar">
          <select
            aria-label="Record type"
            value={table}
            onChange={(e) => setEntity(e.target.value)}
          >
            {available.map((t) => (
              <option value={t} key={t}>
                {names[t]}
              </option>
            ))}
          </select>
          <input
            aria-label="Search records"
            placeholder="Search these records…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {editors[table] &&
            !["users", "submissions", "doubts"].includes(table) && (
              <Button className="small" onClick={() => setEditing({})}>
                <Plus size={16} />
                Create
              </Button>
            )}
          <button
            className="btn secondary small"
            onClick={() => {
              const blob = new Blob([toCsv(rows)], {
                type: "application/json",
              });
              const u = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = u;
              a.download = `${table}.csv`;
              a.click();
              URL.revokeObjectURL(u);
            }}
          >
            <Download size={14} />
            Export
          </button>
        </div>
        <p className="fineprint">
          {tab === "courses"
            ? "Create a course, then modules, lessons, and protected lesson content. Link records using the labelled dropdowns."
            : tab === "bookings"
              ? "Create future availability first. Confirmed demo bookings are reserved atomically."
              : tab === "doubts"
                ? "Add a reply linked to the question, then edit its status to resolved."
                : ""}
        </p>
        {rows.length ? (
          rows.map((row) => (
            <article
              className="panel"
              key={String(row.id || row.lesson_id || row.question_id)}
            >
              <div className="panel-title">
                <h3>{label(row)}</h3>
                {editors[table] && (
                  <button className="text-link" onClick={() => setEditing(row)}>
                    Edit <ArrowRight size={14} />
                  </button>
                )}
              </div>
              <dl className="record-details">
                {Object.entries(row)
                  .filter(
                    ([k]) => !["id", "lesson_id", "question_id"].includes(k),
                  )
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k.replaceAll("_", " ")}</dt>
                      <dd>
                        {relation[k]
                          ? label(
                              (data[relation[k]] || []).find(
                                (r) => r.id === v,
                              ) || { id: v },
                            )
                          : typeof v === "object"
                            ? JSON.stringify(v)
                            : String(v ?? "—")}
                      </dd>
                    </div>
                  ))}
              </dl>
              {table === "notification_jobs" &&
                !row.sent_at &&
                user.role === "admin" && (
                  <button
                    className="text-link"
                    onClick={async () => {
                      if (
                        confirm(
                          "Retry this reminder? It may be resent if a previous delivery receipt was lost.",
                        )
                      )
                        await run("retry-notification", { id: row.id });
                    }}
                  >
                    Retry reminder
                  </button>
                )}
              {table === "materials" && user.role === "admin" && (
                <div className="lesson-actions">
                  <button
                    className="text-link"
                    onClick={async () => {
                      if (
                        !confirm(
                          "Send these course notes to the configured AI provider for indexing?",
                        )
                      )
                        return;
                      const r = await fetch("/api/study/index", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ materialId: row.id }),
                      });
                      const d = await r.json();
                      notify(d.message || d.error);
                      void load();
                    }}
                  >
                    Add to AI study notes
                  </button>
                  {(data.material_knowledge || []).some(
                    (m) => m.material_id === row.id,
                  ) && (
                    <button
                      className="text-link danger"
                      onClick={async () => {
                        const r = await fetch("/api/study/index", {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ materialId: row.id }),
                        });
                        const d = await r.json();
                        notify(d.message || d.error);
                        void load();
                      }}
                    >
                      Remove from AI notes
                    </button>
                  )}
                </div>
              )}
              {table === "submissions" && row.storage_path && (
                <button
                  className="text-link"
                  style={{ marginTop: 18 }}
                  onClick={async () => {
                    const r = await fetch(`/api/submission-file?id=${row.id}`);
                    const d = await r.json();
                    if (r.ok)
                      window.open(d.url, "_blank", "noopener,noreferrer");
                    else notify(d.error);
                  }}
                >
                  <Download size={15} />
                  Open submitted file
                </button>
              )}
            </article>
          ))
        ) : (
          <div className="panel empty">
            <BookOpen size={35} />
            <h3>A fresh page, ready for you.</h3>
            <p>No {names[table]?.toLowerCase()} yet.</p>
          </div>
        )}
        {editing && (
          <RecordEditor
            table={table}
            row={editing}
            tables={data}
            fields={editors[table]}
            busy={busy}
            notify={notify}
            onClose={() => setEditing(null)}
            onSave={async (values, id) => {
              const r = await run("admin-save", values, table, id);
              if (r) setEditing(null);
              return r;
            }}
            onDelete={async (id) => {
              const r = await run("admin-delete", {}, table, id);
              if (r) setEditing(null);
              return r;
            }}
          />
        )}
      </>
    );
  }

  if (tab === "overview")
    return (
      <>
        {heading}
        {features.study && <StudyAssistant courses={mine} />}
        {mine.length > 0 && <ReviewForm courses={mine} notify={notify} />}
        <div className="portal-stat-grid">
          {[
            ["Your courses", mine.length],
            [
              "Completed lessons",
              (data.lesson_progress || []).filter((p) => p.completed).length,
            ],
            ["Quiz attempts", data.quiz_attempts?.length || 0],
          ].map(([l, v]) => (
            <div className="metric" key={l}>
              <small>{l}</small>
              <strong>{v}</strong>
              <p>A little progress, every day.</p>
            </div>
          ))}
        </div>
        <section className="panel">
          <h2>Your learning journey</h2>
          {mine.length ? (
            mine.map((c) => (
              <a className="learning-row" key={c.id} href="/student/learn">
                <span className="mini-course blue">
                  <BookOpen size={22} />
                </span>
                <div>
                  <strong>{c.title}</strong>
                  <small>
                    {
                      (data.lesson_progress || []).filter(
                        (p) => p.course_id === c.id && p.completed,
                      ).length
                    }{" "}
                    lessons complete
                  </small>
                </div>
                <ArrowRight size={16} />
              </a>
            ))
          ) : (
            <div className="empty">
              <h3>Your next chapter is waiting.</h3>
              <p>Choose a course to begin.</p>
              <a href="/courses" className="btn small">
                Explore courses
              </a>
            </div>
          )}
        </section>
        <section id="announcements" className="panel">
          <h3>A note from your coach</h3>
          {data.announcements?.length ? (
            data.announcements.map((a) => (
              <article className="managed-item" key={a.id}>
                <div>
                  <h3>{a.title}</h3>
                  <p>{a.body}</p>
                  <small>
                    {a.course_id ? title(a.course_id) : "All learners"}
                  </small>
                </div>
              </article>
            ))
          ) : (
            <p className="muted">
              New updates from your teacher will appear here.
            </p>
          )}
        </section>
      </>
    );
  if (tab === "learn") {
    const visibleLessons = (data.lessons || [])
      .filter((l) => mine.some((c) => c.id === l.course_id))
      .filter((l) => !course || l.course_id === course)
      .sort((a, b) => a.position - b.position);
    return (
      <>
        {heading}
        <select
          aria-label="Choose your course"
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            setSelectedLesson(null);
          }}
        >
          <option value="">All my courses</option>
          {mine.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <div className="player-grid" style={{ marginTop: 22 }}>
          <section className="panel">
            {selectedLesson && selectedLesson.type === "video" ? (
              <ProtectedPlayer
                key={selectedLesson.id}
                lessonId={selectedLesson.id}
                courseId={selectedLesson.course_id}
                completed={(data.lesson_progress || []).some(
                  (p) => p.lesson_id === selectedLesson.id && p.completed,
                )}
                notify={notify}
                onComplete={() => {
                  void load();
                  const next =
                    visibleLessons[
                      visibleLessons.findIndex(
                        (l) => l.id === selectedLesson.id,
                      ) + 1
                    ];
                  if (next) void lessonOpen(next);
                }}
              />
            ) : (
              <div className="video-demo">
                <BookOpen size={40} />
                <h2>{selectedLesson?.title || "Choose your next lesson."}</h2>
              </div>
            )}
            {selectedLesson && (
              <>
                <h2 style={{ marginTop: 25 }}>{selectedLesson.title}</h2>
                <p style={{ whiteSpace: "pre-wrap" }}>{lessonText}</p>
                <Button
                  className="small"
                  disabled={busy}
                  onClick={async () => {
                    const r = await run("progress", {
                      lesson_id: selectedLesson.id,
                      course_id: selectedLesson.course_id,
                      completed: true,
                      position_seconds: 0,
                    });
                    if (r) {
                      const next =
                        visibleLessons[
                          visibleLessons.findIndex(
                            (l) => l.id === selectedLesson.id,
                          ) + 1
                        ];
                      if (next) await lessonOpen(next);
                    }
                  }}
                >
                  <Check size={15} />
                  Mark complete & continue
                </Button>
                <a
                  className="text-link"
                  style={{ marginLeft: 20 }}
                  href="/student/doubts"
                >
                  Ask about this lesson <ArrowRight size={14} />
                </a>
              </>
            )}
          </section>
          <aside className="panel lesson-sidebar">
            <h3>Your course roadmap</h3>
            {visibleLessons.map((l) => (
              <button
                className={selectedLesson?.id === l.id ? "selected" : ""}
                key={l.id}
                onClick={() => lessonOpen(l)}
              >
                {(data.lesson_progress || []).some(
                  (p) => p.lesson_id === l.id && p.completed,
                ) ? (
                  <Check size={17} />
                ) : l.unlock_at && new Date(l.unlock_at) > new Date() ? (
                  <Lock size={16} />
                ) : (
                  <Play size={16} />
                )}
                <div>
                  <small>{title(l.course_id)}</small>
                  {l.title}
                </div>
              </button>
            ))}
            {!visibleLessons.length && (
              <p className="muted">Enrol in a course to unlock your lessons.</p>
            )}
          </aside>
        </div>
      </>
    );
  }
  if (tab === "classes")
    return (
      <>
        {heading}
        {(data.live_sessions || []).length ? (
          data.live_sessions.map((s) => (
            <section className="panel" key={s.id}>
              <span className="pill">{title(s.course_id)}</span>
              <h2>{s.title}</h2>
              <p>
                {new Date(s.starts_at).toLocaleString("en-US", {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "full",
                  timeStyle: "short",
                })}{" "}
                IST
              </p>
              <Button
                className="small"
                disabled={
                  !s.join_url ||
                  new Date(s.starts_at).getTime() - Date.now() > 600000 ||
                  new Date(s.starts_at).getTime() < Date.now() - 10800000
                }
                onClick={async () => {
                  const r = await run("join", { session_id: s.id });
                  if (r?.url) location.href = r.url;
                }}
              >
                {!s.join_url
                  ? "Meeting link coming soon"
                  : new Date(s.starts_at).getTime() - Date.now() > 600000
                    ? "Join opens 10 minutes before class"
                    : "Join class"}
                <ArrowRight size={15} />
              </Button>
              {s.recording_id && (
                <p className="fineprint">
                  Recording available. Ask your teacher which lesson contains
                  the replay.
                </p>
              )}
            </section>
          ))
        ) : (
          <Empty text="Your teacher will share upcoming classes here." />
        )}
      </>
    );
  if (tab === "materials")
    return (
      <>
        {heading}
        {material && (
          <MaterialsViewer
            id={material}
            onClose={() => setMaterial(null)}
            notify={notify}
          />
        )}
        <input
          placeholder="Search materials…"
          aria-label="Search materials"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="resource-grid">
          {(data.materials || [])
            .filter((m) => m.title.toLowerCase().includes(search.toLowerCase()))
            .map((m) => (
              <article className="panel" key={m.id}>
                <FileText size={32} className="blue-text" />
                <h3 style={{ marginTop: 20 }}>{m.title}</h3>
                <p className="muted">{title(m.course_id)}</p>
                <Button
                  className="small secondary"
                  onClick={() => setMaterial(m.id)}
                >
                  <FileText size={15} />
                  Open protected file
                </Button>
              </article>
            ))}
        </div>
        {!data.materials?.length && (
          <Empty text="Your study notes and practice sheets will appear here." />
        )}
      </>
    );
  if (tab === "assignments")
    return (
      <>
        {heading}
        {(data.assignments || []).map((a) => (
          <article className="panel narrow-panel" key={a.id}>
            <span className="pill">{title(a.course_id)}</span>
            <h2>{a.title}</h2>
            <p>{a.instructions}</p>
            {a.due_at && (
              <p className="muted">Due {new Date(a.due_at).toLocaleString()}</p>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const file = f.get("file");
                let storage_path;
                if (file instanceof File && file.size) {
                  try {
                    storage_path = await uploadFile(file);
                  } catch (e) {
                    notify(e instanceof Error ? e.message : "Upload failed.");
                    return;
                  }
                }
                await run("submit", {
                  assignment_id: a.id,
                  answer: String(f.get("answer")),
                  storage_path,
                });
              }}
            >
              <label htmlFor={`answer-${a.id}`}>Your response</label>
              <textarea id={`answer-${a.id}`} name="answer" rows={7} required />
              <label htmlFor={`file-${a.id}`}>
                Optional file attachment · Up to 25 MB
              </label>
              <input
                id={`file-${a.id}`}
                type="file"
                name="file"
                accept=".pdf,.txt,.jpg,.png,.docx,.pptx"
              />
              <Button className="small" disabled={busy}>
                Submit assignment <Send size={15} />
              </Button>
            </form>
            {(data.submissions || [])
              .filter((s) => s.assignment_id === a.id)
              .map((s) => (
                <div className="lesson-note" key={s.id}>
                  <strong>
                    {s.grade != null
                      ? `Grade: ${s.grade}/100`
                      : "Submitted · Awaiting feedback"}
                  </strong>
                  <p>
                    {s.feedback || "Your teacher will review your work here."}
                  </p>
                </div>
              ))}
          </article>
        ))}
        {!data.assignments?.length && (
          <Empty text="Your next practice assignment will appear here." />
        )}
      </>
    );
  if (tab === "quiz")
    return (
      <>
        {heading}
        {!quiz ? (
          <>
            <div className="resource-grid">
              {(data.quizzes || []).map((q) => (
                <article className="panel" key={q.id}>
                  <span className="pill">{title(q.course_id)}</span>
                  <h3>{q.title}</h3>
                  <p className="muted">{q.duration_minutes} minute practice</p>
                  <Button
                    className="small"
                    onClick={async () => {
                      const r = await run("quiz-start", { quiz_id: q.id });
                      if (r) {
                        setQuiz({
                          ...q,
                          attempt_id: r.attempt_id,
                          expires_at: r.expires_at,
                        });
                        setAnswers({});
                        setResult(null);
                      }
                    }}
                  >
                    Start practice <ArrowRight size={15} />
                  </Button>
                </article>
              ))}
            </div>
            {data.quiz_attempts?.map((a) => (
              <div className="learning-row" key={a.id}>
                <strong>
                  {data.quizzes?.find((q) => q.id === a.quiz_id)?.title}
                </strong>
                <span>
                  {a.score}% · {new Date(a.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </>
        ) : (
          <div className="panel narrow-panel">
            <h2>{quiz.title}</h2>
            <p className="pill" role="timer">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}{" "}
              remaining
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await run("quiz", {
                  quiz_id: quiz.id,
                  attempt_id: quiz.attempt_id,
                  answers,
                });
                if (r) setResult(r);
              }}
            >
              {(data.questions || [])
                .filter((q) => q.quiz_id === quiz.id)
                .map((q, i) => (
                  <fieldset className="question-fieldset" key={q.id}>
                    <legend>
                      {i + 1}. {q.prompt}
                    </legend>
                    {q.type === "fill" ? (
                      <input
                        required
                        aria-label={q.prompt}
                        value={answers[q.id] || ""}
                        onChange={(e) =>
                          setAnswers({ ...answers, [q.id]: e.target.value })
                        }
                      />
                    ) : (
                      ((q.choices || []) as string[]).map((c, j) => (
                        <label className="quiz-option" key={j}>
                          <input
                            type={
                              q.type === "multi-select" ? "checkbox" : "radio"
                            }
                            name={q.id}
                            checked={
                              q.type === "multi-select"
                                ? (answers[q.id] || []).includes(String(j))
                                : answers[q.id] === String(j)
                            }
                            onChange={(e) =>
                              setAnswers({
                                ...answers,
                                [q.id]:
                                  q.type === "multi-select"
                                    ? e.target.checked
                                      ? [...(answers[q.id] || []), String(j)]
                                      : (answers[q.id] || []).filter(
                                          (v: string) => v !== String(j),
                                        )
                                    : String(j),
                              })
                            }
                          />
                          {c}
                        </label>
                      ))
                    )}
                  </fieldset>
                ))}
              <Button disabled={busy || seconds === 0 || Boolean(result)}>
                Submit answers <Check size={15} />
              </Button>
              <button
                type="button"
                className="text-link"
                style={{ marginLeft: 20 }}
                onClick={() => setQuiz(null)}
              >
                Back to quizzes
              </button>
            </form>
            {result && (
              <div className="lesson-note" role="status">
                <h3>Your score: {result.score}%</h3>
                {result.explanations.map((ex: Row, i: number) => (
                  <p key={i}>
                    <strong>
                      {ex.correct ? "✓" : "↗"} {ex.question}
                    </strong>
                    <br />
                    {ex.explanation}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </>
    );
  if (tab === "doubts")
    return (
      <>
        {heading}
        <div className="two-col">
          <form
            className="panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const form = e.currentTarget;
              const r = await run("doubt", Object.fromEntries(f));
              if (r) form.reset();
            }}
          >
            <h3>What’s on your mind?</h3>
            <label htmlFor="doubt-course">Course</label>
            <select id="doubt-course" name="course_id" required>
              <option value="">Choose a course…</option>
              {mine.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <label htmlFor="live-doubt-title">Title</label>
            <input id="live-doubt-title" name="title" required />
            <label htmlFor="live-doubt-body">Your question</label>
            <textarea id="live-doubt-body" name="body" rows={5} required />
            <Button className="small" disabled={busy}>
              Ask your coach <Send size={15} />
            </Button>
          </form>
          <div>
            {data.doubts?.map((d) => (
              <article className="panel" key={d.id}>
                <span className="pill">{d.status}</span>
                <h3>{d.title}</h3>
                <p>{d.body}</p>
                {(data.doubt_replies || [])
                  .filter((r) => r.doubt_id === d.id)
                  .map((r) => (
                    <div className="lesson-note" key={r.id}>
                      <strong>Your coach</strong>
                      <p>{r.body}</p>
                    </div>
                  ))}
              </article>
            ))}
          </div>
        </div>
      </>
    );
  if (tab === "certificates")
    return (
      <>
        {heading}
        {mine.map((c) => (
          <article className="panel certificate" key={c.id}>
            <Award size={40} />
            <p className="eyebrow">CARTER ENGLISH ACADEMY</p>
            <h2>{c.title}</h2>
            <p>{user.full_name}</p>
            {data.certificates?.some((cert) => cert.course_id === c.id) ? (
              <>
                <strong>Certificate of completion</strong>
                <p>
                  Certificate ID:{" "}
                  {
                    data.certificates.find((cert) => cert.course_id === c.id)!
                      .id
                  }
                </p>
                <a
                  className="text-link"
                  href={`/verify/${data.certificates.find((cert) => cert.course_id === c.id)!.id}`}
                >
                  Verify this certificate
                </a>
                <a
                  className="btn small"
                  href={`/api/documents?certificate=${data.certificates.find((cert) => cert.course_id === c.id)!.id}`}
                >
                  <Download size={15} />
                  Download PDF certificate
                </a>
              </>
            ) : (
              <>
                <p className="muted">
                  Complete every lesson to celebrate your milestone.
                </p>
                <Button
                  className="small"
                  disabled={busy}
                  onClick={() => run("certificate", { course_id: c.id })}
                >
                  Check my completion <Check size={15} />
                </Button>
              </>
            )}
          </article>
        ))}
      </>
    );
  if (tab === "payments")
    return (
      <>
        {heading}
        <BillingPanel data={data} notify={notify} reload={load} />
        {data.payments?.length ? (
          <div className="panel table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{title(p.course_id)}</td>
                    <td>
                      {p.currency.toUpperCase()} {p.amount}
                    </td>
                    <td>
                      <span className="pill">{p.status}</span>
                    </td>
                    <td>
                      {p.provider_id}
                      {p.status === "paid" && (
                        <a
                          className="text-link"
                          href={`/api/documents?payment=${p.id}`}
                        >
                          <Download size={14} />
                          Receipt PDF
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="Your verified transactions will appear here." />
        )}
      </>
    );
  return (
    <>
      {heading}
      <ProfileSettings
        user={user}
        devices={data.device_sessions || []}
        onSave={(v) => run("profile", v)}
        reload={load}
        notify={notify}
      />
    </>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="panel empty">
      <BookOpen size={34} />
      <h3>A little room for what’s next.</h3>
      <p>{text}</p>
    </div>
  );
}
