-- Chợ Tốt Macao V17: nhắn tin thẳng từ trang cá nhân, không cần tin đăng.
-- Chạy SAU 20261223040000_v17_follow_notices.sql. Chỉ THÊM một chỉ mục và một hàm; không đổi bảng, cột, RLS hay hàm cũ, không động đến dữ liệu.
-- Hoàn tác: drop function public.start_direct_conversation(uuid); drop index public.conversations_one_direct; alter table public.conversations drop column seller_opened;
begin;

-- Cuộc nhắn thẳng = không có tin đăng và không có tên tin. Cuộc trò chuyện về một tin đã xóa vẫn giữ tên tin nên không bị lẫn.
-- Hai người chỉ có một cuộc nhắn thẳng, ai bấm trước cũng vậy.
create unique index conversations_one_direct on public.conversations (least(buyer_id, seller_id), greatest(buyer_id, seller_id))
  where listing_id is null and listing_title = '';

-- Người ở vai "seller" cũng đã tự mở khung chat, nên được thấy và được gửi trước dù chưa có tin nào.
alter table public.conversations add column seller_opened boolean not null default false;

create function public.start_direct_conversation(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid; v_buyer uuid; v_last timestamptz;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_user = v_me then raise exception 'Không nhắn cho chính mình' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0)); -- đếm và ghi không bị chen ngang
  select id, buyer_id, last_message_at into v_id, v_buyer, v_last from public.conversations
    where listing_id is null and listing_title = '' and least(buyer_id, seller_id) = least(v_me, p_user) and greatest(buyer_id, seller_id) = greatest(v_me, p_user);
  if v_last is not null or v_buyer = v_me then return v_id; end if; -- đã nhắn với nhau thì mở lại được, kể cả khi người kia vừa ẩn hồ sơ
  if not private.is_public_profile(p_user) then raise exception 'Không tìm thấy người này' using errcode = 'P0002'; end if;
  if private.is_blocked(v_me, p_user) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
  if v_id is not null then
    update public.conversations set seller_opened = true where id = v_id; -- người kia từng mở nhưng chưa gửi gì
    return v_id;
  end if;
  if (select count(*) from public.conversations where buyer_id = v_me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Mở quá nhiều cuộc trò chuyện' using errcode = 'PT429';
  end if;
  insert into public.conversations (buyer_id, seller_id) values (v_me, p_user) on conflict do nothing returning id into v_id;
  if v_id is null then -- hai người bấm cùng lúc
    select id into v_id from public.conversations
      where listing_id is null and listing_title = '' and least(buyer_id, seller_id) = least(v_me, p_user) and greatest(buyer_id, seller_id) = greatest(v_me, p_user);
    update public.conversations set seller_opened = true where id = v_id and seller_id = v_me;
  end if;
  return v_id;
end $$;

revoke execute on function public.start_direct_conversation(uuid) from public, anon, authenticated;
grant execute on function public.start_direct_conversation(uuid) to authenticated;

commit;
