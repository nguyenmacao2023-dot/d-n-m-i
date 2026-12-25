-- Tên người bán và link bài gốc cho tin đăng nhanh: chạy sau quick_posts_shots.sql.
alter table public.quick_posts
  add column seller text not null default '' check (char_length(seller) <= 60),
  add column source text not null default '' check (char_length(source) <= 500 and (source = '' or source ~ '^https://((www|m|web)\.)?(facebook\.com|fb\.com|fb\.watch|fb\.me)/'));

drop function public.submit_quick_post(text, text, text[], text[]);
create function public.submit_quick_post(p_body text, p_phone text, p_images text[] default '{}', p_shots text[] default '{}', p_seller text default '', p_source text default '') returns void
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
  insert into public.quick_posts (body, phone, images, shots, seller, source)
    values (btrim(p_body), v_phone, coalesce(p_images, '{}'), coalesce(p_shots, '{}'), btrim(coalesce(p_seller, '')), coalesce(p_source, ''));
end $$;
revoke execute on function public.submit_quick_post(text, text, text[], text[], text, text) from public;
grant execute on function public.submit_quick_post(text, text, text[], text[], text, text) to anon, authenticated;
