-- Hoàn tác badge_reset.sql: trả lại hàm ở 20261222235000_v17_stores.sql (chỉ đổi tên mới mất dấu xác minh).
-- Không mất dữ liệu. Quán đã mất dấu trong lúc bản vá chạy thì KHÔNG tự có lại: quản trị viên cấp lại bằng tay.
begin;
create or replace function private.guard_store() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and private.is_admin()) then return new; end if; -- việc do máy chủ, Dashboard hoặc quản trị viên làm
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('store:' || new.owner_id::text)); -- hai yêu cầu cùng lúc không vượt được mức
    if (select count(*) from public.stores where owner_id = new.owner_id) >= 3 then raise exception 'Đã đủ số cửa hàng' using errcode = 'CB002'; end if;
  elsif new.name is distinct from old.name then new.is_verified := false; end if;
  return new;
end $$;
commit;
