"use client";
import { useEffect, useState, useRef } from "react";
import { X, Download } from "lucide-react";
export default function MaterialsViewer({
  id,
  onClose,
  notify,
}: {
  id: string;
  onClose: () => void;
  notify: (s: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    return () => dialog.current?.close();
  }, []);
  const [url, setUrl] = useState(""),
    [download, setDownload] = useState(false),
    [error, setError] = useState(""),
    [downloadUrl, setDownloadUrl] = useState("");
  useEffect(() => {
    let alive = true;
    fetch(`/api/files?material=${id}&view=1`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        if (alive) {
          setDownload(d.allowDownload);
          setUrl(d.url);
          setDownloadUrl(d.downloadUrl || "");
        }
      })
      .catch((e) => setError(e.message));
    return () => {
      alive = false;
    };
  }, [id]);
  return (
    <dialog
      ref={dialog}
      className="pdf-dialog"
      aria-label="Study material"
      onCancel={onClose}
    >
      <section className="pdf-modal">
        <div className="panel-title">
          <h3>Your study material</h3>
          <div>
            {download && url && (
              <a
                className="text-link"
                href={downloadUrl || url}
                download="study-material.pdf"
              >
                <Download size={15} />
                Download
              </a>
            )}
            <button
              className="icon-btn"
              aria-label="Close material"
              onClick={onClose}
            >
              <X />
            </button>
          </div>
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : url ? (
          <iframe
            title="Watermarked study material"
            src={`${url}#toolbar=${download ? 1 : 0}`}
          />
        ) : (
          <p aria-busy="true">Preparing your personal copy...</p>
        )}
        <small className="fineprint">
          Your account email is added to supported PDFs. Viewer controls
          discourage sharing; they cannot prevent screen capture.
        </small>
      </section>
    </dialog>
  );
}
