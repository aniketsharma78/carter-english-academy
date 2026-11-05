create unique index one_refund_in_progress on refunds(payment_id) where status in ('pending','needs_review','processed','submitted');
create unique index unique_attendance on attendance(user_id,session_id);
