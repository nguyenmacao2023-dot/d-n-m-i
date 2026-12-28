-- Hoàn tác near_say_safe.sql: trả lại near_say của quanh_day.sql.
begin;
create or replace function public.near_say(p_id uuid, p_kind text, p_body text default '', p_image text default '', p_zone text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); n private.near; v_body text := btrim(coalesce(p_body, ''));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select * into n from private.near where id = p_id;
  if n.id is null or not private.near_sees(v_me, n) then raise exception 'Lượt chia sẻ đã tắt' using errcode = 'P0002'; end if;
  if (p_kind = 'note') <> (n.user_id = v_me) and p_kind in ('note', 'join', 'like') then raise exception 'Không hợp lệ' using errcode = '42501'; end if;
  if p_kind in ('join', 'like') then
    delete from private.near_talk where near_id = p_id and user_id = v_me and kind = p_kind; if found then return; end if;
  elsif v_body = '' and coalesce(p_image, '') = '' then raise exception 'Chưa có nội dung' using errcode = '22023'; end if;
  perform private.near_check(v_body); perform private.count_action('near-say', 60, 3600);
  if p_kind <> 'note' and p_image <> '' then raise exception 'Chỉ chủ lượt chia sẻ gửi ảnh' using errcode = '42501'; end if;
  if coalesce(p_image, '') <> '' and p_image !~ ('^' || v_me || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$') then raise exception 'Ảnh không hợp lệ' using errcode = '42501'; end if;
  if public.cat_on('land') and private.near_bad(v_body) then
    if p_kind = 'reply' then raise exception 'Lời nhắn không phù hợp' using errcode = 'CB022'; end if;
    update private.near set held = 'words' where id = p_id; perform private.office_tell('office_land');
  end if;
  insert into private.near_talk (near_id, user_id, kind, body, image, zone) values (p_id, v_me, p_kind, v_body, coalesce(p_image, ''), left(coalesce(p_zone, ''), 60));
  if p_kind = 'note' and not n.is_fine then update private.near set is_read = false where id = p_id; perform private.office_wake('near'); end if;
end $$;
commit;
