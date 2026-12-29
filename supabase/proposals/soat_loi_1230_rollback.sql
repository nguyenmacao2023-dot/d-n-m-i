-- Hoàn tác soat_loi_1230.sql: năm hàm trở lại y như bản trước. Ảnh đã xếp vào thùng rác vẫn được xóa; dấu băm đã dọn không trở lại.
-- Sau khi chạy, hàm van-phong bản mới vẫn dùng được (không thấy mark thì không gọi near_brain_done).
begin;
drop policy "place photos cannot be swapped" on storage.objects;
drop function private.is_photo_locked(text);
drop function public.dismiss_visit_request(uuid);

create or replace function private.near_sweep() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.near where ends_at <= now();
  delete from private.near_reports where created_at < now() - interval '30 days';
  if exists (select 1 from private.near_trash) and public.account_throttle('near:sweep', 1, 240) then perform private.office_wake('sweep'); end if;
end $$;
create or replace function public.near_brain_next(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not private.office_key(p_key) then return null; end if;
  if not public.cat_on('land') then return '[]'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'text', x.words)), '[]') into v from (select n.id, left(n.body || coalesce((select string_agg(E'\n' || t.body, '' order by t.created_at) from private.near_talk t where t.near_id = n.id and t.kind = 'note'), ''), 1500) as words
    from private.near n where not n.is_read and n.held = '' and not n.is_fine and n.ends_at > now() order by n.created_at limit 5) x;
  if v = '[]' or not public.account_throttle('van-phong:near', 300, 86400) then return '[]'; end if;
  update private.near set is_read = true where id in (select (x->>'id')::uuid from jsonb_array_elements(v) x);
  return v;
end $$;
drop function public.near_brain_done(text, jsonb);
drop function private.near_unread();
drop function private.near_words(uuid);
alter table private.near drop column read_mark, drop column read_tries, drop column claimed_at;

do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule(jobname) from cron.job where jobname = 'v17-store-hits'; end if; end $$;
create or replace function public.log_store_hit(p_store uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Macau')::date; v_who text;
begin
  if p_kind not in ('view', 'contact', 'direction') then return; end if;
  if not exists (select 1 from public.stores where id = p_store and not is_hidden and owner_id is distinct from auth.uid()) then return; end if;
  v_who := md5(coalesce(auth.uid()::text, trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), '') || v_day::text || p_store::text);
  delete from private.store_hits where store_id = p_store and day < v_day - 1;
  insert into private.store_hits values (p_store, p_kind, v_day, v_who) on conflict do nothing;
  if not found then return; end if;
  insert into public.store_stats as t (store_id, day, views, contacts, directions)
    values (p_store, v_day, (p_kind = 'view')::int, (p_kind = 'contact')::int, (p_kind = 'direction')::int)
    on conflict (store_id, day) do update set views = t.views + excluded.views, contacts = t.contacts + excluded.contacts, directions = t.directions + excluded.directions;
end $$;

drop trigger trash_handed_images on public.listings;
drop function private.trash_handed_images();

create or replace function public.split_quick_post(p_id uuid, p_parts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare q public.quick_posts; part jsonb; n integer := 0; v_shots text[];
begin
  if not (private.is_admin() or coalesce(auth.role(), '') = 'service_role') then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if jsonb_typeof(p_parts) is distinct from 'array' or jsonb_array_length(p_parts) not between 2 and 10 then
    raise exception 'Số bài không hợp lệ' using errcode = '22P02';
  end if;
  select * into q from public.quick_posts where id = p_id for update;
  if not found then return 0; end if;
  for part in select value from jsonb_array_elements(p_parts) loop
    v_shots := array(select q.shots[i::integer + 1] from jsonb_array_elements_text(part->'shots') i);
    insert into public.quick_posts (body, phone, images, shots, seller, source, draft, created_at, user_id, ai_tried_at, place)
    values (case when part ? 'body' then left(part->>'body', 3000) when n = 0 then q.body else '' end, case when n = 0 or part ? 'body' then q.phone else '' end, case when n = 0 then q.images else '{}' end,
      v_shots, case when n = 0 then q.seller else '' end, case when n = 0 then q.source else '' end, part->'draft', q.created_at + n * interval '1 millisecond', q.user_id, q.ai_tried_at, case when n = 0 or part ? 'body' then q.place end);
    n := n + 1;
  end loop;
  delete from public.quick_posts where id = p_id;
  return n;
end $$;
commit;
