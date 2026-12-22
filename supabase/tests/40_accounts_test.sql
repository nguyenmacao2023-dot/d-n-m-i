-- Tên đăng nhập, mã khôi phục, vai trò và quản trị. N1, N2: tài khoản tên đăng nhập; G: Google; Q: quản trị viên.
reset role; truncate t.log;
grant usage on schema t to service_role; grant all on t.log to service_role; grant execute on all functions in schema t to service_role;
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  (t.id('N1'), 'u11111111111111111111111111111111@account.invalid', '{"display_name":"Thành viên 1234","role":"admin"}', '{"username":"an_nguyen"}'),
  (t.id('G'), 'that@example.com', '{"full_name":"Lê Google","name":"lg"}', '{"provider":"google"}'),
  (t.id('F'), 'fb@example.com', '{"name":"Trần Facebook"}', '{"provider":"facebook"}');
insert into auth.users (id, email) values (t.id('N2'), 'u22222222222222222222222222222222@account.invalid'), (t.id('Q'), 'q@example.com');
update auth.users set raw_app_meta_data = '{"username":"binh"}' where id = t.id('N2'); -- Supabase Auth ghi app_metadata ở bước sau
insert into public.user_roles values (t.id('Q'), 'admin');

select t.is('tên đăng nhập được ghi', (select count(*) from private.accounts where username in ('an_nguyen', 'binh')) = 2);
select t.is('tên hiển thị lấy từ Google', (select display_name from public.profiles where id = t.id('G')) = 'Lê Google');
select t.is('tên hiển thị lấy từ Facebook', (select display_name from public.profiles where id = t.id('F')) = 'Trần Facebook');
update public.profiles set display_name = 'Tên tự đặt' where id = t.id('G');
update auth.users set raw_user_meta_data = '{"full_name":"Lê Google Mới"}' where id = t.id('G');
select t.is('đăng nhập lại không ghi đè tên', (select display_name from public.profiles where id = t.id('G')) = 'Tên tự đặt');
select t.denied('trùng tên thì hủy cả tài khoản', $$insert into auth.users (id, email, raw_app_meta_data) values (t.id('N3'), 'x', '{"username":"binh"}')$$);
select t.denied('tên sai dạng', $$insert into auth.users (id, email, raw_app_meta_data) values (t.id('N3'), 'x', '{"username":"Có Dấu"}')$$);
select t.is('không để lại tài khoản dở', not exists (select 1 from auth.users where id = t.id('N3')) and not exists (select 1 from public.profiles where id = t.id('N3')));

select t.login('guest');
select t.is('đổi tên thành địa chỉ nội bộ', public.login_handle(' AN_Nguyen ') = 'u11111111111111111111111111111111@account.invalid');
select t.is('tên lạ vẫn ra địa chỉ cùng dạng, ổn định', public.login_handle('khongco') ~ '^u[0-9a-f]{32}@account\.invalid$' and public.login_handle('khongco') = public.login_handle('khongco') and public.login_handle('khongco') <> public.login_handle('khongco2'));
select t.is('email thật không lộ', public.login_handle('that@example.com') not like '%example.com');
select t.denied('khách đọc bảng tên', 'select * from private.accounts');
select t.denied('khách đọc khóa băm', 'select * from private.app_secret');
do $$ declare f text; k text; begin foreach k in array array['guest', 'N1'] loop perform t.login(k); foreach f in array array[
  'select public.account_name_taken(''binh'')', 'select public.account_set_recovery(t.id(''N2''), ''x'')', 'select public.account_use_recovery(''binh'', ''x'')', 'select public.account_throttle(''k'', 1, 60)'] loop perform t.denied(k || ' gọi hàm máy chủ: ' || f, f); end loop; end loop; end $$;

select set_config('role', 'service_role', false);
select t.is('biết tên đã dùng', public.account_name_taken('binh') and not public.account_name_taken('binh2'));
select t.allowed('đặt mã khôi phục', $$select public.account_set_recovery(t.id('N2'), 'hash-dung')$$);
select t.denied('đặt mã cho tài khoản Google', $$select public.account_set_recovery(t.id('G'), 'x')$$);
select t.is('mã sai không được', public.account_use_recovery('binh', 'hash-sai') is null);
select t.is('mã của người khác không được', public.account_use_recovery('an_nguyen', 'hash-dung') is null);
select t.is('chưa có mã thì không dùng mã rỗng', public.account_use_recovery('an_nguyen', null) is null);
select t.is('mã đúng', public.account_use_recovery('binh', 'hash-dung') = t.id('N2'));
select t.is('mã chỉ dùng một lần', public.account_use_recovery('binh', 'hash-dung') is null);
select t.is('đếm số lần thử', public.account_throttle('k', 2, 60) and public.account_throttle('k', 2, 60) and not public.account_throttle('k', 2, 60) and public.account_throttle('k2', 2, 60));

select t.login('N1');
select t.is('tài khoản của mình', (select username = 'an_nguyen' and role = 'user' and not has_recovery from public.my_account()));
select t.is('vai trò gửi lúc đăng ký bị bỏ qua', (select role from public.public_authors where id = t.id('N1')) = 'user');
do $$ declare q text; begin foreach q in array array[
  $q$insert into public.user_roles values (t.id('N1'), 'admin')$q$, $q$insert into public.user_roles values (t.id('N1'), 'merchant')$q$, $q$update public.user_roles set user_id = t.id('N1')$q$, 'delete from public.user_roles',
  $q$select public.set_user_role(t.id('N1'), 'admin')$q$, $q$select public.set_user_role(t.id('N1'), 'merchant')$q$, $q$select public.set_user_role(t.id('Q'), 'user')$q$, $q$update public.public_authors set role = 'admin'$q$, $q$update public.public_authors set display_name = 'x'$q$,
  'select * from public.admin_members()', 'select * from public.admin_reports()', $q$select public.moderate_content('listing', t.id('x'), true)$q$, $q$select public.review_report(t.id('x'), 'resolved')$q$, 'select * from private.role_log'] loop perform t.denied('thành viên: ' || q, q); end loop; end $$;
select t.denied('thành viên mở cửa hàng', $$insert into public.stores (owner_id, name) values (t.id('N1'), 'Tiệm')$$);
select t.denied('sửa hồ sơ người khác', $$update public.profiles set display_name = 'phá' where id = t.id('N2')$$);
select t.login('guest');
select t.denied('khách xem thành viên', 'select * from public.admin_members()');
select t.denied('khách cấp quyền', $$select public.set_user_role(t.id('N1'), 'admin')$$);

select t.login('Q');
select t.is('quản trị tìm theo tên đăng nhập', (select array_agg(id) from public.admin_members('an_ng')) = array[t.id('N1')]);
select t.is('quản trị tìm không dấu', exists (select 1 from public.admin_members('tran face') where id = t.id('F')));
select t.denied('tự đổi vai trò của mình', $$select public.set_user_role(t.id('Q'), 'user')$$);
select t.denied('người không tồn tại', $$select public.set_user_role(t.id('khong-co'), 'merchant')$$);
select t.allowed('cấp thương gia', $$select public.set_user_role(t.id('N1'), 'merchant')$$);
select t.allowed('cấp quản trị', $$select public.set_user_role(t.id('N2'), 'admin')$$);
select t.login('N1');
select t.is('vai trò mới có ngay', (select role from public.my_account()) = 'merchant');
select t.allowed('thương gia mở cửa hàng', $$insert into public.stores (owner_id, name) values (t.id('N1'), 'Tiệm An')$$);
select t.denied('thương gia mở cửa hàng cho người khác', $$insert into public.stores (owner_id, name) values (t.id('G'), 'Tiệm')$$);
select t.denied('thương gia tự lên quản trị', $$select public.set_user_role(t.id('N1'), 'admin')$$);
select t.denied('thương gia xem thành viên', 'select * from public.admin_members()');
select t.login('N2');
select t.allowed('quản trị mới hạ quyền người khác', $$select public.set_user_role(t.id('N1'), 'user')$$);
select t.login('N1');
select t.is('bị hạ quyền có hiệu lực ngay', (select role from public.my_account()) = 'user');
select t.denied('hết quyền mở cửa hàng', $$insert into public.stores (owner_id, name) values (t.id('N1'), 'Tiệm 2')$$);

-- Báo cáo: thấy nội dung, ẩn, xử lý
select t.allowed('N1 viết bài', $$insert into public.posts (id, author_id, topic, content) values (t.id('bai-n1'), t.id('N1'), 'share', 'nội dung bị báo cáo')$$);
select t.login('G');
select t.allowed('G báo cáo', $$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('G'), 'post', t.id('bai-n1'), 'spam')$$);
select t.login('Q');
select t.is('quản trị thấy báo cáo kèm nội dung', exists (select 1 from public.admin_reports() where target_id = t.id('bai-n1') and content = 'nội dung bị báo cáo' and reporter_name = 'Tên tự đặt' and not is_hidden));
select t.allowed('ẩn bài', $$select public.moderate_content('post', t.id('bai-n1'), true)$$);
select t.allowed('đóng báo cáo', $$select public.review_report((select id from public.admin_reports() where target_id = t.id('bai-n1')), 'resolved')$$);
select t.is('chuyển sang mục đã xử lý', not exists (select 1 from public.admin_reports() where target_id = t.id('bai-n1')) and exists (select 1 from public.admin_reports(false) where target_id = t.id('bai-n1') and is_hidden));
select t.login('guest');
select t.is('khách không thấy bài đã ẩn', not exists (select 1 from public.posts where id = t.id('bai-n1')));
reset role;
select t.is('mọi lần đổi quyền đều có nhật ký', (select count(*) from private.role_log) = 3);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
