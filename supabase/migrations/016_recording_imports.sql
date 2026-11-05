alter table public.live_sessions add column if not exists external_meeting_id text;
create table public.recording_imports(id text primary key,session_id uuid references public.live_sessions,download_url text not null,download_token text,status text not null default 'pending',provider_video_id text,attempts integer not null default 0,claim_token uuid,locked_until timestamptz,last_error text,created_at timestamptz default now());
alter table public.recording_imports enable row level security;
create policy admin_all on recording_imports for all to authenticated using(is_admin()) with check(is_admin());
create function public.claim_recordings() returns setof public.recording_imports language sql security definer set search_path=public as $$ update recording_imports j set claim_token=gen_random_uuid(),locked_until=now()+interval '10 minutes',attempts=attempts+1 from(select id from recording_imports where status='pending' and attempts<5 and (locked_until is null or locked_until<now()) order by created_at for update skip locked limit 3) q where j.id=q.id returning j.* $$;
revoke all on function public.claim_recordings() from public,anon,authenticated;
grant execute on function public.claim_recordings() to service_role;
-- Enforce course ownership for all private curriculum references.
create unique index lessons_course_identity on lessons(id,course_id);
alter table lesson_content add constraint content_course_matches_lesson foreign key(lesson_id,course_id) references lessons(id,course_id);
create unique index quizzes_course_identity on quizzes(id,course_id);
alter table questions add constraint questions_course_matches_quiz foreign key(quiz_id,course_id) references quizzes(id,course_id);
