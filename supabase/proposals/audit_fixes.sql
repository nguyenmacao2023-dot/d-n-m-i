-- Sửa lỗi tìm thấy khi tổng kiểm tra ngày 24/12/2026. ĐÃ áp dụng vào CHỢ MACAO ngày 24/12/2026 (v17_audit_fixes). Không chạy lại, không hoàn tác nếu chủ dự án chưa duyệt riêng.
-- Chạy SAU 20261224040000_v17_calls.sql. Không xóa dữ liệu. Hoàn tác: audit_fixes_rollback.sql.
begin;

-- 1. Gọi thoại: dòng ghi cuộc gọi dùng mã do người gọi chọn làm client_id. Ai gửi trước một tin mang đúng mã đó thì cuộc gọi không đóng được,
--    và vì mọi lệnh gọi đều dọn cuộc gọi cũ trước, cả chợ không gọi được nữa. client_id nay do máy chủ tạo; call_id (duy nhất) vẫn chặn ghi trùng.
create or replace function private.close_call(p_call uuid, p_seen boolean, p_at timestamptz default clock_timestamp()) returns void
language plpgsql security definer set search_path = '' as $$
declare k private.calls;
begin
  select * into k from private.calls where id = p_call and status <> 'ended' for update;
  if k.id is null then return; end if;
  update private.calls set status = 'ended', ended_at = p_at, offer = null, answer = null where id = k.id;
  insert into public.messages (conversation_id, sender_id, body, client_id, call_id, media_kind, media_seconds, read_at, created_at)
    values (k.conversation_id, k.caller_id, '', gen_random_uuid(), k.id, 'call', case when k.answered_at is null then 0 else least(86400, greatest(1, extract(epoch from p_at - k.answered_at)::int)) end, case when p_seen then now() end, clock_timestamp());
  update public.conversations set last_message_at = clock_timestamp(), updated_at = clock_timestamp() where id = k.conversation_id;
  perform private.ping_call(k.caller_id, k.id, k.conversation_id);
  perform private.ping_call(k.callee_id, k.id, k.conversation_id);
  perform private.ping(k.caller_id, 'message', k.conversation_id);
  perform private.ping(k.callee_id, 'message', k.conversation_id);
end $$;

-- 2. Cửa hàng đang bị ẩn không nhận thêm tin. Tin đã gắn sẵn vẫn sửa được, vì store_id không đổi.
create function private.guard_listing_store() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.stores where id = new.store_id and is_hidden) then raise exception 'Cửa hàng đang bị ẩn' using errcode = '42501'; end if;
  return new;
end $$;
revoke execute on function private.guard_listing_store() from public, anon, authenticated;
create trigger listing_store_visible before insert on public.listings for each row when (new.store_id is not null) execute function private.guard_listing_store();
create trigger listing_store_visible_change before update of store_id on public.listings for each row when (new.store_id is not null and new.store_id is distinct from old.store_id) execute function private.guard_listing_store();

-- 3. Bỏ ẩn cửa hàng chỉ hiện lại những tin bị ẩn theo cửa hàng, không hiện lại tin bị ẩn vì chính nó vi phạm.
alter table public.listings add column hidden_by_store boolean not null default false;
update public.listings l set hidden_by_store = true from public.stores s where s.id = l.store_id and s.is_hidden and l.is_hidden;
create or replace function public.moderate_content(p_type text, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_status public.content_status := case when p_hidden then 'hidden' else 'published' end;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  case p_type
    when 'post' then update public.posts set status = v_status where id = p_id and post_type = 'community' and status <> 'deleted';
    when 'comment' then update public.post_comments set status = v_status where id = p_id and status <> 'deleted';
    when 'listing' then update public.listings set is_hidden = p_hidden, hidden_by_store = false where id = p_id;
    when 'store' then
      if p_hidden then update public.listings set is_hidden = true, hidden_by_store = true where store_id = p_id and not is_hidden;
      else update public.listings set is_hidden = false, hidden_by_store = false where store_id = p_id and hidden_by_store; end if;
      update public.stores set is_hidden = p_hidden where id = p_id;
    when 'avatar' then update public.profiles set avatar_url = null where id = p_id and p_hidden;
    when 'place' then update public.places set is_hidden = p_hidden where id = p_id and status = 'approved';
    else raise exception 'Loại nội dung không hợp lệ' using errcode = '22023';
  end case;
  if not found then raise exception 'Không tìm thấy nội dung' using errcode = 'P0002'; end if;
end $$;

-- 4. 'NaN' lọt qua phép kiểm tra price >= 0 và đứng đầu khi xếp giá giảm dần.
alter table public.listings add constraint listing_price_is_number check (price <> 'NaN' and price_max is distinct from 'NaN');
commit;
