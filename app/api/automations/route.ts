import { NextResponse } from "next/server";
import { purgeViewerCopies } from "@/lib/material-copy";
import { importRecordings } from "@/lib/recordings";
import { service } from "@/lib/supabase";
import {
  sendEmail,
  sendWhatsApp,
  notificationMessage,
} from "@/lib/notifications";
export async function GET(req: Request) {
  if (
    !process.env.CRON_SECRET ||
    req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`
  )
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = service();
  const planned = await db.rpc("plan_notifications");
  if (planned.error)
    return NextResponse.json(
      { error: "Reminder planning failed. Apply all migrations." },
      { status: 500 },
    );
  const imported = await importRecordings();
  await purgeViewerCopies();
  const channels = [];
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
    channels.push("email");
  if (
    process.env.WHATSAPP_PROVIDER === "twilio" &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_FROM
  )
    channels.push("whatsapp");
  if (!channels.length)
    return NextResponse.json(
      {
        error:
          "Notification providers are not configured. Planned jobs remain pending.",
        imported,
      },
      { status: 503 },
    );
  const { data: jobs, error } = await db.rpc("claim_notifications", {
    p_limit: 25,
    p_channels: channels,
  });
  if (error)
    return NextResponse.json(
      { error: "Could not claim reminder jobs." },
      { status: 500 },
    );
  let sent = 0;
  for (const job of jobs || []) {
    try {
      const message = notificationMessage(job.kind, job.payload || {});
      const result =
        job.channel === "whatsapp"
          ? await sendWhatsApp(job.recipient, message.text)
          : await sendEmail(
              job.recipient,
              message.subject,
              message.text,
              `notification/${job.id}`,
            );
      if (!result.sent) throw Error(result.reason);
      const receipt = await db.rpc("finish_notification", {
        p_id: job.id,
        p_claim: job.claim_token,
        p_success: true,
        p_error: null,
      });
      if (receipt.error || !receipt.data)
        throw Error("Delivery receipt could not be saved.");
      sent++;
    } catch (e) {
      await db.rpc("finish_notification", {
        p_id: job.id,
        p_claim: job.claim_token,
        p_success: false,
        p_error: e instanceof Error ? e.message : "Delivery failed",
      });
    }
  }
  return NextResponse.json({
    sent,
    imported,
    remaining: (jobs?.length || 0) - sent,
  });
}
