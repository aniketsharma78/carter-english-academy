drop policy protected_content on public.lesson_content;
create policy protected_content on public.lesson_content for select to authenticated using(exists(select 1 from public.lessons l where l.id=lesson_id and (l.preview or public.can_learn(l.course_id)) and (l.unlock_at is null or l.unlock_at<=now())));
create policy enrolled_material_files on storage.objects for select to authenticated using(bucket_id='course-materials' and public.can_learn((storage.foldername(name))[1]));
create policy published_announcements on public.announcements for select to authenticated using(course_id is null);
