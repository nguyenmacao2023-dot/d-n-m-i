-- Kiểm thử soat_loi_1230.sql. SLQ quản trị viên, SL1/SL2 người gửi tin, SLC chủ quán, SLN người chia sẻ Quanh đây, SLX người lạ, SLP người gửi ảnh nơi.
-- Chưa vá thì vẫn phải chạy hết: hàm và cột mới chỉ gọi qua t.code.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; truncate net.sent; truncate public.quick_posts;
delete from private.near; delete from private.near_trash; delete from private.store_hits; update private.cats set is_on = true;
insert into auth.users (id) select t.id(k) from unnest(array['SLQ','SL1','SL2','SLC','SLN','SLX']) k;
insert into public.user_roles values (t.id('SLQ'), 'admin'), (t.id('SLC'), 'merchant') on conflict do nothing;

-- ---------------------------------------------------------------- 1. Tách tin
create function t.sl_parts(n int) returns jsonb language sql immutable as $$ select jsonb_agg(jsonb_build_object('shots', '[]'::jsonb, 'body', 'phần tin số ' || g || ' của người gửi', 'draft', '{}'::jsonb)) from generate_series(1, n) g $$;
grant execute on function t.sl_parts(int) to authenticated;
insert into public.quick_posts (id, body, phone, user_id, answers) values (t.id('sl-q1'), 'bán tủ lạnh và tìm phòng Taipa', '62000001', t.id('SL1'), 3);
select t.login('SLQ'); select public.split_quick_post(t.id('sl-q1'), t.sl_parts(2)); reset role;
select t.is('phần mới giữ số lần đã trả lời', (select count(*) = 2 and bool_and(answers = 3) from public.quick_posts));
select id as part from public.quick_posts limit 1 \gset
select t.login('SL1'); select t.is('hết lượt trả lời thì tách ra cũng không có lượt mới', t.code(format('select public.answer_quick_post(%L, ''thêm nữa'')', :'part')) = '42501'); reset role;
truncate public.quick_posts;
insert into public.quick_posts (body, phone, user_id) select 'tin chờ đã đầy đủ nội dung', '62000002', t.id('SL2') from generate_series(1, 95);
insert into public.quick_posts (id, body, phone, user_id) values (t.id('sl-q2'), 'một lần gửi mười bài rao', '62000001', t.id('SL1'));
select t.login('SLQ'); select public.split_quick_post(t.id('sl-q2'), t.sl_parts(10)) as made \gset
reset role;
select t.is('tách mà quá 100 tin chờ thì không tách, tin còn nguyên', :made = 0 and (select count(*) = 96 from public.quick_posts) and exists (select 1 from public.quick_posts where id = t.id('sl-q2')));
select t.login('SLQ'); select public.split_quick_post(t.id('sl-q2'), t.sl_parts(5)) as made \gset
reset role;
select t.is('vừa đủ 100 thì vẫn tách', :made = 5 and (select count(*) = 100 from public.quick_posts));
truncate public.quick_posts;

-- ---------------------------------------------------------------- 2. Ảnh của tin đã chuyển chủ
create function t.sl_anh(f text) returns text language sql stable as $$ select t.id('SLQ') || '/' || f $$;
grant execute on function t.sl_anh(text) to authenticated;
insert into public.quick_posts (id, body, phone, user_id) values (t.id('sl-h1'), 'bán bàn gỗ còn chắc chắn', '62000001', t.id('SL1')), (t.id('sl-h2'), 'bán ghế gỗ còn chắc chắn', '62000002', t.id('SL2'));
select t.login('SLQ');
select public.save_listing(t.id('sl-L1'), t.data('100'), array[t.sl_anh('giu.jpg'), t.sl_anh('bo.jpg'), t.sl_anh('chung.jpg')]);
select public.save_listing(t.id('sl-L2'), t.data('100'), array[t.sl_anh('ghe.jpg')]);
select t.is('chuyển chủ được', public.hand_over_listing(t.id('sl-L1'), t.id('sl-h1')) and public.hand_over_listing(t.id('sl-L2'), t.id('sl-h2')));
select t.login('SL1'); select public.save_listing(t.id('sl-L1'), t.data('100'), array[t.sl_anh('giu.jpg')]);
select t.login('SLQ'); select public.save_listing(t.id('sl-L3'), t.data('100'), array[t.sl_anh('chung.jpg')]);
select t.login('SL2'); delete from public.listings where id = t.id('sl-L2'); reset role;
select t.is('chủ xóa tin: ảnh tải hộ vào thùng rác', (select array_agg(path) from private.near_trash) = array[t.sl_anh('ghe.jpg')]);
delete from private.near_trash;
delete from auth.users where id = t.id('SL1');
select t.is('xóa tài khoản: ảnh đang hiện và ảnh đã bỏ đều vào thùng rác, ảnh tin khác đang dùng thì không',
  (select array_agg(path order by path) from private.near_trash) = array[t.sl_anh('bo.jpg'), t.sl_anh('giu.jpg')]);
select t.login('SLQ'); delete from public.listings where id = t.id('sl-L3'); reset role;
select t.is('tin thường của quản trị viên không bị đụng tới', not exists (select 1 from private.near_trash where path = t.sl_anh('chung.jpg')));
delete from private.near_trash;

-- ---------------------------------------------------------------- 3 và 5. Cửa hàng
create function t.sl_quan(n text) returns jsonb language sql immutable as $$ select jsonb_build_object('name', n, 'store_type', 'Quán ăn', 'area', 'taipa', 'address', 'Rua 1', 'phone', '+853 0000 0001') $$;
grant execute on function t.sl_quan(text) to authenticated;
select t.login('SLC'); select public.save_store(t.id('sl-s1'), t.sl_quan('Quán Một')), public.save_store(t.id('sl-s2'), t.sl_quan('Quán Hai'));
update public.stores set verify_asked_at = now() where id = t.id('sl-s1'); reset role;
insert into private.store_hits select t.id('sl-s1'), 'view', (now() at time zone 'Asia/Macau')::date - d, 'dau' || d from unnest(array[1, 2, 9]) d;
select t.login('SLX'); select public.log_store_hit(t.id('sl-s2'), 'view'); reset role;
select t.is('dấu băm quá hai ngày của cửa hàng khác cũng bị xóa', not exists (select 1 from private.store_hits where day < (now() at time zone 'Asia/Macau')::date - 1));
select t.is('hôm qua còn giữ, hôm nay đã đếm', (select count(*) = 2 from private.store_hits));

select t.login('SLQ'); select t.denied('quản trị viên không sửa thẳng được dòng của chủ quán', $$update public.stores set verify_asked_at = null where id = t.id('sl-s1')$$);
select t.login('SLC'); select t.is('chủ quán không gọi được hàm quản trị', t.code($$select public.dismiss_visit_request(t.id('sl-s1'))$$) = '42501');
select t.login('guest'); select t.is('khách không gọi được', t.code($$select public.dismiss_visit_request(t.id('sl-s1'))$$) = '42501');
select t.login('SLQ'); select t.is('quản trị viên bỏ lời xin ghé được', t.code($$select public.dismiss_visit_request(t.id('sl-s1'))$$) = 'ok'); reset role;
select t.is('hết chờ, không tự thành đã xác minh', (select verify_asked_at is null and not is_verified from public.stores where id = t.id('sl-s1')));

-- ---------------------------------------------------------------- 4. Quanh đây
select value as khoa from private.app_secret where name = 'push_key' \gset
create function t.sl_cu() returns text language sql as $$ select t.code('update private.near set claimed_at = now() - interval ''5 minutes''') $$;
select t.login('SLN'); select public.near_put('{"mood":"nhau","body":"Tối nay ai rảnh ra ngồi chơi","lat":22.19,"lng":113.55,"hours":2,"adult":true,"all":true}') as luot \gset
reset role;
select public.near_brain_next(:'khoa') as doc \gset
select t.is('AI nhận lời nhắn để đọc', jsonb_array_length(:'doc') = 1);
select t.is('đang đọc thì không đưa lần nữa', public.near_brain_next(:'khoa') = '[]');
select t.sl_cu(); truncate net.sent; select private.near_sweep();
select t.is('gọi AI hỏng: lịch mỗi phút đánh thức lại', exists (select 1 from net.sent where body->>'kind' = 'near'));
select t.is('gọi AI hỏng: lời nhắn được đưa lại', jsonb_array_length(public.near_brain_next(:'khoa')) = 1);
select t.sl_cu();
select t.is('lần thứ ba vẫn đưa', jsonb_array_length(public.near_brain_next(:'khoa')) = 1);
select t.sl_cu(); delete from private.throttle where key = 'near:retry'; truncate net.sent; select private.near_sweep();
select t.is('quá ba lần thì thôi, không thử mãi', public.near_brain_next(:'khoa') = '[]' and not exists (select 1 from net.sent where body->>'kind' = 'near'));
select t.login('SLN'); select public.near_say(:'luot', 'note', 'Đổi sang quán khác nhé'); reset role;
select public.near_brain_next(:'khoa') as doc \gset
select t.is('chủ viết thêm thì được đọc lại', jsonb_array_length(:'doc') = 1);
select t.login('SLN'); select public.near_say(:'luot', 'note', 'Viết thêm trong lúc AI đang đọc'); reset role;
select t.is('báo đã đọc bản cũ', t.code(format('select public.near_brain_done(%L, %L::jsonb)', :'khoa', :'doc')) = 'ok');
select public.near_brain_next(:'khoa') as doc \gset
select t.is('bản mới chưa bị tính là đã đọc', :'doc' ~ 'trong lúc AI đang đọc');
select t.is('báo đã đọc', t.code(format('select public.near_brain_done(%L, %L::jsonb)', :'khoa', :'doc')) = 'ok');
select t.sl_cu();
select t.is('đọc xong thì thôi hẳn', public.near_brain_next(:'khoa') = '[]' and (select is_read from private.near where id = :'luot'));
select t.login('SLX'); select t.is('thành viên không báo đã đọc được', t.code($$select public.near_brain_done('x', '[]')$$) = '42501'); reset role;
delete from private.near;

-- ---------------------------------------------------------------- 6. Ảnh của nơi đã gửi duyệt
create function t.sl_noi(f text) returns text language sql stable as $$ select t.id('SLP') || '/' || f $$;
create function t.sl_tai(f text) returns text language sql stable as $$ select format('insert into storage.objects (bucket_id, name) values (''listing-images'', %L)', t.sl_noi(f)) $$;
grant execute on function t.sl_noi(text), t.sl_tai(text) to authenticated;
insert into auth.users (id) values (t.id('SLP')) on conflict do nothing; -- người gửi mới: các mục trên đã xóa một số tài khoản
select t.login('SLP');
select t.allowed('tải ảnh của nơi muốn đề xuất', t.sl_tai('noi.jpg'));
select public.suggest_spot(t.id('sl-noi'), jsonb_build_object('name', 'Quán thử ảnh', 'kind', 'quan-an', 'about', '', 'area', 'taipa', 'address', 'Rua de Teste 1', 'latitude', 22.15, 'longitude', 113.56, 'photo', t.sl_noi('noi.jpg')));
select t.allowed('tệp còn đó thì quy tắc cho qua để kho báo trùng', t.sl_tai('noi.jpg'));
delete from storage.objects where name = t.sl_noi('noi.jpg');
select t.denied('xóa rồi thì không tải ảnh khác đúng tên đó được', t.sl_tai('noi.jpg'));
select t.allowed('ảnh tên khác vẫn tải được', t.sl_tai('khac.jpg'));
reset role; delete from storage.objects where name like t.id('SLP') || '/%'; delete from public.places where id = t.id('sl-noi');

select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
