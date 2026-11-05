import "server-only";
import { Resend } from "resend";
export async function sendEmail(
  to: string,
  subject: string,
  text: string,
  key?: string,
) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
    return { sent: false, reason: "Email provider is not configured" };
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send(
    { from: process.env.EMAIL_FROM, to, subject, text },
    key ? { idempotencyKey: key } : undefined,
  );
  if (error) throw Error("Email provider rejected the message.");
  return { sent: true };
}
export async function sendWhatsApp(phone: string, text: string) {
  if (
    process.env.WHATSAPP_PROVIDER === "twilio" &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_FROM
  ) {
    const body = new URLSearchParams({
      To: `whatsapp:${phone}`,
      From: `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`,
      Body: text,
    });
    if (process.env.TWILIO_CONTENT_SID) {
      body.delete("Body");
      body.set("ContentSid", process.env.TWILIO_CONTENT_SID);
      body.set("ContentVariables", JSON.stringify({ "1": text }));
    }
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
        },
        body,
      },
    );
    if (!response.ok)
      throw Error(
        "WhatsApp delivery failed. Check your approved sender and templates.",
      );
    return { sent: true };
  }
  return {
    sent: false,
    reason: "WhatsApp sender is not configured. Jobs remain queued.",
  };
}
export function notificationMessage(kind: string, p: Record<string, unknown>) {
  const app = process.env.NEXT_PUBLIC_APP_URL || "";
  const titles: Record<string, string> = {
    enrollment_welcome: "Welcome to your next chapter",
    booking_confirmation: "Your demo class is reserved",
    class_reminder: "Your live class is coming up",
    assignment_reminder: "Your assignment is due soon",
    fee_reminder: "Your course instalment reminder",
    new_material: "New study notes are ready",
    announcement: "A note from your coach",
    abandoned_checkout: "Ready for your next chapter?",
    weekly_summary: "Your weekly learning progress",
  };
  const details = [
    p.title,
    p.starts_at
      ? `Class: ${new Date(String(p.starts_at)).toLocaleString("en-US", { timeZone: "Asia/Kolkata" })} IST`
      : null,
    p.due_at
      ? `Due: ${new Date(String(p.due_at)).toLocaleDateString("en-US", { timeZone: "Asia/Kolkata" })}`
      : null,
    p.amount ? `Amount: ${p.currency || "INR"} ${p.amount}` : null,
    p.completed != null
      ? `You've completed ${p.completed} lessons. Keep showing up for yourself.`
      : null,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    subject: titles[kind] || "Your Carter Academy update",
    text: `${titles[kind] || "Your learning update"}\n\n${details}\n\nVisit your learning space: ${app}/student\n\nManage notification preferences in your profile.`,
  };
}
