create table public.course_knowledge(course_id text primary key references public.courses on delete cascade,vector_store_id text,claim_token uuid,locked_until timestamptz);
create table public.material_knowledge(material_id uuid primary key references public.materials on delete cascade,course_id text references public.courses,file_id text,storage_path text,status text not null default 'processing');
alter table public.course_knowledge enable row level security;
alter table public.material_knowledge enable row level security;
create policy admin_all on course_knowledge for all to authenticated using(is_admin()) with check(is_admin());
create policy admin_all on material_knowledge for all to authenticated using(is_admin()) with check(is_admin());
create function public.claim_knowledge(p_course text,p_token uuid) returns boolean language plpgsql security definer set search_path=public as $$ begin insert into course_knowledge(course_id) values(p_course) on conflict do nothing; update course_knowledge set claim_token=p_token,locked_until=now()+interval '5 minutes' where course_id=p_course and (locked_until is null or locked_until<now()); return found; end $$;
revoke all on function public.claim_knowledge(text,uuid) from public,anon,authenticated;
grant execute on function public.claim_knowledge(text,uuid) to service_role;
