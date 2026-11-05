"use client";
import { useState } from "react";
import { Button } from "./ui/button";
export default function StaffAccess({
  users,
  courses,
  notify,
  reload,
}: {
  users: Record<string, any>[];
  courses: Record<string, any>[];
  notify: (s: string) => void;
  reload: () => void;
}) {
  const [user, setUser] = useState(""),
    [selected, setSelected] = useState<string[]>([]);
  return (
    <details className="panel">
      <summary>Assistant teacher access</summary>
      <p className="fineprint">
        Assistants can edit content and help learners only in assigned courses.
        Payments, site settings, and account administration remain owner-only.
        Selecting no courses removes assistant access.
      </p>
      <label htmlFor="staff-user">Existing staff account</label>
      <select
        id="staff-user"
        value={user}
        onChange={(e) => {
          setUser(e.target.value);
          setSelected([]);
        }}
      >
        <option value="">Choose an account...</option>
        {users
          .filter((u) => u.role !== "admin")
          .map((u) => (
            <option key={u.id} value={u.id}>
              {u.full_name || u.id} · {u.role}
            </option>
          ))}
      </select>
      {courses.map((c) => (
        <label key={c.id} className="checkbox">
          <input
            type="checkbox"
            checked={selected.includes(c.id)}
            onChange={(e) =>
              setSelected(
                e.target.checked
                  ? [...selected, c.id]
                  : selected.filter((id) => id !== c.id),
              )
            }
          />
          {c.title}
        </label>
      ))}
      <Button
        className="small"
        disabled={!user}
        onClick={async () => {
          const r = await fetch("/api/learning", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "assistant",
              data: { user_id: user, courses: selected },
            }),
          });
          const d = await r.json();
          notify(r.ok ? "Assistant access updated." : d.error);
          reload();
        }}
      >
        Save assistant access
      </Button>
    </details>
  );
}
