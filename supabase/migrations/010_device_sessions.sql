create function public.register_device(p_user uuid,p_hash text,p_label text,p_limit integer default 2) returns uuid language plpgsql security definer set search_path=public as $$ declare result uuid; begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,1));
 if exists(select 1 from users where id=p_user and blocked) then raise exception 'Account access is paused'; end if;
 insert into device_sessions(user_id,token_hash,label) values(p_user,p_hash,left(p_label,120)) on conflict(token_hash) do update set last_seen=now() returning id into result;
 update device_sessions set revoked_at=now() where id in(select id from device_sessions where user_id=p_user and revoked_at is null order by last_seen desc,created_at desc offset least(greatest(p_limit,1),5)); return result;
end $$;
revoke all on function public.register_device(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.register_device(uuid,text,text,integer) to service_role;
-- Keep playback metadata and upload references in the private lesson record.
alter table public.lessons add column if not exists after_previous boolean not null default false;
create or replace function public.lesson_unlocked(lid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from lessons l where l.id=lid and (l.unlock_at is null or l.unlock_at<=now()) and (not l.after_previous or not exists(select 1 from lessons prev where prev.course_id=l.course_id and prev.position<l.position and not exists(select 1 from lesson_progress p where p.lesson_id=prev.id and p.user_id=auth.uid() and p.completed)))) $$;
drop policy protected_content on public.lesson_content;
create policy protected_content on public.lesson_content for select to authenticated using(exists(select 1 from lessons l where l.id=lesson_id and (l.preview or can_learn(l.course_id)) and lesson_unlocked(l.id)));
drop policy own_insert on lesson_progress;
drop policy progress_update on lesson_progress;
create policy own_insert on lesson_progress for insert to authenticated with check(user_id=auth.uid() and can_learn(course_id) and lesson_unlocked(lesson_id) and exists(select 1 from lessons l where l.id=lesson_id and l.course_id=lesson_progress.course_id));
create policy progress_update on lesson_progress for update to authenticated using(user_id=auth.uid() and can_learn(course_id)) with check(user_id=auth.uid() and can_learn(course_id) and lesson_unlocked(lesson_id) and exists(select 1 from lessons l where l.id=lesson_id and l.course_id=lesson_progress.course_id));
