-- Bản viết sẵn cho tin đăng nhanh (Claude chạy theo lịch ghi vào): chạy sau quick_posts_source.sql.
alter table public.quick_posts add column draft jsonb check (draft is null or (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 20000));

create function public.save_quick_draft(p_id uuid, p_draft jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  update public.quick_posts set draft = p_draft where id = p_id;
end $$;
revoke execute on function public.save_quick_draft(uuid, jsonb) from public, anon;
grant execute on function public.save_quick_draft(uuid, jsonb) to authenticated;
