"use client";
import { useEffect, useState } from "react";
export default function CertificateVerification({ id }: { id: string }) {
  const [result, setResult] = useState<{
    verified: boolean;
    course?: string;
    issued_at?: string;
  } | null>(null);
  useEffect(() => {
    fetch(`/api/certificates/${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then(setResult)
      .catch(() => setResult({ verified: false }));
  }, [id]);
  return (
    <section className="page-section">
      <p className="eyebrow">CERTIFICATE VERIFICATION</p>
      <h1>
        {!result
          ? "Checking this milestone…"
          : result.verified
            ? "A learning milestone, verified."
            : "Certificate not found."}
      </h1>
      {result?.verified ? (
        <>
          <p>{result.course}</p>
          <p>Issued {new Date(result.issued_at!).toLocaleDateString()}</p>
          <p className="fineprint">
            Record ID: {id}. Completion certificates recognise course
            participation; they are not an accredited qualification.
          </p>
        </>
      ) : (
        <p className="muted">
          {result
            ? "Check the verification link or contact the academy. Demo certificates are samples."
            : "One moment while we check the academy records."}
        </p>
      )}
    </section>
  );
}
