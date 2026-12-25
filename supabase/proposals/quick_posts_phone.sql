-- Số điện thoại không bắt buộc khi có ảnh chụp màn hình: chạy sau quick_posts_draft.sql.
alter table public.quick_posts drop constraint quick_posts_phone_check;
alter table public.quick_posts add constraint quick_posts_phone_check check (phone ~ '^(\+?[0-9 ]{8,20})?$' and (phone <> '' or cardinality(shots) > 0));

create or replace function public.submit_quick_post(p_body text, p_phone text, p_images text[] default '{}', p_shots text[] default '{}', p_seller text default '', p_source text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_phone text := regexp_replace(btrim(coalesce(p_phone, '')), '[ .-]', '', 'g');
begin
  perform pg_advisory_xact_lock(hashtext('quick_posts'));
  -- Tin không ghi số tính chung một nhóm, giới hạn rộng hơn.
  if (select count(*) from public.quick_posts) >= 100
     or (select count(*) from public.quick_posts q where q.phone = v_phone and q.created_at > now() - interval '1 day') >= (case when v_phone = '' then 30 else 5 end) then
    raise exception 'Gửi quá nhiều' using errcode = 'PT429';
  end if;
  if exists (select 1 from unnest(p_images || p_shots) i where i is null or i !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'Ảnh không hợp lệ' using errcode = '22P02';
  end if;
  insert into public.quick_posts (body, phone, images, shots, seller, source)
    values (btrim(p_body), v_phone, coalesce(p_images, '{}'), coalesce(p_shots, '{}'), btrim(coalesce(p_seller, '')), coalesce(p_source, ''));
end $$;
