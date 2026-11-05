# Carter English Academy

Online teaching platform for **Dr. Emily Carter**, located at `D:\Projects\carter-english-academy`.

The repository includes a browser-local demo and a Supabase-backed application. Names, qualifications, prices, statistics, testimonials and stock portraits are editable demonstration content.

## Run

Use Node.js 22 or newer (verified with Node 24).

```powershell
cd D:\Projects\carter-english-academy
npm install
npm run backend:start
npm run dev
```

Keep Docker Desktop running for the local backend. Open http://127.0.0.1:3000. This workspace now has an isolated local Supabase project on ports 55321-55324, applied migrations, real development accounts, and a private study PDF. Login details are in ignored `LOCAL-ACCOUNTS.private.md`; API keys and passwords are in ignored `.env.local`. On a fresh checkout without service configuration, `/student` and `/admin` are explicitly labelled local demos and require no passwords. Demo changes stay in that browser and never charge money or send messages.

```powershell
npm run doctor
```

The configuration checker prints missing variable names, never secret values. **The local database/auth/storage stack and development accounts were provisioned and tested. Paid-provider credentials were not supplied: external payment, messaging, video/AI services and cloud deployment remain unconfigured and unverified.**

## Implemented

| Area | Application behaviour |
| --- | --- |
| Public site | Animated responsive marketing pages, course filters, database-backed published courses and curricula, previews, live booking availability, contact enquiries, PDF resource capture, approved reviews, editable branding and SEO, sitemap and Open Graph image. |
| Teacher editing | Labelled visual forms for course details, pricing, lesson notes, chapters, quiz choices/answer keys, batch schedules, site settings and branding. Structured fields no longer require editing JSON. Drag-and-drop and keyboard controls save course/module ordering. |
| Learning | Enrolled-course access, protected text/video lessons, persistent completion, resume position, chapters, native provider speed/caption controls and auto-next. Date and previous-lesson drip rules are enforced in the database. |
| Files | Direct signed storage uploads, private assignment attachments, in-app PDF/image viewing, learner-email PDF watermarks, configurable downloads, expiring viewer URLs and scheduled copy cleanup. Larger uploads and viewer files avoid passing their entire payload through Vercel functions. |
| Classes | Time-zone-aware weekly series, course/batch schedules, server-checked join windows, join-based attendance records, and automatic replay lessons when recordings are attached. Signed Zoom webhooks queue recording imports into Bunny or Mux. |
| Assessment | Text/file submissions, teacher grades and feedback, timed MCQ/multi-select/fill quizzes, server-side grading, explanations and attempt history. |
| Communication | Learner doubts and teacher replies, announcements, student reviews awaiting approval, persistent email/WhatsApp preferences and delivery status/retry views. |
| Billing | INR and configured USD pricing, server-validated coupons, course bundles, one-time checkout, monthly instalments, subscriptions, Stripe billing portal, Razorpay cancellation, verified fulfilment, full refunds and downloadable payment receipts. |
| Accounts | Supabase sign-up/password login, confirmation/recovery callback, password updates, CSV learner imports, manual enrolment/access changes, blocked accounts, scoped assistant teachers and configurable concurrent-device limits. |
| Certificates | Completion checked on the server, downloadable PDF certificates and public verification URLs. |
| Automations | Welcome, booking confirmation/reminders, 24-hour/15-minute class reminders, assignment-due alerts, new-material/announcement notices, fee reminders, configurable overdue-access pause, abandoned checkout reminders and weekly summaries. Leases, deduplication, bounded retries and Resend idempotency keys protect job processing. |
| Optional study helper | Teacher-controlled toggle, explicit indexing of uploaded notes into a course-specific OpenAI vector store, source-cited Responses API answers, enrolment checks, rate limiting and an ask-the-teacher fallback. Indexed files can be removed. |

The student/admin demo remains a lightweight local preview. Advanced service-backed controls appear in live mode after Supabase is configured. A successful local demo is not evidence that a payment, email, recording import or AI request was executed against a provider.

## Enable live mode

1. Copy `.env.example` to `.env.local`. Add the Supabase URL, anon key, service-role key and canonical app URL. Keep service-role and provider keys server-side.
2. Apply **all SQL files in `supabase/migrations/` in numeric order** to a new Supabase database. On an existing installation, apply only migrations not already applied. The Supabase CLI can track this with `supabase db push` after you link your project.
3. Run `supabase/seed.sql` once on an empty database for the three demonstration courses and learning content. Do not rerun the fresh-database seed against production data.
4. Configure Supabase email/password authentication and approved callback URLs. Set separate strong `DEMO_ADMIN_PASSWORD` and `DEMO_STUDENT_PASSWORD` values for development accounts, then run:

```powershell
node --env-file=.env.local scripts/seed-users.mjs
node --env-file=.env.local scripts/seed-assets.mjs
```

The development account emails are `teacher@example.com` and `student@example.com`; for this workspace their generated passwords are recorded in `LOCAL-ACCOUNTS.private.md`. Cloud setup uses the password values **you supply**. No shared default password is committed. The scripts create accounts and upload a real private study PDF only when valid Supabase credentials are available. `npm run backend:start` bootstraps the isolated local stack and performs these steps automatically; it preserves data on subsequent starts. Use deliverable email addresses for actual learners.

5. Open `/login` and sign in. Public branding and published courses now load from Supabase; the protected portals use real database queries and writes. Live database failures do not silently fall back to demo content.
6. Replace demonstration names, copy, outcomes, prices, portraits and reviews. Set real course availability and meeting URLs in the teacher workspace.

See [SETUP.md](./SETUP.md) for provider setup and the staging acceptance checklist.

## Free database and Vercel deployment

Use the Supabase Free plan for the hosted database and Vercel's free Hobby plan for an initial preview or small personal project. Create a new Supabase project, then run the following from this repository after logging in to the Supabase CLI and linking that project:

```powershell
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

In the Supabase dashboard, copy the project URL, publishable/anon key, and service-role key. Add them to Vercel as environment variables for Production, Preview and Development: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, and a strong `CRON_SECRET`. Do not add local Docker values or `.env.local` to Vercel.

Set `NEXT_PUBLIC_APP_URL` to the final Vercel URL first, then your custom domain when it is ready. In Supabase Authentication, set that URL as the Site URL and add `https://YOUR-VERCEL-DOMAIN/auth/callback` to Redirect URLs. Deploy by importing this folder into Vercel or pushing it to a Git repository connected to Vercel.

Supabase Free is suitable for starting out, but its resource limits and project-pausing rules mean you should monitor it before accepting significant learner traffic. Vercel Hobby also has usage and commercial-use limits; choose a paid plan before relying on it for a commercial academy.

## Validation

```powershell
npm run typecheck
npm run test:unit
npm run test:db
npm test
npm run test:live
npm run build
```

- Unit tests cover visual editing, billing arithmetic, CSV parsing/export safety, origin validation, source-grounded AI response handling, public-setting sanitisation and webhook signatures.
- Database tests apply every migration and seed to PGlite, with Supabase auth/storage schemas simulated. They exercise RLS, unpaid access, private answer keys, role/grade escalation, drip locks, idempotent fulfilment, refund replays, instalment totals, reminder planning/leases, rate limits, device limits, assistant scopes, recordings and recurring classes. PGlite supplies UUID generation, so the pgcrypto extension declaration is omitted only in this embedded test.
- Playwright checks 29 public/student/teacher routes at **375, 768 and 1440 pixels**, runtime errors and overflow, plus booking, filtering, completion, quiz and doubt/reply workflows in demo mode.
- `npm run test:live` uses the isolated local Supabase project and a separate app port/cache. It verifies genuine login, visual teacher editing, persistent progress, paid-content denial, quizzes, watermarked storage files, cross-account replies, device revocation and invitation callbacks. These tests are guarded against mutating cloud projects.
- Hosted Supabase and paid-provider end-to-end tests still require configured accounts and sandbox credentials. Payment receipts, live delivery and video playback are not claimed as externally verified.

Desktop/mobile screenshots are in `artifacts/`. With the local server running, refresh them using `node scripts/screenshots.mjs`.

## Operational scope

- Refund controls issue full refunds. Partial refunds need reconciliation in the payment provider dashboard and are not represented as a completed full refund.
- Instalments are institute-managed monthly payments, not a bank-financed EMI product. Configure pricing and cancellation/refund terms for your business.
- PDFs labelled payment receipts confirm payment; they are not automatically compliant tax invoices. Certificates recognise course completion and are not accredited qualifications.
- Attendance records indicate that a learner used the join action; they do not prove attendance duration inside Zoom or Google Meet.
- The class-recording webhook integration targets Zoom. Google Meet links work; automated Meet recording import requires a separate Google Workspace integration. Jitsi embedding and a leaderboard remain optional extensions.
- Native video captions must be supplied/configured in the video provider. Watermarks, hidden download controls and right-click restrictions cannot prevent screen recording. Configure the provider's origin/direct-access/token protections before launch.
- Admin snapshot queries currently return at most 500 records per table. Add server pagination/reporting before operating beyond that scale; do not treat truncated snapshots as complete accounting reports.
- AI source/citation checks reduce unsupported answers but do not guarantee correctness. Teachers should review learning guidance. `store: false` applies to Responses requests; indexed files/vector stores remain at the provider until removed. Indexing is an explicit teacher action and can incur provider charges.
- Reminder processing provides durable retries, not a universal exactly-once guarantee across every provider. Resend keys deduplicate retries within its retention window; WhatsApp and recording imports still require operational reconciliation after uncertain provider responses.
- Nano Banana Pro, Veo and Meshy were unavailable in this session. Existing visuals use CSS 3D artwork, Framer Motion and illustrative stock portraits; no output from those named generation services is claimed.

## Source layout

```text
app/[[...slug]]/       Public and portal route entry + metadata
app/api/              Auth, learning, storage, billing, notifications and integrations
app/auth/             Confirmation/recovery callback
components/           Public site, portals, visual editor and learning controls
components/ui/        Local Radix/shadcn-style primitives
lib/                  Server clients, authorisation, pricing, PDFs and adapters
supabase/migrations/  Schema, RLS and transactional operations
supabase/seed.sql     Fresh-database demonstration content
scripts/              Account/assets setup, configuration checks and DB tests
tests/                Browser, component and logic checks
```

Integration references: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side), [Bunny TUS uploads](https://bunny.net/docs/stream/tus-resumable-uploads), [Mux uploads](https://www.mux.com/docs/guides/upload-files-directly), [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys), [OpenAI file search](https://developers.openai.com/api/docs/guides/tools-file-search).

Stop only this project while preserving its data with `npx supabase stop --project-id carter-english-academy`. Other projects use separate containers and ports.
