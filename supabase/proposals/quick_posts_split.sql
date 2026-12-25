-- Một lần gửi nhiều ảnh chụp, có thể nhiều bài: chạy sau quick_posts_phone.sql.
alter table public.quick_posts drop constraint quick_posts_shots_check;
alter table public.quick_posts add constraint quick_posts_shots_check
  check (cardinality(shots) <= 6 and octet_length(array_to_string(shots, '')) <= 4200000);

-- Thay một tin chờ bằng nhiều tin, mỗi tin một bài. Chữ, số, tên, link người gửi ghi kèm đi theo tin đầu.
create function public.split_quick_post(p_id uuid, p_parts jsonb) returns integer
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
    insert into public.quick_posts (body, phone, images, shots, seller, source, draft, created_at)
    values (case when n = 0 then q.body else '' end, case when n = 0 then q.phone else '' end, case when n = 0 then q.images else '{}' end,
      v_shots, case when n = 0 then q.seller else '' end, case when n = 0 then q.source else '' end, part->'draft', q.created_at + n * interval '1 millisecond');
    n := n + 1;
  end loop;
  delete from public.quick_posts where id = p_id;
  return n;
end $$;
revoke execute on function public.split_quick_post(uuid, jsonb) from public, anon;
grant execute on function public.split_quick_post(uuid, jsonb) to authenticated;
