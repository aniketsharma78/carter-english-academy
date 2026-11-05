import "server-only";
import { createHash, createSign } from "node:crypto";
export async function signedVideo(
  content: Record<string, any>,
  position: number,
) {
  if (content.mux_upload_id && !content.mux_playback_id) {
    if (!process.env.MUX_TOKEN_ID || !process.env.MUX_TOKEN_SECRET)
      throw Error("Mux is not configured.");
    const headers = {
      Authorization: `Basic ${Buffer.from(`${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`).toString("base64")}`,
    };
    const upload = await fetch(
      `https://api.mux.com/video/v1/uploads/${encodeURIComponent(content.mux_upload_id)}`,
      { headers, cache: "no-store" },
    ).then((r) => r.json());
    if (!upload.data?.asset_id)
      throw Error("Your video is still processing. Please try again shortly.");
    const asset = await fetch(
      `https://api.mux.com/video/v1/assets/${upload.data.asset_id}`,
      { headers, cache: "no-store" },
    ).then((r) => r.json());
    content.mux_playback_id = asset.data?.playback_ids?.find(
      (p: { policy: string }) => p.policy === "signed",
    )?.id;
    if (!content.mux_playback_id)
      throw Error("Your video is still processing.");
  }
  const expires = Math.floor(Date.now() / 1000) + 4 * 3600;
  if (content.mux_playback_id) {
    const kid = process.env.MUX_SIGNING_KEY_ID,
      raw = process.env.MUX_PRIVATE_KEY;
    if (!kid || !raw)
      throw Error("Mux signing credentials are not configured.");
    const header = Buffer.from(
        JSON.stringify({ alg: "RS256", typ: "JWT", kid }),
      ).toString("base64url"),
      payload = Buffer.from(
        JSON.stringify({
          sub: content.mux_playback_id,
          aud: "v",
          exp: expires,
        }),
      ).toString("base64url");
    const key = raw.includes("BEGIN")
      ? raw.replace(/\\n/g, "\n")
      : Buffer.from(raw, "base64").toString();
    const signature = createSign("RSA-SHA256")
      .update(`${header}.${payload}`)
      .sign(key, "base64url");
    return {
      provider: "mux",
      playbackId: content.mux_playback_id,
      token: `${header}.${payload}.${signature}`,
      expires,
      position,
    };
  }
  const videoId = content.bunny_video_id,
    library = process.env.BUNNY_STREAM_LIBRARY_ID,
    key = process.env.BUNNY_STREAM_SIGNING_KEY;
  if (!videoId || !library || !key)
    throw Error("No protected video is available yet.");
  const token = createHash("sha256")
    .update(key + videoId + expires)
    .digest("hex");
  return {
    provider: "bunny",
    url: `https://iframe.mediadelivery.net/embed/${library}/${videoId}?token=${token}&expires=${expires}&resume=true`,
    expires,
    position,
  };
}
