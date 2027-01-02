-- Bản đồ cá nhân (#/ban-do-cua-toi), Đợt 2: đồng bộ ghim riêng tư và ảnh ghim lên tài khoản Supabase.
-- Chạy sau security_fixes.sql. Chưa áp dụng ở đâu. Hoàn tác: personal_pins_rollback.sql.
-- Bật giao diện sau khi áp dụng: banDoDongBo: true trong js/core/config.js (cùng banDoCaNhan: true).
-- Lưu ý triển khai: khi áp dụng lên Production, thêm bucket 'personal-pins' vào vòng lặp xóa thư mục người dùng trong supabase/functions/account/index.ts.
-- Quyền riêng tư tuyệt đối: bảng nằm ở schema private, bật RLS, thu hồi mọi quyền trực tiếp; chỉ chính chủ (auth.uid() = user_id) đọc/ghi qua RPC, kể cả quản trị viên cũng không đọc được.
begin;

create table private.personal_pins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  kind text not null default 'luu-y' check (kind in ('luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac')),
  note text not null default '' check (char_length(note) <= 300),
  lat double precision not null check (lat > 22.105 and lat < 22.222),
  lng double precision not null check (lng > 113.525 and lng < 113.605),
  area text not null check (area in ('peninsula', 'taipa', 'cotai', 'coloane')),
  photo_path text check (photo_path is null or photo_path ~ ('^' || user_id::text || '/[A-Za-z0-9_-]{1,64}\.jpg$')),
  remind_on date,
  source_ref text not null default '' check (source_ref = '' or (left(source_ref, 2) = '#/' and char_length(source_ref) <= 120)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

create index personal_pins_user_idx on private.personal_pins (user_id, updated_at desc);
create unique index personal_pins_photo_idx on private.personal_pins (photo_path) where photo_path is not null;

alter table private.personal_pins enable row level security;
revoke all on private.personal_pins from public, anon, authenticated;

-- Kho ảnh riêng tư cho ghim cá nhân. Ảnh JPEG đã thu nhỏ trên máy (cạnh dài 1000px), tối đa 1 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('personal-pins', 'personal-pins', false, 1048576, array['image/jpeg']) on conflict (id) do nothing;

-- Kiểm người tải là chính chủ thư mục, tên tệp đúng dạng và chưa quá 200 tệp.
create function private.personal_pin_can_upload(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and p_name ~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,64}\.jpg$')
    and (select count(*) from storage.objects o
      where o.bucket_id = 'personal-pins'
        and o.name collate "C" >= auth.uid()::text || '/'
        and o.name collate "C" < auth.uid()::text || '0') < 200
$$;

create policy "personal pins: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'personal-pins' and (select private.personal_pin_can_upload(name)));
create policy "personal pins: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'personal-pins' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "personal pins: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'personal-pins' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Đọc tối đa 200 ghim của chính chủ, mới cập nhật đứng trước.
create function public.my_personal_pins() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'title', p.title, 'kind', p.kind, 'note', p.note,
      'lat', p.lat, 'lng', p.lng, 'area', p.area, 'photo_path', p.photo_path,
      'remind_on', p.remind_on, 'source_ref', p.source_ref,
      'created_at', p.created_at, 'updated_at', p.updated_at
    ) order by p.updated_at desc, p.id desc)
    from (select * from private.personal_pins where user_id = v_me order by updated_at desc, id desc limit 200) p
  ), '[]'::jsonb);
end $$;

-- Thêm mới (p_id null) hoặc sửa một ghim của chính chủ.
create function public.save_personal_pin(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_title text := btrim(regexp_replace(coalesce(p ->> 'title', ''), '\s+', ' ', 'g'));
  v_kind text := coalesce(nullif(btrim(p ->> 'kind'), ''), 'luu-y');
  v_note text := btrim(replace(coalesce(p ->> 'note', ''), E'\r\n', E'\n'));
  v_source text := btrim(coalesce(p ->> 'source_ref', ''));
  v_photo text := nullif(btrim(coalesce(p ->> 'photo_path', '')), '');
  v_area text := btrim(coalesce(p ->> 'area', ''));
  v_lat double precision;
  v_lng double precision;
  v_remind date;
  v_row private.personal_pins;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('pin:save:' || v_me::text, 120, 3600) then
    raise exception 'Lưu ghim quá nhiều lần' using errcode = 'PT429';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Dữ liệu ghim không hợp lệ' using errcode = '22023'; end if;
  begin
    v_lat := (p ->> 'lat')::double precision;
    v_lng := (p ->> 'lng')::double precision;
    v_remind := nullif(btrim(coalesce(p ->> 'remind_on', '')), '')::date;
  exception when others then
    raise exception 'Tọa độ hoặc ngày nhắc không hợp lệ' using errcode = '22023';
  end;
  if v_title = '' or char_length(v_title) > 80
    or v_kind not in ('luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac')
    or char_length(v_note) > 300
    or v_lat is null or v_lng is null
    or v_lat <= 22.105 or v_lat >= 22.222 or v_lng <= 113.525 or v_lng >= 113.605
    or (v_source <> '' and (left(v_source, 2) <> '#/' or char_length(v_source) > 120))
    or (v_photo is not null and v_photo !~ ('^' || v_me::text || '/[A-Za-z0-9_-]{1,64}\.jpg$'))
  then
    raise exception 'Thông tin ghim không hợp lệ' using errcode = '22023';
  end if;
  if v_area not in ('peninsula', 'taipa', 'cotai', 'coloane') then
    v_area := case
      when v_lat >= 22.18 then 'peninsula'
      when v_lat >= 22.15 then 'taipa'
      when v_lat >= 22.133 then 'cotai'
      else 'coloane'
    end;
  end if;
  if v_photo is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'personal-pins' and o.name = v_photo) then
    raise exception 'Chưa có tệp ảnh' using errcode = 'P0002';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  if p_id is null then
    if (select count(*) from private.personal_pins where user_id = v_me) >= 200 then
      raise exception 'Đã đạt giới hạn 200 ghim cá nhân' using errcode = 'CB043';
    end if;
    insert into private.personal_pins (user_id, title, kind, note, lat, lng, area, photo_path, remind_on, source_ref)
    values (v_me, v_title, v_kind, v_note, round(v_lat::numeric, 6)::double precision, round(v_lng::numeric, 6)::double precision, v_area, v_photo, v_remind, v_source)
    returning * into v_row;
  else
    update private.personal_pins
      set title = v_title, kind = v_kind, note = v_note,
          lat = round(v_lat::numeric, 6)::double precision,
          lng = round(v_lng::numeric, 6)::double precision,
          area = v_area, photo_path = v_photo, remind_on = v_remind,
          source_ref = v_source, updated_at = now()
      where id = p_id and user_id = v_me
      returning * into v_row;
    if not found then raise exception 'Không tìm thấy ghim này' using errcode = 'P0002'; end if;
  end if;
  return jsonb_build_object(
    'id', v_row.id, 'title', v_row.title, 'kind', v_row.kind, 'note', v_row.note,
    'lat', v_row.lat, 'lng', v_row.lng, 'area', v_row.area, 'photo_path', v_row.photo_path,
    'remind_on', v_row.remind_on, 'source_ref', v_row.source_ref,
    'created_at', v_row.created_at, 'updated_at', v_row.updated_at);
end $$;

-- Xóa một ghim của chính chủ. Trả về true nếu có dòng bị xóa.
create function public.delete_personal_pin(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_id is null then return false; end if;
  delete from private.personal_pins where id = p_id and user_id = auth.uid();
  return found;
end $$;

-- Gộp tối đa 50 ghim lưu trên máy lên tài khoản (chống trùng theo source_ref hoặc tên + tọa độ gần trùng).
create function public.merge_personal_pins(p_pins jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_item jsonb;
  v_title text;
  v_kind text;
  v_note text;
  v_area text;
  v_source text;
  v_lat double precision;
  v_lng double precision;
  v_remind date;
  v_count integer;
  v_added integer := 0;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if not public.account_throttle('pin:merge:' || v_me::text, 10, 3600) then
    raise exception 'Gộp ghim quá nhiều lần' using errcode = 'PT429';
  end if;
  if p_pins is null or jsonb_typeof(p_pins) <> 'array' then
    raise exception 'Danh sách ghim không hợp lệ' using errcode = '22023';
  end if;

  perform 1 from public.profiles where id = v_me for update;
  select count(*) into v_count from private.personal_pins where user_id = v_me;

  for v_item in select value from jsonb_array_elements(p_pins) with ordinality as e(value, ord) where e.ord <= 50 loop
    exit when v_count >= 200;
    continue when jsonb_typeof(v_item) <> 'object';
    v_title := btrim(regexp_replace(coalesce(v_item ->> 'title', ''), '\s+', ' ', 'g'));
    continue when v_title = '' or char_length(v_title) > 80;
    begin
      v_lat := (v_item ->> 'lat')::double precision;
      v_lng := (v_item ->> 'lng')::double precision;
    exception when others then continue;
    end;
    continue when v_lat is null or v_lng is null or v_lat <= 22.105 or v_lat >= 22.222 or v_lng <= 113.525 or v_lng >= 113.605;
    v_kind := coalesce(nullif(btrim(v_item ->> 'kind'), ''), 'luu-y');
    if v_kind not in ('luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac') then v_kind := 'khac'; end if;
    v_note := left(btrim(replace(coalesce(v_item ->> 'note', ''), E'\r\n', E'\n')), 300);
    v_source := btrim(coalesce(v_item ->> 'source_ref', ''));
    if v_source <> '' and (left(v_source, 2) <> '#/' or char_length(v_source) > 120) then v_source := ''; end if;
    v_area := btrim(coalesce(v_item ->> 'area', ''));
    if v_area not in ('peninsula', 'taipa', 'cotai', 'coloane') then
      v_area := case
        when v_lat >= 22.18 then 'peninsula'
        when v_lat >= 22.15 then 'taipa'
        when v_lat >= 22.133 then 'cotai'
        else 'coloane'
      end;
    end if;
    begin
      v_remind := nullif(btrim(coalesce(v_item ->> 'remind_on', '')), '')::date;
    exception when others then v_remind := null;
    end;

    if exists (
      select 1 from private.personal_pins x
      where x.user_id = v_me and (
        (v_source <> '' and x.source_ref = v_source)
        or (lower(x.title) = lower(v_title)
          and round(x.lat::numeric, 5) = round(v_lat::numeric, 5)
          and round(x.lng::numeric, 5) = round(v_lng::numeric, 5))
      )
    ) then
      continue;
    end if;

    insert into private.personal_pins (user_id, title, kind, note, lat, lng, area, remind_on, source_ref)
    values (v_me, v_title, v_kind, v_note, round(v_lat::numeric, 6)::double precision, round(v_lng::numeric, 6)::double precision, v_area, v_remind, v_source);
    v_added := v_added + 1;
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('added', v_added, 'total', v_count, 'pins', public.my_personal_pins());
end $$;

revoke execute on function private.personal_pin_can_upload(text) from public, anon, authenticated;
grant execute on function private.personal_pin_can_upload(text) to authenticated; -- chính sách kho ảnh gọi hàm này
revoke execute on function public.my_personal_pins(), public.save_personal_pin(uuid, jsonb), public.delete_personal_pin(uuid), public.merge_personal_pins(jsonb) from public, anon, authenticated;
grant execute on function public.my_personal_pins(), public.save_personal_pin(uuid, jsonb), public.delete_personal_pin(uuid), public.merge_personal_pins(jsonb) to authenticated;
commit;
