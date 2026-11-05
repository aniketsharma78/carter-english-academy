"use client";
import { useState } from "react";
import { parseCsv } from "@/lib/csv";
import { Button } from "./ui/button";
export default function StudentImport({
  notify,
  onDone,
}: {
  notify: (s: string) => void;
  onDone: () => void;
}) {
  const [rows, setRows] = useState<Record<string, string>[]>([]),
    [invite, setInvite] = useState(false),
    [busy, setBusy] = useState(false),
    [report, setReport] = useState<{ email: string; status: string }[]>([]);
  return (
    <details className="panel">
      <summary>Import students from CSV</summary>
      <p className="muted">
        Required columns: full_name, email, course_id. Optional: phone,
        expires_at. Up to 200 rows at a time.
      </p>
      <input
        aria-label="Student CSV file"
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          try {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 1024 * 1024)
              throw Error("Use a CSV smaller than 1 MB.");
            const data = parseCsv(await file.text());
            if (data.length > 200)
              throw Error("Import up to 200 learners at a time.");
            if (data.some((r) => !r.full_name || !r.email || !r.course_id))
              throw Error("Every row needs full_name, email, and course_id.");
            setRows(data);
            setReport([]);
          } catch (e) {
            notify(e instanceof Error ? e.message : "Invalid CSV.");
          }
        }}
      />
      {rows.length > 0 && (
        <>
          <p>{rows.length} learners ready to import.</p>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={invite}
              onChange={(e) => setInvite(e.target.checked)}
            />
            Email invitations to new learners
          </label>
          <Button
            className="small"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await fetch("/api/students/import", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ rows, invite }),
                });
                const d = await r.json();
                if (!r.ok) throw Error(d.error);
                setReport(d.results);
                notify("Import finished. Review the result for each learner.");
                onDone();
              } catch (e) {
                notify(e instanceof Error ? e.message : "Import failed.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Importing..." : "Import learners"}
          </Button>
        </>
      )}
      {report.map((r) => (
        <p className="fineprint" key={r.email}>
          {r.email}: {r.status}
        </p>
      ))}
    </details>
  );
}
