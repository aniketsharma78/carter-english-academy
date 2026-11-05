# Live setup and acceptance checklist

## Current local workspace

Docker-backed Supabase is configured on `http://127.0.0.1:55321`, with authentication, Postgres, private storage and a local Mailpit inbox at `http://127.0.0.1:55324`. Use `npm run backend:start` after Docker Desktop starts. Credentials are in ignored `LOCAL-ACCOUNTS.private.md`; do not commit or reuse these development passwords in production.

## Configuration needed from your accounts

Run `npm run doctor` to see which groups are missing. Enter secrets in `.env.local` for local use and in the hosting environment for deployment. Do not paste them into source code or chat.

| Service | Required setup |
| --- | --- |
| Supabase | URL, anon key, service-role key; apply all migrations; enable auth; configure email templates and redirect URLs. |
| Razorpay | Test/live key ID, secret and webhook secret. Register `/api/webhooks/razorpay` for `payment.captured`, `subscription.charged`, cancellation/halt/pause/completion events, `refund.processed` and `refund.failed`. |
| Stripe | Secret and webhook secret. Register `/api/webhooks/stripe` for completed/async checkout, `invoice.paid`, subscription updates/deletion and refund created/updated/failed events. Enable the customer billing portal. |
| Bunny | Library ID, API key and embed signing key. Enable embed token protection, domain/direct-access protections and native playback controls. |
| Mux | Access token ID/secret and signing key ID/private key. Use signed playback policies. Direct-upload CORS uses your canonical app origin. |
| Resend | API key, verified sender/domain and `EMAIL_FROM`. Set `CONTACT_EMAIL` for enquiries. |
| WhatsApp | Set `WHATSAPP_PROVIDER=twilio`; add Twilio account SID, auth token and approved WhatsApp sender. Set `TWILIO_CONTENT_SID` for an approved template whose variable `1` contains the reminder text. Obtain learner opt-in and use templates where required by the provider. |
| Zoom recording imports | Add `ZOOM_WEBHOOK_SECRET`, register `/api/webhooks/zoom`, and subscribe to `recording.completed`. Put the Zoom meeting ID into each matching session's external meeting ID field. Enable cloud recording in the Zoom account. Configure Bunny or Mux as the import destination. |
| Study assistant (optional) | `OPENAI_API_KEY` and an account-available `OPENAI_STUDY_MODEL` supporting Responses file search. Enable the site setting, then explicitly add chosen materials to AI study notes from the teacher materials list. |
| Scheduler | Set a strong `CRON_SECRET`. `vercel.json` runs once daily at 04:00 UTC so it works on Vercel Hobby. Time-sensitive 24-hour/15-minute reminders require Vercel Pro or an external scheduler that calls `/api/automations` every five minutes with `Authorization: Bearer <CRON_SECRET>`. |

Use the same canonical origin everywhere, for example `http://127.0.0.1:3000` locally and your HTTPS domain in production. Set `NEXT_PUBLIC_APP_URL` accordingly.

## Authentication emails and invitations

Allow `/auth/callback` in Supabase redirects. Configure confirmation/invitation/recovery email templates to point to:

```text
Confirmation: {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email
Invitation:   {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite
Recovery:     {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery
```

The callback accepts supported token-hash types and PKCE codes, establishes a device session, and sends the learner to the profile page to set/update a password. Test each email flow using your project's actual template configuration before inviting students.

CSV import accepts `full_name,email,course_id` and optional `phone,expires_at`. New users only receive invitations when the teacher explicitly enables that option. Imports report outcomes per row; correct failed rows and retry those rows rather than resending the entire list indiscriminately.

## Staging acceptance

1. Sign up a real test learner, confirm email, sign in, recover a password and sign out. Verify that a blocked learner cannot open paid content.
2. Sign in on more devices than the configured limit. Verify that the oldest session is rejected. Check that an assistant can edit only assigned courses and cannot manage billing or owner settings.
3. Buy a course with sandbox credentials. Confirm that a browser redirect alone grants no access, the verified webhook grants access, and a duplicate webhook does not create duplicate payments/enrolments.
4. Test a USD Stripe checkout, a coupon, a bundle, a three-payment instalment plan and a subscription renewal/cancellation. Confirm exact totals and access expiry. Issue a full sandbox refund and replay the original payment event: the refund must remain in effect.
5. Upload a video directly to Bunny or Mux. Wait for processing; verify protected playback, position resume, chapters, native speed/caption controls and auto-next. Confirm that an unpaid learner cannot request a signed URL.
6. Upload and submit a real assignment file; grade it; verify that the learner sees feedback but cannot set their own grade. Complete a timed quiz with all supported question types and inspect the saved attempt.
7. Open a private PDF from two accounts and check the different email watermarks. Verify download policy and that original storage objects are not readable directly by students. Check that expired viewer copies are cleaned by the scheduler.
8. Reserve a demo slot twice concurrently. Exactly one request should succeed. Schedule recurring classes; verify join timing, attendance records and reminders. Send a signed Zoom recording event and confirm import/encoding/replay access.
9. Configure notification preferences, run the scheduler, inspect delivery records, trigger failures/retries and verify the configured email/WhatsApp providers actually deliver messages. Do not equate a queued job with delivery.
10. If AI is enabled, index a text-readable PDF, ask an answerable question and an out-of-scope question, verify source citations and fallback, test enrolment isolation, then remove the indexed file and verify removal.
11. Publish a student review only after approval. Update public branding, course pricing and SEO and verify the public pages on mobile/tablet/desktop.
12. Run local checks again, deploy to Vercel, set production secrets, configure your domain and HTTPS, and repeat the critical flows with production-approved settings before accepting students.

The isolated local Supabase runtime was configured and exercised. No paid-provider or cloud deployment configuration was performed. The checklist above requires your account access and credentials.
