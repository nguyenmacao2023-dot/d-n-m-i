-- Người gửi Đăng nhanh gắn được vị trí. Chạy sau quick_posts_answer.sql và quick_posts_split_text.sql.
-- Hàm submit_quick_post cũ giữ nguyên để bản web đang mở vẫn gửi được; hàm mới gọi lại nó nên mọi giới hạn chống spam vẫn áp dụng.
-- Hoàn tác: quick_posts_place_rollback.sql
alter table public.quick_posts add column place jsonb;

create function public.submit_quick_post_at(p_body text, p_phone text, p_images text[] default '{}', p_shots text[] default '{}', p_seller text default '', p_source text default '', p_place jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_place jsonb; v_lat numeric; v_lng numeric; v_name text;
begin
  if p_place is not null then
    if jsonb_typeof(p_place -> 'lat') is distinct from 'number' or jsonb_typeof(p_place -> 'lng') is distinct from 'number' then raise exception 'Vị trí không hợp lệ' using errcode = '22P02'; end if;
    v_lat := (p_place ->> 'lat')::numeric; v_lng := (p_place ->> 'lng')::numeric;
    if v_lat not between 22.05 and 22.25 or v_lng not between 113.5 and 113.65 then raise exception 'Vị trí không hợp lệ' using errcode = '22P02'; end if;
    v_name := left(btrim(coalesce(p_place ->> 'name', '')), 120);
    -- Không ghi rõ là chính xác thì làm tròn về lưới 0,003 độ, giống private.guard_room_place.
    v_place := case when p_place -> 'exact' = 'true' and p_place -> 'near' is distinct from 'true'
      then jsonb_build_object('lat', round(v_lat, 5), 'lng', round(v_lng, 5), 'exact', true)
      else jsonb_build_object('lat', round(round(v_lat / 0.003) * 0.003, 3), 'lng', round(round(v_lng / 0.003) * 0.003, 3), 'near', true) end
      || case when v_name = '' then '{}'::jsonb else jsonb_build_object('name', v_name) end;
  end if;
  perform public.submit_quick_post(p_body, p_phone, p_images, p_shots, p_seller, p_source);
  -- Dòng vừa thêm: created_at lấy giờ của chính giao dịch này.
  if v_place is not null then update public.quick_posts set place = v_place where user_id = auth.uid() and created_at = now(); end if;
end $$;
revoke all on function public.submit_quick_post_at(text, text, text[], text[], text, text, jsonb) from public, anon;
grant execute on function public.submit_quick_post_at(text, text, text[], text[], text, text, jsonb) to authenticated;

-- Tách tin: vị trí đi theo cùng cách với số điện thoại.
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
