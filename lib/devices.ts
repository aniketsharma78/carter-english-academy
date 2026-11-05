import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { service } from "./supabase";
export const deviceHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function registerDevice(userId: string, label: string) {
  const db = service();
  const { data: settings } = await db
    .from("settings")
    .select("value")
    .eq("id", "site")
    .single();
  const token = randomBytes(32).toString("hex");
  const { error } = await db.rpc("register_device", {
    p_user: userId,
    p_hash: deviceHash(token),
    p_label: label,
    p_limit: Math.min(5, Math.max(1, Number(settings?.value?.maxDevices) || 2)),
  });
  if (error) throw Error("Could not establish your secure device session.");
  const jar = await cookies();
  jar.set("academy-device", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return token;
}
export async function checkDevice(userId: string) {
  const jar = await cookies(),
    token = jar.get("academy-device")?.value;
  if (!token)
    throw Error("Please sign in again to establish a device session.");
  const db = service();
  const { data } = await db
    .from("device_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("token_hash", deviceHash(token))
    .is("revoked_at", null)
    .single();
  if (!data) throw Error("This session has ended. Please sign in again.");
  await db
    .from("device_sessions")
    .update({ last_seen: new Date().toISOString() })
    .eq("id", data.id);
}
