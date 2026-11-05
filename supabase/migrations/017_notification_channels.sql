drop function public.claim_notifications(integer);
create function public.claim_notifications(p_limit integer default 25,p_channels text[] default array['email','whatsapp']) returns setof public.notification_jobs language plpgsql security definer set search_path=public as $$ begin
 update notification_jobs set failed_at=now(),last_error=coalesce(last_error,'Delivery lease exhausted after worker interruptions') where sent_at is null and failed_at is null and attempts>=5 and (locked_until is null or locked_until<now());
 return query update notification_jobs j set claim_token=gen_random_uuid(),locked_until=now()+interval '10 minutes',attempts=j.attempts+1 from (select id from notification_jobs where sent_at is null and failed_at is null and scheduled_at<=now() and channel=any(p_channels) and (locked_until is null or locked_until<now()) and attempts<5 order by scheduled_at for update skip locked limit least(greatest(p_limit,1),50)) q where j.id=q.id returning j.*;
end $$;
revoke all on function public.claim_notifications(integer,text[]) from public,anon,authenticated;
grant execute on function public.claim_notifications(integer,text[]) to service_role;
