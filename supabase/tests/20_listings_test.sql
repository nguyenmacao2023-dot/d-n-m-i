-- Tin đăng, liên hệ, cửa hàng, ảnh. Chạy sau 10_social_test.sql, dùng lại các hàm trong schema t.
\set ON_ERROR_STOP on
truncate t.log;
-- Mã do máy chủ tạo nên tìm theo tên: LS tin của S, LD tin nháp của S, QK cửa hàng của K. Bỏ qua RLS để thử cả dòng người xem không thấy.
create function t.row(k text) returns uuid language sql stable security definer as $$
  select id from public.listings where title = case k when 'LS' then 'Phòng riêng Taipa' when 'LD' then 'Nháp ' end
  union all select id from public.stores where k = 'QK' and name = 'Quán K' $$;
grant execute on function t.row(text) to anon, authenticated;
insert into auth.users select t.id(k) from unnest(array['S','K']) k;
insert into public.user_roles values (t.id('K'), 'merchant');

select t.is('16 danh mục đúng mã của ứng dụng', (select array_agg(id order by sort_order) from public.categories) =
  array['cho-viet','tin-tuc-luat','am-thuc','tim-tro','viec-lam','sua-chuyen-nha','gui-do','thanh-ly','ve-may-bay','lam-dep','cong-nghe','thuoc-my-pham','gui-tien','rao-vat','suc-khoe','giay-to-dich-vu']);

select t.login('S');
select t.allowed('S đăng tin đủ trường', $$insert into public.listings (owner_id, category_id, title, description, price, currency, price_unit, area, status, category_data) values (t.id('S'), 'tim-tro', 'Phòng riêng Taipa', 'Phòng sạch, có điều hòa', 1500, 'MOP', 'tháng', 'taipa', 'published', '{"roomType":"Phòng riêng"}')$$);
select t.is('giá giữ nguyên, có giờ đăng, còn hàng', (select price = 1500 and published_at is not null and is_available from public.listings where id = t.row('LS')));
select t.denied('khu vực lạ', $$insert into public.listings (owner_id, category_id, title, area) values (t.id('S'), 'tim-tro', 'Phòng ở đâu đó', 'hong-kong')$$);
select t.denied('danh mục lạ', $$insert into public.listings (owner_id, category_id, title) values (t.id('S'), 'tech', 'Mã danh mục cũ')$$);
select t.denied('tiêu đề quá ngắn', $$insert into public.listings (owner_id, category_id, title, status) values (t.id('S'), 'tim-tro', 'abc', 'published')$$);
select t.denied('giá âm', $$insert into public.listings (owner_id, category_id, title, price) values (t.id('S'), 'tim-tro', 'Giá âm nhé', -1)$$);
select t.denied('tự đặt giờ đăng tương lai', $$update public.listings set published_at = now() + interval '1 year' where id = t.row('LS')$$);
select t.denied('tự đặt tin nổi bật', $$update public.listings set is_featured = true where id = t.row('LS')$$);
select t.denied('tự tăng lượt thích', $$update public.listings set favorite_count = 999 where id = t.row('LS')$$);
select t.denied('đăng thay người khác', $$insert into public.listings (owner_id, category_id, title) values (t.id('K'), 'tim-tro', 'Giả danh K')$$);
select t.allowed('S thêm số liên hệ', $$insert into public.listing_contacts (listing_id, phone) values (t.row('LS'), '+853 0000 1234')$$);
select t.denied('số toàn dấu gạch', $$update public.listing_contacts set phone = '--------'$$);
select t.allowed('S lưu nháp', $$insert into public.listings (owner_id, category_id, title) values (t.id('S'), 'tim-tro', 'Nháp ')$$);
select t.allowed('nháp có số liên hệ', $$insert into public.listing_contacts (listing_id, phone) values (t.row('LD'), '00000000')$$);
select t.allowed('S tải ảnh', $$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('S') || '/1.jpg')$$);
select t.denied('S tải vào thư mục K', $$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('K') || '/1.jpg')$$);
select t.allowed('S gắn ảnh', $$insert into public.listing_images (listing_id, storage_path, sort_order) values (t.row('LS'), t.id('S') || '/1.jpg', 0)$$);
select t.denied('gắn ảnh của người khác', $$insert into public.listing_images (listing_id, storage_path, sort_order) values (t.row('LS'), t.id('K') || '/9.jpg', 1)$$);
select t.denied('ảnh thứ bảy', $$insert into public.listing_images (listing_id, storage_path, sort_order) values (t.row('LS'), t.id('S') || '/7.jpg', 6)$$);
select t.allowed('S báo hết hàng', $$update public.listings set is_available = false where id = t.row('LS')$$);
select t.allowed('S sửa giá', $$update public.listings set price = 1600 where id = t.row('LS')$$);

select t.login('guest');
select t.is('khách thấy tin và ảnh', exists (select 1 from public.listings where id = t.row('LS')) and exists (select 1 from public.listing_images where listing_id = t.row('LS')));
select t.is('khách không thấy nháp', not exists (select 1 from public.listings where id = t.row('LD')));
select t.denied('khách không đọc số điện thoại', $$select * from public.listing_contacts$$);
select t.denied('khách không đăng tin', $$insert into public.listings (owner_id, category_id, title) values (t.id('S'), 'tim-tro', 'Khách đăng tin')$$);
select t.denied('khách không tải ảnh', $$insert into storage.objects (bucket_id, name) values ('listing-images', 'x/1.jpg')$$);

select t.login('K');
select t.is('K xem được số của từng tin, không thấy số của nháp', (select phone from public.listing_contact(t.row('LS'))) = '+853 0000 1234' and not exists (select 1 from public.listing_contact(t.row('LD'))));
select t.is('K không tải được cả bảng số điện thoại', not exists (select 1 from public.listing_contacts));
select t.denied('K sửa tin S', $$update public.listings set price = 1 where id = t.row('LS')$$);
select t.denied('K xóa tin S', $$delete from public.listings where id = t.row('LS')$$);
select t.denied('K sửa số của S', $$update public.listing_contacts set phone = '+853 1111 1111'$$);
select t.denied('K gắn số vào tin S', $$insert into public.listing_contacts (listing_id, phone) values (t.row('LD'), '+853 1111 1111')$$);
select t.denied('K gắn ảnh vào tin S', $$insert into public.listing_images (listing_id, storage_path, sort_order) values (t.row('LS'), t.id('K') || '/2.jpg', 2)$$);
select t.denied('K xóa ảnh S', $$delete from public.listing_images$$);
select t.denied('K xóa file ảnh S', $$delete from storage.objects where bucket_id = 'listing-images'$$);
select t.allowed('K tạo cửa hàng', $$insert into public.stores (owner_id, name, store_type, area, latitude, longitude, zalo_url) values (t.id('K'), 'Quán K', 'Quán ăn', 'taipa', 22.15, 113.55, 'https://zalo.me/x')$$);
select t.denied('link không phải https', $$update public.stores set website_url = 'javascript:alert(1)' where id = t.row('QK')$$);
select t.denied('tọa độ thiếu một nửa', $$update public.stores set longitude = null where id = t.row('QK')$$);
select t.denied('tự tăng người theo dõi', $$update public.stores set follower_count = 99 where id = t.row('QK')$$);
select t.denied('tự xác minh', $$update public.stores set is_verified = true where id = t.row('QK')$$);
select t.denied('chưa mở tin nhắn', $$insert into public.conversations (buyer_id, seller_id) values (t.id('K'), t.id('S'))$$);

select t.login('S');
select t.allowed('S theo dõi cửa hàng', $$insert into public.store_follows (user_id, store_id) values (t.id('S'), t.row('QK'))$$);
select t.is('số theo dõi tăng', (select follower_count from public.stores where id = t.row('QK')) = 1);
select t.allowed('S bỏ theo dõi', $$delete from public.store_follows$$);
select t.is('số theo dõi giảm', (select follower_count from public.stores where id = t.row('QK')) = 0);
select t.allowed('S báo đã bán', $$update public.listings set status = 'sold' where id = t.row('LS')$$);
select t.login('K');
select t.is('tin đã bán: ẩn khỏi người khác, cả số điện thoại', not exists (select 1 from public.listings where id = t.row('LS')) and not exists (select 1 from public.listing_contact(t.row('LS'))));
select t.login('S');
select t.is('chủ tin vẫn đọc được số của mình', (select phone from public.listing_contact(t.row('LS'))) = '+853 0000 1234');
select t.allowed('S xóa tin', $$delete from public.listings where id = t.row('LS')$$);
-- Mọi bảng trong public phải bật RLS.
reset role;
select t.is('xóa tin thì ảnh và số liên hệ mất theo', not exists (select 1 from public.listing_images) and (select array_agg(listing_id) from public.listing_contacts) = array[t.row('LD')]);
select t.is('mọi bảng đều bật RLS', not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity));
\pset format unaligned
\pset tuples_only on
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
