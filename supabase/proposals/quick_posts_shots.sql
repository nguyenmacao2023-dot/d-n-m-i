-- Đăng nhanh bằng ảnh chụp màn hình: chạy sau quick_posts.sql. Ảnh màn hình chỉ quản trị viên xem, không đăng lên web.
alter table public.quick_posts add column shots text[] not null default '{}'
  check (cardinality(shots) <= 2 and octet_length(array_to_string(shots, '')) <= 1400000);
alter table public.quick_posts drop constraint quick_posts_body_check;
alter table public.quick_posts add constraint quick_posts_body_check
  check (char_length(body) <= 3000 and (char_length(body) >= 10 or (body = '' and cardinality(shots) > 0)));

drop function public.submit_quick_post(text, text, text[]);
create function public.submit_quick_post(p_body text, p_phone text, p_images text[] default '{}', p_shots text[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare v_phone text := regexp_replace(btrim(p_phone), '[ .-]', '', 'g');
begin
  perform pg_advisory_xact_lock(hashtext('quick_posts'));
  if (select count(*) from public.quick_posts) >= 100
     or (select count(*) from public.quick_posts q where q.phone = v_phone and q.created_at > now() - interval '1 day') >= 5 then
    raise exception 'Gửi quá nhiều' using errcode = 'PT429';
  end if;
  if exists (select 1 from unnest(p_images || p_shots) i where i is null or i !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'Ảnh không hợp lệ' using errcode = '22P02';
  end if;
  insert into public.quick_posts (body, phone, images, shots) values (btrim(p_body), v_phone, coalesce(p_images, '{}'), coalesce(p_shots, '{}'));
end $$;
revoke execute on function public.submit_quick_post(text, text, text[], text[]) from public;
grant execute on function public.submit_quick_post(text, text, text[], text[]) to anon, authenticated;
