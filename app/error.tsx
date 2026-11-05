"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page-section">
      <p className="eyebrow">A SMALL PAUSE</p>
      <h1>Let’s try that again.</h1>
      <p className="muted">
        We couldn’t load this page. Your next chapter is still here.
      </p>
      <button className="btn" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
