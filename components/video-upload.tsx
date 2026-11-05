"use client";
import { useRef, useState } from "react";
import { Upload as TusUpload } from "tus-js-client";
export default function VideoUpload({
  lessonId,
  onReady,
  notify,
}: {
  lessonId: string;
  onReady: (v: Record<string, string>) => void;
  notify: (s: string) => void;
}) {
  const [provider, setProvider] = useState("bunny"),
    [progress, setProgress] = useState(0),
    [busy, setBusy] = useState(false);
  const tus = useRef<TusUpload | null>(null);
  return (
    <div className="upload-box">
      <label htmlFor="video-provider">Upload video with</label>
      <select
        id="video-provider"
        value={provider}
        onChange={(e) => setProvider(e.target.value)}
      >
        <option value="bunny">Bunny Stream</option>
        <option value="mux">Mux</option>
      </select>
      <label htmlFor="lesson-video">Video file</label>
      <input
        id="lesson-video"
        type="file"
        accept="video/*"
        disabled={!lessonId || busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          setProgress(0);
          try {
            const response = await fetch("/api/video/upload", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ lessonId, provider, title: file.name }),
            });
            const d = await response.json();
            if (!response.ok) throw Error(d.error);
            if (provider === "bunny") {
              await new Promise<void>((resolve, reject) => {
                const upload = new TusUpload(file, {
                  endpoint: d.endpoint,
                  headers: d.headers,
                  metadata: { filetype: file.type, title: file.name },
                  retryDelays: [0, 1000, 3000, 5000],
                  chunkSize: 8 * 1024 * 1024,
                  onError: reject,
                  onProgress: (a, b) => setProgress(Math.round((a / b) * 100)),
                  onSuccess: () => {
                    onReady({ bunny_video_id: d.videoId });
                    resolve();
                  },
                });
                tus.current = upload;
                upload
                  .findPreviousUploads()
                  .then((previous) => {
                    if (previous[0])
                      upload.resumeFromPreviousUpload(previous[0]);
                    upload.start();
                  })
                  .catch(reject);
              });
              notify(
                "Video uploaded. Encoding may take a few minutes. Save this lesson.",
              );
            } else {
              await new Promise<void>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("PUT", d.url);
                xhr.upload.onprogress = (e) => {
                  if (e.lengthComputable)
                    setProgress(Math.round((e.loaded / e.total) * 100));
                };
                xhr.onload = () =>
                  xhr.status >= 200 && xhr.status < 300
                    ? resolve()
                    : reject(Error("Video upload failed."));
                xhr.onerror = () => reject(Error("Video upload interrupted."));
                xhr.send(file);
              });
              onReady({ mux_upload_id: d.uploadId });
              notify(
                "Video uploaded. Save the lesson; playback appears when Mux finishes processing.",
              );
            }
          } catch (e) {
            notify(e instanceof Error ? e.message : "Upload failed.");
          } finally {
            setBusy(false);
          }
        }}
      />
      {busy && <p role="status">Uploading securely: {progress}%</p>}
      <p className="fineprint">
        Uploads go directly to your video provider. Your API keys stay on the
        server.
      </p>
    </div>
  );
}
