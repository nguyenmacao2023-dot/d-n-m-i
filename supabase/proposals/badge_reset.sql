-- Dấu xác minh ✔ của cửa hàng không còn sống sót qua các lần sửa rủi ro. CHƯA áp dụng ở đâu. Chạy sau merchant_pages.sql (cần cột area_only).
-- Hoàn tác: badge_reset_rollback.sql. Kiểm thử: badge_reset_test.sql.
-- Trước bản này chỉ đổi TÊN mới mất dấu (private.guard_store ở 20261222235000_v17_stores.sql). Quán đã xác minh đổi số điện thoại, địa chỉ,
-- ghim bản đồ hay nghề vẫn giữ dấu, trong khi quản trị viên cấp dấu sau khi tự kiểm đúng mấy thứ đó ("đúng chủ, gọi được số điện thoại
-- và địa chỉ có thật"). Một quán đã xác minh bán lại tài khoản hoặc bị chiếm thì người mới đổi số là nhận khách dưới dấu ✔.
-- Bản này: chủ quán đổi tên, nghề, số điện thoại, số WhatsApp, khu, địa chỉ, hoặc dời hay bỏ ghim đang có thì dấu bị gỡ, đúng cách đổi tên vẫn làm:
-- không báo riêng (đường đổi tên cũng không gửi thông báo nào), trigger c_guard_store_page chạy ngay sau tự tắt lượt nổi trên bản đồ.
-- Chủ quán xin xác minh lại bằng nút "Hẹn đến tận nơi xác minh" như trước.
-- KHÔNG mất dấu khi: ghim vị trí lần đầu (quán chưa từng có ghim); sửa mô tả, giờ mở cửa, ảnh, bảng giá, dòng "hôm nay", liên kết Zalo/Facebook/TikTok/web; viết lại số điện thoại
-- khác kiểu (thêm dấu cách, gạch) mà vẫn các chữ số đó; thêm bớt khoảng trắng đầu cuối địa chỉ.
-- Quản trị viên sửa (kể cả sửa quán của chính mình) và việc do máy chủ làm thì giữ nguyên dấu, như bản cũ: người cấp dấu không tự gỡ dấu mình cấp.
-- Chỉ thay một hàm trigger; không đổi bảng, quyền hay dữ liệu. Dấu của các quán đang có giữ nguyên cho tới lần sửa kế tiếp.
begin;

create or replace function private.guard_store() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and private.is_admin()) then return new; end if; -- việc do máy chủ, Dashboard hoặc quản trị viên làm
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('store:' || new.owner_id::text)); -- hai yêu cầu cùng lúc không vượt được mức
    if (select count(*) from public.stores where owner_id = new.owner_id) >= 3 then raise exception 'Đã đủ số cửa hàng' using errcode = 'CB002'; end if;
  elsif new.name is distinct from old.name
    or coalesce(btrim(new.store_type), '') <> coalesce(btrim(old.store_type), '')
    -- Số điện thoại so theo chữ số: "+853 6300 0000" và "+85363000000" là một số.
    or regexp_replace(coalesce(new.phone, ''), '\D', '', 'g') <> regexp_replace(coalesce(old.phone, ''), '\D', '', 'g')
    or regexp_replace(coalesce(new.whatsapp, ''), '\D', '', 'g') <> regexp_replace(coalesce(old.whatsapp, ''), '\D', '', 'g')
    or new.area is distinct from old.area
    -- "Làm tại nhà" (area_only): c_guard_store_page chạy sau hàm này sẽ xóa địa chỉ và ghim, nên so theo giá trị sẽ được lưu.
    or (case when new.area_only then '' else coalesce(btrim(new.address), '') end) <> (case when old.area_only then '' else coalesce(btrim(old.address), '') end)
    -- Ghim: dời hoặc bỏ ghim đang có thì mất dấu. Ghim LẦN ĐẦU (trước đó chưa có) thì giữ, để quán đã xác minh ghim vị trí rồi cho nổi được ngay.
    or ((old.latitude is not null or old.longitude is not null) and ((case when not new.area_only then new.latitude end) is distinct from old.latitude
      or (case when not new.area_only then new.longitude end) is distinct from old.longitude))
  then new.is_verified := false; end if;
  return new;
end $$;

commit;
