create function public.public_course_stats() returns table(course_id text,lessons bigint,students bigint,rating numeric) language sql stable security definer set search_path=public as $$ select c.id,(select count(*) from lessons l where l.course_id=c.id),(select count(*) from enrollments e where e.course_id=c.id),(select round(avg(r.rating)::numeric,1) from reviews r where r.course_id=c.id and r.approved) from courses c where c.published $$;
revoke all on function public.public_course_stats() from public;
grant execute on function public.public_course_stats() to anon,authenticated,service_role;
create index reviews_course_approved on reviews(course_id) where approved;
