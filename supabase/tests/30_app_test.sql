-- Tìm không dấu, tên lúc đăng ký, lưu tin và bài trong một lần. Chạy sau 20_listings_test.sql.
\set ON_ERROR_STOP on
truncate t.log;
insert into auth.users select t.id(k), m::jsonb from (values ('Lan', '{"display_name":"  Lan Phạm "}'), ('Quy', '{"display_name":"  "}'), ('Ren', null)) v(k, m);
select t.is('tên lúc đăng ký', (select display_name from public.profiles where id = t.id('Lan')) = 'Lan Phạm');
select t.is('tên trống hoặc thiếu thì dùng tên chung', (select count(*) from public.profiles where id in (t.id('Quy'), t.id('Ren')) and display_name = 'Thành viên Macao') = 2);
select t.is('bỏ dấu', private.fold('Phở ĐẶC BIỆT đường') = 'pho dac biet duong');

create function t.data(p_price text, p_phone text default '+853 0000 5678', p_title text default 'Bàn gỗ Đà Nẵng') returns jsonb language sql as $$
  select jsonb_build_object('category_id', 'thanh-ly', 'title', p_title, 'description', 'Bàn còn chắc chắn', 'price', p_price::numeric, 'currency', 'MOP', 'area', 'taipa', 'category_data', '{"condition":"Mới"}'::jsonb, 'phone', p_phone, 'is_featured', true, 'owner_id', t.id('Quy')) $$;
grant execute on function t.data(text, text, text) to anon, authenticated;

select t.login('Lan');
select t.allowed('P đăng tin kèm hai ảnh', $$select public.save_listing(t.id('L1'), t.data('1500'), array[t.id('Lan') || '/a.jpg', t.id('Lan') || '/b.jpg'])$$);
select t.is('đúng chủ, không tự thành tin nổi bật', (select owner_id = t.id('Lan') and not is_featured and price = 1500 and price_group = 1 from public.listings where id = t.id('L1')));
select t.is('tìm được không dấu, cả theo danh mục', (select search_text like '%ban go da nang%' and search_text like '%thanh ly do%' from public.listings where id = t.id('L1')));
select t.allowed('gửi lại cùng mã không sinh tin trùng', $$select public.save_listing(t.id('L1'), t.data('1600'), array[t.id('Lan') || '/b.jpg'])$$);
select t.is('một tin, giá mới, còn một ảnh', (select count(*) = 1 and max(price) = 1600 from public.listings where owner_id = t.id('Lan')) and (select array_agg(storage_path) from public.listing_images where listing_id = t.id('L1')) = array[t.id('Lan') || '/b.jpg']);
select t.denied('số điện thoại sai thì không lưu gì', $$select public.save_listing(t.id('L2'), t.data('10', '--------'), '{}')$$);
select t.is('không để lại tin dở', not exists (select 1 from public.listings where id = t.id('L2')));
select t.denied('bảy ảnh', $$select public.save_listing(t.id('L2'), t.data('10'), (select array_agg(t.id('Lan') || '/' || n || '.jpg') from generate_series(1, 7) n))$$);
select t.denied('ảnh của người khác', $$select public.save_listing(t.id('L2'), t.data('10'), array[t.id('Quy') || '/z.jpg'])$$);
select t.allowed('P đăng bài có ảnh', $$select public.save_post(t.id('B1'), 'share', 'Phở ngon', 'public', array[t.id('Lan') || '/p.jpg'])$$);
select t.allowed('P sửa bài', $$select public.save_post(t.id('B1'), 'question', 'Phở ngon ở đâu', 'public', '{}')$$);
select t.is('sửa đúng, bỏ ảnh', (select topic = 'question' and edited_at is not null and search_text = 'pho ngon o dau' from public.posts where id = t.id('B1')) and not exists (select 1 from public.post_media where post_id = t.id('B1')));
select t.denied('bài trống', $$select public.save_post(t.id('B2'), 'share', '  ', 'public', '{}')$$);
select t.denied('tên trống', $$update public.profiles set display_name = ' ' where id = t.id('Lan')$$);

select t.login('Quy');
select t.denied('Q ghi đè tin P bằng cùng mã', $$select public.save_listing(t.id('L1'), t.data('1'), '{}')$$);
select t.denied('Q ghi đè bài P bằng cùng mã', $$select public.save_post(t.id('B1'), 'share', 'hack', 'public', '{}')$$);
select t.login('guest');
select t.denied('khách không gọi được lưu tin', $$select public.save_listing(t.id('L9'), t.data('1'), '{}')$$);
select t.denied('khách không gọi được lưu bài', $$select public.save_post(t.id('B9'), 'share', 'x', 'public', '{}')$$);
select t.is('tin và bài P còn nguyên', (select price = 1600 from public.listings where id = t.id('L1')) and (select content = 'Phở ngon ở đâu' from public.posts where id = t.id('B1')));

reset role;
\pset format unaligned
\pset tuples_only on
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
