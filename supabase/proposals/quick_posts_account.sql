-- Đăng nhanh cần tài khoản (đăng nhập một chạm là đủ) để quản trị viên nhắn hỏi trong web: chạy sau quick_posts_split.sql.
-- Tin đang chờ từ trước không có người gửi (user_id null). Xóa tài khoản thì tin chờ của người đó xóa theo.
alter table public.quick_posts add column user_id uuid references auth.users(id) on delete cascade;

create or replace function public.submit_quick_post(p_body text, p_phone text, p_images text[] default '{}', p_shots text[] default '{}', p_seller text default '', p_source text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_phone text := regexp_replace(btrim(coalesce(p_phone, '')), '[ .-]', '', 'g'); v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('quick_posts'));
  if (select count(*) from public.quick_posts) >= 100
     or (not private.is_admin() and (select count(*) from public.quick_posts q where q.user_id = v_me and q.created_at > now() - interval '1 day') >= 5)
     or (select count(*) from public.quick_posts q where q.phone = v_phone and q.created_at > now() - interval '1 day') >= (case when v_phone = '' then 30 else 5 end) then
    raise exception 'Gửi quá nhiều' using errcode = 'PT429';
  end if;
  if exists (select 1 from unnest(p_images || p_shots) i where i is null or i !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'Ảnh không hợp lệ' using errcode = '22P02';
  end if;
  insert into public.quick_posts (body, phone, images, shots, seller, source, user_id)
    values (btrim(p_body), v_phone, coalesce(p_images, '{}'), coalesce(p_shots, '{}'), btrim(coalesce(p_seller, '')), coalesce(p_source, ''), v_me);
end $$;
revoke execute on function public.submit_quick_post(text, text, text[], text[], text, text) from public, anon;

-- Tách tin thì mọi phần vẫn là của người gửi.
create or replace function public.split_quick_post(p_id uuid, p_parts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare q public.quick_posts; part jsonb; n integer := 0; v_shots text[];
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  if jsonb_typeof(p_parts) is distinct from 'array' or jsonb_array_length(p_parts) not between 2 and 10 then
    raise exception 'Số bài không hợp lệ' using errcode = '22P02';
  end if;
  select * into q from public.quick_posts where id = p_id for update;
  if not found then return 0; end if;
  for part in select value from jsonb_array_elements(p_parts) loop
    v_shots := array(select q.shots[i::integer + 1] from jsonb_array_elements_text(part->'shots') i);
    insert into public.quick_posts (body, phone, images, shots, seller, source, draft, created_at, user_id)
    values (case when n = 0 then q.body else '' end, case when n = 0 then q.phone else '' end, case when n = 0 then q.images else '{}' end,
      v_shots, case when n = 0 then q.seller else '' end, case when n = 0 then q.source else '' end, part->'draft', q.created_at + n * interval '1 millisecond', q.user_id);
    n := n + 1;
  end loop;
  delete from public.quick_posts where id = p_id;
  return n;
end $$;
