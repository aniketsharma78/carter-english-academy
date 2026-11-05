drop policy own_insert on public.submissions;
create policy own_insert on public.submissions for insert to authenticated with check(user_id=auth.uid() and public.can_learn(course_id) and grade is null and feedback is null and exists(select 1 from public.assignments a where a.id=assignment_id and a.course_id=submissions.course_id) and (storage_path is null or storage_path like auth.uid()::text||'/%'));
drop policy own_insert on public.lesson_progress;
drop policy progress_update on public.lesson_progress;
create policy own_insert on public.lesson_progress for insert to authenticated with check(user_id=auth.uid() and public.can_learn(course_id) and exists(select 1 from public.lessons l where l.id=lesson_id and l.course_id=lesson_progress.course_id and (l.unlock_at is null or l.unlock_at<=now())));
create policy progress_update on public.lesson_progress for update to authenticated using(user_id=auth.uid() and public.can_learn(course_id)) with check(user_id=auth.uid() and public.can_learn(course_id) and exists(select 1 from public.lessons l where l.id=lesson_id and l.course_id=lesson_progress.course_id and (l.unlock_at is null or l.unlock_at<=now())));
