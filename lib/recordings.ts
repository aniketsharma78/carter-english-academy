import "server-only";
import { service } from "./supabase";
export async function importRecordings() {
  if (
    !(
      process.env.BUNNY_STREAM_LIBRARY_ID && process.env.BUNNY_STREAM_API_KEY
    ) &&
    !(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET)
  )
    return 0;
  const db = service(),
    claimed = await db.rpc("claim_recordings");
  if (claimed.error) throw Error("Could not claim recordings.");
  let imported = 0;
  for (const job of claimed.data || []) {
    try {
      let video = job.provider_video_id;
      if (!video) {
        const source = new URL(job.download_url);
        if (job.download_token)
          source.searchParams.set("access_token", job.download_token);
        if (
          process.env.BUNNY_STREAM_LIBRARY_ID &&
          process.env.BUNNY_STREAM_API_KEY
        ) {
          const r = await fetch(
            `https://video.bunnycdn.com/library/${process.env.BUNNY_STREAM_LIBRARY_ID}/videos/fetch`,
            {
              method: "POST",
              headers: {
                AccessKey: process.env.BUNNY_STREAM_API_KEY,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                url: source.href,
                title: "Live class recording",
              }),
              signal: AbortSignal.timeout(20000),
            },
          );
          const d = await r.json();
          if (!r.ok) throw Error("Bunny recording import failed.");
          video = `bunny:${d.guid || d.id}`;
        } else if (process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET) {
          const r = await fetch("https://api.mux.com/video/v1/assets", {
            method: "POST",
            headers: {
              Authorization: `Basic ${Buffer.from(`${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`).toString("base64")}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              inputs: [{ url: source.href }],
              playback_policies: ["signed"],
              video_quality: "basic",
            }),
            signal: AbortSignal.timeout(20000),
          });
          const d = await r.json();
          if (!r.ok) throw Error("Mux recording import failed.");
          const playback = d.data?.playback_ids?.find(
            (p: any) => p.policy === "signed",
          );
          if (!playback) throw Error("Mux is still preparing this recording.");
          video = `mux:${playback.id}`;
        } else throw Error("No recording video provider is configured.");
        const { error } = await db
          .from("recording_imports")
          .update({ provider_video_id: video })
          .eq("id", job.id)
          .eq("claim_token", job.claim_token);
        if (error) throw Error("Could not store the recording import receipt.");
      }
      const { error } = await db
        .from("live_sessions")
        .update({ recording_id: video })
        .eq("id", job.session_id);
      if (error) throw Error("Could not attach the recording to its class.");
      await db
        .from("recording_imports")
        .update({
          status: "complete",
          download_token: null,
          locked_until: null,
          claim_token: null,
        })
        .eq("id", job.id)
        .eq("claim_token", job.claim_token);
      imported++;
    } catch (e) {
      await db
        .from("recording_imports")
        .update({
          last_error: e instanceof Error ? e.message : "Import failed",
          locked_until: new Date(Date.now() + 300000).toISOString(),
        })
        .eq("id", job.id)
        .eq("claim_token", job.claim_token);
    }
  }
  return imported;
}
