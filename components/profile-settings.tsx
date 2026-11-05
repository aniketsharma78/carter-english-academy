"use client";
import { useState } from "react";
import { Button } from "./ui/button";
export default function ProfileSettings({
  user,
  devices,
  onSave,
  reload,
  notify,
}: {
  user: Record<string, any>;
  devices: Record<string, any>[];
  onSave: (v: Record<string, unknown>) => Promise<unknown>;
  reload: () => void;
  notify: (s: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <form
        className="panel narrow-panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          await onSave({
            full_name: f.get("full_name"),
            phone: f.get("phone"),
            preferences: {
              email: f.has("email"),
              whatsapp: f.has("whatsapp"),
              weekly: f.has("weekly"),
            },
          });
        }}
      >
        <h3>Your profile</h3>
        <label htmlFor="profile-full-name">Full name</label>
        <input
          id="profile-full-name"
          name="full_name"
          defaultValue={user.full_name}
          required
        />
        <label htmlFor="profile-phone">
          WhatsApp number including country code
        </label>
        <input
          id="profile-phone"
          name="phone"
          type="tel"
          defaultValue={user.phone || ""}
        />
        <h3>Keep me in the loop</h3>
        {[
          ["email", "Email reminders"],
          ["whatsapp", "WhatsApp reminders"],
          ["weekly", "Weekly learning summary"],
        ].map(([k, t]) => (
          <label className="checkbox" key={k}>
            <input
              type="checkbox"
              name={k}
              defaultChecked={user.preferences?.[k] ?? k !== "whatsapp"}
            />
            {t}
          </label>
        ))}
        <Button>Save preferences</Button>
      </form>
      <form
        className="panel narrow-panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (f.get("password") !== f.get("confirm"))
            return notify("Your new passwords do not match.");
          setBusy(true);
          try {
            const r = await fetch("/api/account", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ password: f.get("password") }),
            });
            const d = await r.json();
            notify(d.message || d.error);
          } catch {
            notify("Could not update your password.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h3>Change your password</h3>
        <label htmlFor="new-password">
          New password · At least 12 characters
        </label>
        <input
          id="new-password"
          name="password"
          type="password"
          minLength={12}
          autoComplete="new-password"
          required
        />
        <label htmlFor="confirm-password">Confirm password</label>
        <input
          id="confirm-password"
          name="confirm"
          type="password"
          minLength={12}
          autoComplete="new-password"
          required
        />
        <Button disabled={busy}>Update password</Button>
      </form>
      <section className="panel narrow-panel">
        <h3>Your active devices</h3>
        <p className="fineprint">
          Ending a session also signs that browser out of protected academy
          pages.
        </p>
        {devices
          .filter((d) => !d.revoked_at)
          .map((d) => (
            <div className="learning-row" key={d.id}>
              <div>
                <strong>{d.label || "Browser session"}</strong>
                <small>
                  Last seen {new Date(d.last_seen).toLocaleString()}
                </small>
              </div>
              <button
                className="text-link"
                onClick={async () => {
                  const r = await fetch("/api/devices", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: d.id }),
                  });
                  const data = await r.json();
                  notify(r.ok ? "Device session ended." : data.error);
                  reload();
                }}
              >
                End session
              </button>
            </div>
          ))}
      </section>
      <Button
        className="secondary small"
        onClick={async () => {
          await fetch("/api/auth", { method: "DELETE" });
          location.href = "/login";
        }}
      >
        Sign out securely
      </Button>
    </>
  );
}
