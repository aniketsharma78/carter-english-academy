"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
const MuxPlayer = dynamic(() => import("@mux/mux-player-react"), {
  ssr: false,
});
type Playback = {
  provider: string;
  url?: string;
  playbackId?: string;
  token?: string;
  position: number;
  watermark?: string;
  chapters?: { title: string; seconds: number }[];
};
export default function ProtectedPlayer({
  lessonId,
  courseId,
  completed,
  onComplete,
  notify,
}: {
  lessonId: string;
  courseId: string;
  completed: boolean;
  onComplete: () => void;
  notify: (s: string) => void;
}) {
  const [playback, setPlayback] = useState<Playback | null>(null),
    [error, setError] = useState(""),
    [clock, setClock] = useState(0);
  const iframe = useRef<HTMLIFrameElement>(null),
    bunny = useRef<any>(null),
    mux = useRef<any>(null),
    last = useRef(0),
    done = useRef(completed),
    position = useRef(0),
    finish = useRef(onComplete);
  finish.current = onComplete;
  async function persist(seconds: number, end = false) {
    if (!end && Math.abs(seconds - last.current) < 10) return;
    last.current = seconds;
    position.current = seconds;
    const res = await fetch("/api/learning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "progress",
        data: {
          lesson_id: lessonId,
          course_id: courseId,
          position_seconds: Math.floor(seconds),
          completed: end || done.current,
        },
      }),
    });
    if (!res.ok) {
      notify("Your progress could not be saved. Check your connection.");
      return;
    }
    if (end && !done.current) {
      done.current = true;
      finish.current();
    }
  }
  useEffect(() => {
    let cancelled = false;
    setPlayback(null);
    setError("");
    done.current = completed;
    last.current = 0;
    fetch(`/api/video?lesson=${lessonId}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        if (!cancelled) {
          setPlayback(d);
          position.current = d.position || 0;
        }
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      bunny.current?.off("timeupdate");
      bunny.current?.off("ended");
    };
  }, [lessonId]);
  useEffect(() => {
    if (!playback || playback.provider !== "bunny" || !iframe.current) return;
    let alive = true;
    import("player.js").then((module) => {
      if (!alive || !iframe.current) return;
      const player = new module.Player(iframe.current);
      bunny.current = player;
      player.on("ready", () => {
        if (playback.position) player.setCurrentTime(playback.position);
      });
      player.on("timeupdate", (d: { seconds: number }) => {
        position.current = d.seconds;
        void persist(d.seconds);
      });
      player.on("ended", () => void persist(position.current, true));
    });
    return () => {
      alive = false;
      bunny.current?.off("timeupdate");
      bunny.current?.off("ended");
    };
  }, [playback]);
  useEffect(() => {
    const timer = setInterval(() => setClock((n) => n + 1), 10000);
    return () => clearInterval(timer);
  }, []);
  if (error)
    return (
      <div className="video-demo">
        <h3>Video unavailable</h3>
        <p>{error}</p>
      </div>
    );
  if (!playback)
    return (
      <div className="video-demo" aria-busy="true">
        Opening your secure classroom...
      </div>
    );
  function seek(seconds: number) {
    if (playback?.provider === "bunny") bunny.current?.setCurrentTime(seconds);
    else if (mux.current) mux.current.currentTime = seconds;
  }
  return (
    <>
      <div
        className="protected-player"
        onContextMenu={(e) => e.preventDefault()}
      >
        {playback.provider === "bunny" ? (
          <iframe
            ref={iframe}
            src={playback.url}
            title="Protected lesson video"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <MuxPlayer
            ref={mux}
            playbackId={playback.playbackId}
            tokens={{ playback: playback.token }}
            startTime={playback.position}
            streamType="on-demand"
            playbackRates={[0.75, 1, 1.25, 1.5, 2]}
            onTimeUpdate={() => {
              if (mux.current) void persist(mux.current.currentTime);
            }}
            onEnded={() => void persist(mux.current?.currentTime || 0, true)}
          />
        )}
        <span
          className="moving-watermark"
          style={{
            top: `${12 + (clock % 4) * 17}%`,
            left: `${8 + (clock % 3) * 19}%`,
          }}
        >
          {playback.watermark}
        </span>
      </div>
      {Boolean(playback.chapters?.length) && (
        <div className="chapter-list" aria-label="Lesson chapters">
          {playback.chapters!.map((c) => (
            <button
              key={`${c.seconds}-${c.title}`}
              onClick={() => seek(c.seconds)}
            >
              {Math.floor(c.seconds / 60)}:
              {String(c.seconds % 60).padStart(2, "0")} · {c.title}
            </button>
          ))}
        </div>
      )}
      <p className="fineprint">
        Progress saves as you watch. Playback speed and captions are available
        in the player when provided by your teacher.
      </p>
    </>
  );
}
