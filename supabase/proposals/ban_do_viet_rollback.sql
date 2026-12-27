-- Hoàn tác ban_do_viet.sql. Nơi thuộc loại mới chuyển về loại cũ gần nhất; ảnh, lời mách mất. Hoàn tác quanh_day.sql trước.
begin;
drop function public.suggest_spot(uuid, jsonb), public.my_spots(), public.admin_spots(), public.review_spot(uuid, text, text, jsonb), public.add_tip(uuid, text, text, text), public.tips_of(text), public.drop_tip(uuid), public.show_tip(uuid);
create or replace function private.office_more() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cats', (select jsonb_object_agg(desk, jsonb_build_object('on', is_on, 'every', every)) from private.cats),
    'press', (select count(*) from private.press_log where post_id is not null and at >= date_trunc('day', now() at time zone 'Asia/Macau') at time zone 'Asia/Macau'), 'press_at', (select max(at) from private.press_log where post_id is not null)) $$;
drop table public.place_tips;
alter table public.places drop column photo, drop column ask, drop column seen_at, drop constraint places_kind_check, drop constraint places_address_check;
revoke select (decided_at) on public.places from anon, authenticated;
update public.places set address = 'Macao' where char_length(btrim(address)) < 3;
update public.places set kind = case kind when 'rau-thit' then 'cho-viet' when 'do-san' then 'quan-an' else 'dich-vu' end where kind in ('rau-thit', 'do-san', 'lam-dep', 'sua-chua', 'gui-do');
alter table public.places add constraint places_kind_check check (kind in ('quan-an', 'cho-viet', 'cua-hang', 'dich-vu', 'cong-dong')), add constraint places_address_check check (char_length(btrim(address)) between 3 and 200);
commit;
