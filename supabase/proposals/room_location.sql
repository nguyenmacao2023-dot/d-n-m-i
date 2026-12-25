-- ĐÃ ÁP DỤNG trên staging và Production ngày 25/12/2026 (v17_room_location), không chạy lại. Máy chủ tự giữ mức vị trí của tin trọ, thay vì tin vào ứng dụng.
-- Vì sao: ứng dụng đã làm tròn vị trí trước khi gửi, nhưng bản ứng dụng cũ còn mở, hoặc người gọi thẳng API, vẫn ghi được điểm chính xác mà chủ tin chưa xác nhận.
-- Với danh mục tim-tro, khi tạo tin hoặc đổi địa điểm:
--   near = true   -> làm tròn về lưới 0,003 độ (lệch tối đa khoảng 230 m), bỏ liên kết
--   exact = true  -> giữ nguyên: chủ tin đã bấm xác nhận
--   không có dấu  -> chỉ giữ tên địa điểm, bỏ tọa độ và liên kết
-- KHÔNG đụng tới dữ liệu cũ: không có câu UPDATE nào ở đây, và tin cũ sửa giá hay sửa chữ thì địa điểm cũ giữ nguyên.
-- Không thêm bảng, cột hay quyền. Hoàn tác: room_location_rollback.sql.
begin;
create function private.guard_room_place() returns trigger language plpgsql set search_path = '' as $$
declare p jsonb := new.category_data -> 'place';
begin
  if new.category_id is distinct from 'tim-tro' or jsonb_typeof(p) is distinct from 'object' or not p ?| array['lat', 'lng', 'url'] then return new; end if;
  if tg_op = 'UPDATE' and old.category_id = 'tim-tro' and p = old.category_data -> 'place' then return new; end if;
  if p -> 'near' = 'true' and jsonb_typeof(p -> 'lat') = 'number' and jsonb_typeof(p -> 'lng') = 'number' then
    p := (p - 'url' - 'exact') || jsonb_build_object('lat', round(round((p ->> 'lat')::numeric / 0.003) * 0.003, 3), 'lng', round(round((p ->> 'lng')::numeric / 0.003) * 0.003, 3));
  elsif p -> 'near' = 'true' or p -> 'exact' is distinct from 'true' then
    p := p - 'lat' - 'lng' - 'url' - 'near' - 'exact';
  end if;
  new.category_data := jsonb_set(new.category_data, '{place}', p);
  return new;
end $$;
revoke all on function private.guard_room_place() from public, anon, authenticated;
create trigger guard_room_place before insert or update of category_id, category_data on public.listings for each row execute function private.guard_room_place();
commit;
