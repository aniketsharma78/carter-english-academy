"use client";
import { useState } from "react";
import { Button } from "./ui/button";
import { openRazorpay } from "@/lib/razorpay-client";
export default function BillingPanel({
  admin = false,
  data,
  notify,
  reload,
}: {
  admin?: boolean;
  data: Record<string, any[]>;
  notify: (s: string) => void;
  reload: () => void;
}) {
  const [busy, setBusy] = useState(false);
  async function action(url: string, body: Record<string, unknown>) {
    setBusy(true);
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (d.url) location.href = d.url;
      else if (d.razorpay) await openRazorpay(d.razorpay, notify);
      else {
        notify(d.message || "Billing updated.");
        reload();
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not update billing.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {admin ? (
        <section className="panel">
          <h3>Refund a payment</h3>
          <p className="fineprint">
            Full refunds are sent to the original payment method. Course access
            is paused after a confirmed refund.
          </p>
          {(data.payments || [])
            .filter((p) => p.status === "paid")
            .map((p) => (
              <div className="learning-row" key={p.id}>
                <div>
                  <strong>
                    {p.currency} {p.amount}
                  </strong>
                  <small>{p.provider_id}</small>
                </div>
                <Button
                  className="secondary small"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        `Refund ${p.currency} ${p.amount} and pause course access?`,
                      )
                    )
                      void action("/api/billing", {
                        action: "refund",
                        paymentId: p.id,
                        requestKey: crypto.randomUUID(),
                      });
                  }}
                >
                  Refund payment
                </Button>
              </div>
            ))}
        </section>
      ) : (
        <>
          <section className="panel">
            <h3>Your instalment plan</h3>
            {(data.installments || []).length ? (
              data.installments.map((i) => (
                <div className="learning-row" key={i.id}>
                  <div>
                    <strong>
                      {i.currency} {i.amount} · {i.status}
                    </strong>
                    <small>Due {new Date(i.due_at).toLocaleDateString()}</small>
                  </div>
                  {i.status === "pending" && (
                    <Button
                      className="small"
                      disabled={busy}
                      onClick={() =>
                        action("/api/checkout", {
                          courseId: i.course_id,
                          installmentId: i.id,
                          currency: i.currency,
                        })
                      }
                    >
                      Pay instalment
                    </Button>
                  )}
                </div>
              ))
            ) : (
              <p className="muted">No instalment payments are due.</p>
            )}
          </section>
          {(data.billing_subscriptions || []).length > 0 && (
            <section className="panel">
              <h3>Your subscriptions</h3>
              {data.billing_subscriptions.map((s) => (
                <div className="learning-row" key={s.id}>
                  <div>
                    <strong>
                      {s.provider} · {s.status}
                    </strong>
                    <small>
                      {s.period_end
                        ? `Current access through ${new Date(s.period_end).toLocaleDateString()}`
                        : "Awaiting provider confirmation"}
                    </small>
                  </div>
                  <Button
                    className="secondary small"
                    disabled={busy}
                    onClick={() => {
                      if (s.provider === "stripe")
                        void action("/api/billing", {
                          action: "portal",
                          subscriptionId: s.id,
                        });
                      else if (
                        confirm(
                          "Cancel renewal at the end of your current billing period?",
                        )
                      )
                        void action("/api/billing", {
                          action: "cancel",
                          subscriptionId: s.id,
                        });
                    }}
                  >
                    {s.provider === "stripe"
                      ? "Manage subscription"
                      : "Cancel renewal"}
                  </Button>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </>
  );
}
