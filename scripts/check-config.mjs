import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const groups = {
  "Supabase (required for live accounts)": [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ],
  Razorpay: [
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
  ],
  Stripe: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
  Email: ["RESEND_API_KEY", "EMAIL_FROM"],
  "Bunny video": [
    "BUNNY_STREAM_LIBRARY_ID",
    "BUNNY_STREAM_API_KEY",
    "BUNNY_STREAM_SIGNING_KEY",
  ],
  "Mux video": [
    "MUX_TOKEN_ID",
    "MUX_TOKEN_SECRET",
    "MUX_SIGNING_KEY_ID",
    "MUX_PRIVATE_KEY",
  ],
  "Twilio WhatsApp": [
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_WHATSAPP_FROM",
  ],
  "Zoom recording automation": ["ZOOM_WEBHOOK_SECRET"],
  "Optional study assistant": ["OPENAI_API_KEY", "OPENAI_STUDY_MODEL"],
  "Scheduled jobs": ["CRON_SECRET"],
  "Development demo accounts": ["DEMO_ADMIN_PASSWORD", "DEMO_STUDENT_PASSWORD"],
};
console.log(
  existsSync(".env.local")
    ? "Reading local configuration (values are never printed)."
    : "No .env.local found. The app will run in browser-local demo mode.",
);
for (const [name, keys] of Object.entries(groups)) {
  const missing = keys.filter((k) => !process.env[k]);
  console.log(
    `${missing.length ? "MISSING" : "READY"}: ${name}${missing.length ? " — " + missing.join(", ") : ""}`,
  );
}
if (
  process.env.NEXT_PUBLIC_APP_URL &&
  !/^https:\/\//.test(process.env.NEXT_PUBLIC_APP_URL) &&
  !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(
    process.env.NEXT_PUBLIC_APP_URL,
  )
)
  console.log(
    "CHECK: NEXT_PUBLIC_APP_URL must be your HTTPS production URL or a local development origin.",
  );
