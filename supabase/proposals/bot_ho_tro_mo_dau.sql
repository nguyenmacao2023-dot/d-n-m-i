-- Nhắn cho quản trị viên thì không phải chờ chấp nhận: khách cần hỗ trợ gõ liền mấy tin ngắn, tin thứ ba không bị chặn "Đã gửi đủ 2 tin mở đầu".
-- Chỉ áp dụng cho cặp MỚI mà người NHẬN là quản trị viên. Quản trị viên nhắn trước cho người khác, và hai thành viên với nhau: luật cũ giữ nguyên.
-- Chặn (block) và giới hạn 20 tin mỗi phút, 1.000 tin mỗi ngày trong send_message vẫn còn. Không sửa send_message.
-- Hoàn tác: bot_ho_tro_mo_dau_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh
begin;
create function private.open_to_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and exists (select 1 from public.user_roles r where r.role = 'admin' and r.user_id = case when new.requester_id = new.low then new.high else new.low end) then
    new.status := 'accepted';
    new.decided_at := now();
  end if;
  return new;
end $$;
revoke execute on function private.open_to_admin() from public, anon, authenticated;
create trigger chat_pairs_open_to_admin before insert on private.chat_pairs for each row execute function private.open_to_admin();
commit;
