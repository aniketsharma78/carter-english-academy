create function public.finish_refund(p_payment uuid,p_provider_id text,p_status text) returns void language plpgsql security definer set search_path=public as $$ declare p record; begin
 select * into p from payments where id=p_payment for update; if not found then raise exception 'Payment not found'; end if;
 if p_status not in ('submitted','processed','failed') then raise exception 'Invalid refund state'; end if;
 update refunds set provider_id=coalesce(p_provider_id,provider_id),status=p_status where payment_id=p_payment and status in ('pending','submitted','needs_review');
 if p_status='processed' then update payments set status='refunded' where id=p_payment; update enrollments set status='paused' where user_id=p.user_id and course_id=p.course_id;
 elsif p_status='submitted' and p.status<>'refunded' then update payments set status='refund_pending' where id=p_payment;
 elsif p_status='failed' and p.status='refund_pending' then update payments set status='paid' where id=p_payment; end if;
end $$;
revoke all on function public.finish_refund(uuid,text,text) from public,anon,authenticated;
grant execute on function public.finish_refund(uuid,text,text) to service_role;
