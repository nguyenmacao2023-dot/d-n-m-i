-- Hoàn tác audit_fixes.sql. Không mất tin nào, nhưng các lỗi đã sửa sẽ quay lại.
begin;
alter table public.listings drop constraint listing_price_is_number;
create or replace function public.moderate_content(p_type text, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_status public.content_status := case when p_hidden then 'hidden' else 'published' end;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  case p_type
    when 'post' then update public.posts set status = v_status where id = p_id and post_type = 'community' and status <> 'deleted';
    when 'comment' then update public.post_comments set status = v_status where id = p_id and status <> 'deleted';
    when 'listing' then update public.listings set is_hidden = p_hidden where id = p_id;
    when 'store' then
      update public.listings set is_hidden = p_hidden where store_id = p_id; -- tin của cửa hàng ẩn và hiện theo cửa hàng
      update public.stores set is_hidden = p_hidden where id = p_id;
    when 'avatar' then update public.profiles set avatar_url = null where id = p_id and p_hidden;
    when 'place' then update public.places set is_hidden = p_hidden where id = p_id and status = 'approved';
    else raise exception 'Loại nội dung không hợp lệ' using errcode = '22023';
  end case;
  if not found then raise exception 'Không tìm thấy nội dung' using errcode = 'P0002'; end if;
end $$;
drop trigger listing_store_visible_change on public.listings;
drop trigger listing_store_visible on public.listings;
drop function private.guard_listing_store();
alter table public.listings drop column hidden_by_store;
create or replace function private.close_call(p_call uuid, p_seen boolean, p_at timestamptz default clock_timestamp()) returns void
language plpgsql security definer set search_path = '' as $$
declare k private.calls;
begin
  select * into k from private.calls where id = p_call and status <> 'ended' for update;
  if k.id is null then return; end if;
  update private.calls set status = 'ended', ended_at = p_at, offer = null, answer = null where id = k.id;
  insert into public.messages (conversation_id, sender_id, body, client_id, call_id, media_kind, media_seconds, read_at, created_at)
    values (k.conversation_id, k.caller_id, '', k.id, k.id, 'call', case when k.answered_at is null then 0 else least(86400, greatest(1, extract(epoch from p_at - k.answered_at)::int)) end, case when p_seen then now() end, clock_timestamp());
  update public.conversations set last_message_at = clock_timestamp(), updated_at = clock_timestamp() where id = k.conversation_id;
  perform private.ping_call(k.caller_id, k.id, k.conversation_id);
  perform private.ping_call(k.callee_id, k.id, k.conversation_id);
  perform private.ping(k.caller_id, 'message', k.conversation_id);
  perform private.ping(k.callee_id, 'message', k.conversation_id);
end $$;
commit;
