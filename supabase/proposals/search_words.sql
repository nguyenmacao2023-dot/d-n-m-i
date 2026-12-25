-- ĐÃ ÁP DỤNG trên staging và Production ngày 25/12/2026 (v17_search_words), không chạy lại. Ô tìm kiếm tìm được cả chữ người đăng gõ ở các ô riêng: công việc, hãng, tuyến bay, đơn vị cung cấp, đặc điểm món, xuất xứ, phạm vi, lịch gửi, yêu cầu, và tên địa điểm.
-- Trước bản này gõ "phụ bếp" không ra tin ghi "phụ bếp" ở ô Công việc mà tên tin lại ghi khác. Các ô này vốn đã hiện công khai trên trang tin, nên không lộ thêm gì.
-- Thay hàm private.stamp_listing (bản ở 20261223030000_v17_expiry.sql) và tính lại chữ tìm kiếm của tin đang có; giá, ngày đăng, hạn tin và nội dung giữ nguyên. Hoàn tác: search_words_rollback.sql.
begin;
create or replace function private.stamp_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' then
    -- Đăng lại tin đã quá hạn thì tính như tin mới. Ẩn rồi hiện lại khi còn hạn thì giữ ngày cũ, để không ai đẩy tin lên đầu bằng cách đó.
    if tg_op = 'UPDATE' and old.status <> 'published' and old.expires_at <= now() then new.published_at := now(); end if;
    new.published_at := coalesce(new.published_at, now());
    if new.store_id is not null or new.category_id = 'tin-tuc-luat' then new.expires_at := null;
    elsif new.expires_at is null or (tg_op = 'UPDATE' and old.status <> 'published') then new.expires_at := now() + interval '60 days'; end if;
  end if;
  if tg_op = 'UPDATE' and (new.title, new.description, new.price, new.status, new.category_data) is distinct from (old.title, old.description, old.price, old.status, old.category_data) then
    new.updated_at := now();
  end if;
  new.search_text := private.fold(concat_ws(' ', new.title, new.description, (select c.name_vi from public.categories c where c.id = new.category_id),
    new.category_data ->> 'position', new.category_data ->> 'brand', new.category_data ->> 'route', new.category_data ->> 'provider', new.category_data ->> 'tags', new.category_data ->> 'origin',
    new.category_data ->> 'scope', new.category_data ->> 'schedule', new.category_data ->> 'requirements', new.category_data -> 'place' ->> 'name'));
  return new;
end $$;
update public.listings set search_text = search_text;
commit;
