import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
grant usage on schema public,auth,storage to anon,authenticated,service_role;
grant select on auth.users to service_role;
alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated,service_role;
grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;`);
for (const file of (await readdir("supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()) {
  const sql = (await readFile(`supabase/migrations/${file}`, "utf8")).replace(
    "create extension if not exists pgcrypto;",
    "",
  );
  await db.exec(sql);
}
await db.exec(await readFile("supabase/seed.sql", "utf8"));
const student = "10000000-0000-4000-8000-000000000001",
  other = "10000000-0000-4000-8000-000000000002",
  admin = "10000000-0000-4000-8000-000000000003";
await db.exec(
  `insert into auth.users(id,email) values('${student}','student@example.com'),('${other}','other@example.com'),('${admin}','admin@example.com'); update public.users set role='admin' where id='${admin}'; insert into enrollments(user_id,course_id) values('${student}','ielts-masterclass');`,
);
const lessons = await db.query(
  "select id,preview from lessons where course_id='ielts-masterclass' order by position",
);
const preview = lessons.rows[0].id,
  paid = lessons.rows[1].id;
async function asUser(id, sql) {
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${id}';`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role; reset request.jwt.claim.sub;");
  }
}
assert.equal(
  (
    await asUser(
      other,
      `select * from lesson_content where lesson_id='${paid}'`,
    )
  ).rows.length,
  0,
  "Unpaid students cannot read paid lesson content",
);
assert.equal(
  (
    await asUser(
      student,
      `select * from lesson_content where lesson_id='${paid}'`,
    )
  ).rows.length,
  1,
  "Enrolled students can read paid content",
);
assert.equal(
  (
    await asUser(
      other,
      `select * from lesson_content where lesson_id='${preview}'`,
    )
  ).rows.length,
  1,
  "Authenticated learners can read free preview",
);
assert.equal(
  (await asUser(other, "select * from enrollments")).rows.length,
  0,
  "Students cannot see another learner enrolment",
);
assert.equal(
  (await asUser(student, "select * from answer_keys")).rows.length,
  0,
  "Answer keys stay private",
);
assert.equal(
  (
    await asUser(
      student,
      `update users set role='admin' where id='${student}' returning id`,
    )
  ).rows.length,
  0,
  "Students cannot elevate role",
);
await assert.rejects(
  () =>
    asUser(
      other,
      `insert into enrollments(user_id,course_id) values('${other}','ielts-masterclass')`,
    ),
  /row-level security/i,
  "Students cannot self-enrol",
);
await assert.rejects(
  () =>
    asUser(
      other,
      `insert into lesson_progress(user_id,lesson_id,course_id,completed) values('${other}','${paid}','ielts-masterclass',true)`,
    ),
  /row-level security/i,
  "Unpaid students cannot forge progress",
);
assert.ok(
  (await asUser(admin, "select * from courses")).rows.length >= 3,
  "Admin can manage courses",
);
await db.exec(
  `update lessons set unlock_at=now()+interval '1 day' where id='${paid}'`,
);
assert.equal(
  (
    await asUser(
      student,
      `select * from lesson_content where lesson_id='${paid}'`,
    )
  ).rows.length,
  0,
  "Drip lock applies to signed content access",
);
await db.exec(
  `select fulfil_payment('stripe','evt_demo_1','${other}','ielts-masterclass',8999,'inr'); select fulfil_payment('stripe','evt_demo_1','${other}','ielts-masterclass',8999,'inr');`,
);
assert.equal(
  (await db.query("select * from payments where provider_id='evt_demo_1'")).rows
    .length,
  1,
  "Webhook fulfilment is idempotent",
);
assert.equal(
  (await db.query(`select * from enrollments where user_id='${other}'`)).rows
    .length,
  1,
  "Verified payment creates an enrolment",
);
assert.equal(
  (
    await db.query(
      "select * from notification_jobs where kind='enrollment_welcome' and user_id='" +
        other +
        "'",
    )
  ).rows.length,
  1,
  "Webhook retry queues only one welcome",
);
const slot = (
  await db.query(
    "insert into demo_slots(starts_at) values(now()+interval '1 day') returning id",
  )
).rows[0].id;
await db.query(
  `select book_demo('${slot}','Alex','alex@example.com','+12025550123')`,
);
await assert.rejects(
  () =>
    db.query(
      `select book_demo('${slot}','Alex','alex@example.com','+12025550123')`,
    ),
  /Unavailable/,
  "A slot cannot be booked twice",
);
const assignment = (
  await db.query(
    "insert into assignments(course_id,title) values('ielts-masterclass','Practice essay') returning id",
  )
).rows[0].id;
await assert.rejects(
  () =>
    asUser(
      student,
      `insert into submissions(user_id,course_id,assignment_id,answer,grade) values('${student}','ielts-masterclass','${assignment}','My essay',100)`,
    ),
  /row-level security/i,
  "Students cannot assign their own grade",
);

// Operational behaviour: reminders, leases, rates, devices and billing.
await db.exec(
  `insert into live_sessions(course_id,title,starts_at,join_url) values('ielts-masterclass','Soon',now()+interval '5 minutes','https://meet.google.com/demo'); insert into assignments(course_id,title,due_at) values('ielts-masterclass','Due tomorrow',now()+interval '12 hours');`,
);
await db.query("select plan_notifications()");
assert.ok(
  (
    await db.query(
      "select * from notification_jobs where kind='class_reminder'",
    )
  ).rows.length > 0,
  "Class reminders are planned",
);
assert.ok(
  (
    await db.query(
      "select * from notification_jobs where kind='assignment_reminder'",
    )
  ).rows.length > 0,
  "Assignment reminders are planned",
);
const count = (
  await db.query("select count(*)::integer as n from notification_jobs")
).rows[0].n;
await db.query("select plan_notifications()");
assert.equal(
  (await db.query("select count(*)::integer as n from notification_jobs"))
    .rows[0].n,
  count,
  "Planning is idempotent",
);
const claimed = (await db.query("select * from claim_notifications(25)")).rows;
const nextClaims = (await db.query("select * from claim_notifications(25)"))
  .rows;
assert.equal(
  nextClaims.some((j) => claimed.some((p) => p.id === j.id)),
  false,
  "Leases prevent overlapping claims",
);
const job = claimed[0];
assert.ok(job);
assert.equal(
  (
    await db.query(
      `select finish_notification('${job.id}','00000000-0000-4000-8000-000000000000',true,null) as ok`,
    )
  ).rows[0].ok,
  false,
  "Stale worker cannot acknowledge a job",
);
assert.equal(
  (
    await db.query(
      `select finish_notification('${job.id}','${job.claim_token}',true,null) as ok`,
    )
  ).rows[0].ok,
  true,
  "Owning worker can acknowledge delivery",
);
assert.equal(
  (await db.query("select consume_limit('test-limit',2,60) as ok")).rows[0].ok,
  true,
);
assert.equal(
  (await db.query("select consume_limit('test-limit',2,60) as ok")).rows[0].ok,
  true,
);
assert.equal(
  (await db.query("select consume_limit('test-limit',2,60) as ok")).rows[0].ok,
  false,
  "Public actions are rate limited",
);
await db.query(
  `select register_device('${student}','hash-one','Browser one',1)`,
);
await db.query(
  `select register_device('${student}','hash-two','Browser two',1)`,
);
assert.equal(
  (
    await db.query(
      `select * from device_sessions where user_id='${student}' and revoked_at is null`,
    )
  ).rows.length,
  1,
  "Device limit revokes older sessions",
);
const first = (
  await db.query(
    `select prepare_installments('${other}','speak-with-confidence',3,100,'INR') as id`,
  )
).rows[0].id;
assert.equal(
  Number(
    (
      await db.query(
        `select sum(amount) as total from installments where user_id='${other}' and course_id='speak-with-confidence'`,
      )
    ).rows[0].total,
  ),
  100,
  "Instalments preserve the exact total",
);
const part = (await db.query(`select * from installments where id='${first}'`))
  .rows[0];
await db.query(
  `select fulfil_payment('stripe','installment-one','${other}','speak-with-confidence',${part.amount},'inr','${first}')`,
);
assert.equal(
  (await db.query(`select status from installments where id='${first}'`))
    .rows[0].status,
  "paid",
  "Verified payment settles the matching instalment",
);
await db.exec(
  `insert into live_sessions(course_id,title,starts_at,recording_id) values('ielts-masterclass','Replay',now(),'bunny:sample-video');`,
);
assert.equal(
  (await db.query("select * from lessons where title='Replay - Replay'")).rows
    .length,
  1,
  "Attached recordings become lessons",
);
await db.exec(`update users set blocked=true where id='${student}';`);
assert.equal(
  (
    await asUser(
      student,
      `select * from lesson_content where lesson_id='${paid}'`,
    )
  ).rows.length,
  0,
  "Blocked learners cannot read paid content",
);
await db.exec(`update users set blocked=false where id='${student}';`);

const payment = (
  await db.query("select * from payments where provider_id='installment-one'")
).rows[0];
await db.query(
  `insert into refunds(payment_id,amount,request_key) values('${payment.id}',${payment.amount},gen_random_uuid())`,
);
await db.query(
  `select finish_refund('${payment.id}','refund-test','submitted')`,
);
assert.equal(
  (await db.query(`select status from payments where id='${payment.id}'`))
    .rows[0].status,
  "refund_pending",
  "Refund submission is distinct from provider settlement",
);
await db.query(
  `select finish_refund('${payment.id}','refund-test','processed')`,
);
await db.query(
  `select fulfil_payment('stripe','installment-one','${other}','speak-with-confidence',${payment.amount},'INR','${first}')`,
);
assert.equal(
  (await db.query(`select status from payments where id='${payment.id}'`))
    .rows[0].status,
  "refunded",
  "A webhook replay cannot undo a refund",
);
assert.equal(
  (
    await db.query(
      `select status from enrollments where user_id='${other}' and course_id='speak-with-confidence'`,
    )
  ).rows[0].status,
  "paused",
  "Confirmed refund pauses access",
);
await asUser(
  admin,
  `select assign_assistant('${other}',array['ielts-masterclass'])`,
);
assert.equal(
  (await asUser(other, "select can_manage('ielts-masterclass') as allowed"))
    .rows[0].allowed,
  true,
  "Assistant can manage an assigned course",
);
assert.equal(
  (await asUser(other, "select can_manage('speak-with-confidence') as allowed"))
    .rows[0].allowed,
  false,
  "Assistant cannot manage another course",
);
const unassigned = (
  await db.query(
    "select id from lessons where course_id='speak-with-confidence' limit 1",
  )
).rows[0].id;
assert.equal(
  (
    await asUser(
      other,
      `update lesson_content set content='{}' where lesson_id='${unassigned}' returning lesson_id`,
    )
  ).rows.length,
  0,
  "Assistant cannot edit unassigned lesson content",
);
const before = (
  await db.query("select count(*)::integer as n from live_sessions")
).rows[0].n;
await asUser(
  admin,
  `select create_class_series('ielts-masterclass',null,'Weekly practice',now()+interval '4 days','https://meet.google.com/demo',3,'Asia/Kolkata')`,
);
assert.equal(
  (await db.query("select count(*)::integer as n from live_sessions")).rows[0]
    .n,
  before + 3,
  "Recurring sessions are created atomically",
);
console.log(
  "PASS: migrations and seed; paid content, own data, role escalation, answer keys, progress, drip locks, idempotent payments, enrolment fulfilment, welcome deduplication, and booking exclusion.",
);
await db.close();
