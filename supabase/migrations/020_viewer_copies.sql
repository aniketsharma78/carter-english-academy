create table public.viewer_copies(cache_key text primary key,user_id uuid references public.users on delete cascade,path text not null,expires_at timestamptz not null);
alter table public.viewer_copies enable row level security;
create policy admin_all on viewer_copies for all to authenticated using(is_admin()) with check(is_admin());
update storage.buckets set file_size_limit=33554432 where id='course-materials';
