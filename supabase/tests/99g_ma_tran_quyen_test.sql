-- Ma trận quyền: khách, thành viên, người bị chặn, thương gia, quản trị viên. Khóa lại trạng thái hiện tại: bảng, cột hay hàm mới mở quyền rộng hơn thì bài này hỏng.
-- VA nạn nhân (hồ sơ riêng tư), VX thành viên lạ, VB người bị VA chặn, VT thương gia, VQ quản trị viên.
reset role; truncate t.log; delete from private.throttle;

-- ---- 1. Hàm
select t.is('khách chỉ gọi được login_handle, và submit_quick_post khi có Đăng nhanh', (select array_remove(array_agg(p.proname::text), 'submit_quick_post') from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
  and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')) = array['login_handle']);
select t.is('thành viên không gọi được hàm của máy chủ', not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'account\_%' or proname in ('push_job', 'push_drop', 'push_vapid')) and has_function_privilege('authenticated', oid, 'execute')));
select t.is('mọi hàm trong public và private đều khóa search_path', not exists (select 1 from pg_proc p where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.proconfig is distinct from array['search_path=""'] and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')));
select t.is('hàm private mở cho thành viên đúng danh sách', (select array_agg(proname::text order by proname) from pg_proc where pronamespace = 'private'::regnamespace and has_function_privilege('authenticated', oid, 'execute'))
  = array['can_upload', 'can_upload_chat', 'can_upload_chat_media', 'can_view', 'can_view_chat_image', 'can_view_post', 'chat_image_sent', 'fold', 'is_admin', 'is_merchant', 'is_public_profile', 'valid_hours']);
select t.is('hàm admin nào cũng tự kiểm tra quyền', not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and (proname ~ '^(admin_|review_)' or proname in ('moderate_content', 'set_user_role', 'set_store_verified')) and prosrc !~ 'if not private\.is_admin\(\) then raise'));

-- ---- 2. Bảng và cột
select t.is('khách không ghi được bảng hay cột nào', not exists (select 1 from information_schema.column_privileges where grantee = 'anon' and table_schema in ('public', 'private') and privilege_type <> 'SELECT'));
select t.is('không ai chạm được bảng private', not exists (select 1 from information_schema.column_privileges where grantee in ('anon', 'authenticated', 'PUBLIC') and table_schema = 'private'));
select t.is('khách chỉ đọc đúng các bảng công khai', (select array_agg(distinct table_name::text order by table_name::text) from information_schema.column_privileges where grantee = 'anon' and table_schema = 'public')
  = array['categories', 'feed_items', 'listing_images', 'listings', 'places', 'post_comments', 'post_media', 'posts', 'profiles', 'public_authors', 'store_categories', 'stores']);
create function t.ghi(p_table text, p_type text) returns text language sql stable as $$ select string_agg(column_name, ' ' order by column_name) from information_schema.column_privileges where grantee = 'authenticated' and table_schema = 'public' and table_name = p_table and privilege_type = p_type $$;
select t.is('cột tự sửa được của tin', t.ghi('listings', 'UPDATE') = 'area category_data category_id currency description is_available location_label price price_max price_unit status store_id title');
select t.is('cột tự sửa được của hồ sơ', t.ghi('profiles', 'UPDATE') = 'avatar_url bio display_name is_public phone preferred_currency whatsapp' and t.ghi('profiles', 'SELECT') !~ 'phone|whatsapp');
select t.is('cột tự sửa được của cửa hàng', t.ghi('stores', 'UPDATE') !~ 'owner_id|is_verified|is_hidden|follower_count');
select t.is('không ghi thẳng được vai trò, chat, địa điểm, đơn xin', not exists (select 1 from information_schema.column_privileges where grantee = 'authenticated' and table_schema = 'public' and table_name in ('user_roles', 'conversations', 'messages', 'places', 'merchant_requests') and privilege_type in ('INSERT', 'UPDATE')));

-- ---- 3. Dữ liệu của VA
insert into auth.users (id) select t.id(k) from unnest(array['VA','VX','VB','VT','VQ']) k;
insert into public.user_roles values (t.id('VT'), 'merchant'), (t.id('VQ'), 'admin');
select t.login('VA');
update public.profiles set phone = '+853 9999 0001', bio = 'giới thiệu kín', is_public = false where id = t.id('VA');
insert into public.posts (id, author_id, topic, content, visibility) values (t.id('va-kin'), t.id('VA'), 'share', 'bài kín', 'private'), (t.id('va-theo'), t.id('VA'), 'share', 'bài người theo dõi', 'followers');
select public.save_listing(t.id('va-tin'), t.data('5', '+853 9999 0002'), '{}');
insert into public.favorites (user_id, listing_id) values (t.id('VA'), t.id('va-tin'));
insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('VA'), 'profile', t.id('VX'), 'spam');
insert into public.user_blocks (blocker_id, blocked_id) values (t.id('VA'), t.id('VB'));
select public.suggest_place(t.id('va-noi'), t.noi());
select public.request_merchant('Quán VA', 'Bán bún chả ở Taipa');
select t.login('VT'); select public.save_store(t.id('vt-shop'), t.shop());
reset role;
insert into public.conversations (id, buyer_id, seller_id, last_message_at) values (t.id('va-vt'), t.id('VA'), t.id('VT'), now());
insert into public.messages (conversation_id, sender_id, body, client_id) values (t.id('va-vt'), t.id('VA'), 'tin nhắn kín', t.id('m1'));
insert into storage.objects (bucket_id, name) values ('chat-images', t.id('VA') || '/kin.jpg'), ('post-images', t.id('VA') || '/kin.jpg'), ('chat-media', t.id('VA') || '/kin.mp4');

-- ---- 4. Mỗi vai thử đọc và sửa thứ không phải của mình. VQ chỉ khác ở phần quản trị viên được phép.
create function t.kin(k text) returns void language plpgsql as $$
declare v_admin boolean := k = 'VQ'; q record;
begin
  perform t.login(k);
  for q in select * from (values
    ('hồ sơ riêng tư', $q$select 1 from public.profiles where id = t.id('VA')$q$, true),
    ('bài kín và bài cho người theo dõi', $q$select 1 from public.posts where author_id = t.id('VA') and post_type = 'community'$q$, true),
    ('báo cáo của người khác', $q$select 1 from public.reports where reporter_id = t.id('VA')$q$, true),
    ('số điện thoại qua bảng hồ sơ', $q$select phone from public.profiles$q$, false),
    ('bảng số điện thoại tin đăng', $q$select 1 from public.listing_contacts where listing_id = t.id('va-tin')$q$, false),
    ('tin nhắn', $q$select 1 from public.messages where conversation_id = t.id('va-vt')$q$, false),
    ('cuộc trò chuyện', $q$select 1 from public.conversations where id = t.id('va-vt')$q$, false),
    ('tin đã lưu', $q$select 1 from public.favorites where user_id = t.id('VA')$q$, false),
    ('danh sách chặn', $q$select 1 from public.user_blocks where blocker_id = t.id('VA')$q$, false),
    ('người đề xuất địa điểm', $q$select submitted_by from public.places$q$, false),
    ('địa điểm chưa duyệt', $q$select id from public.places where id = t.id('va-noi')$q$, false),
    ('đơn xin làm thương gia', $q$select 1 from public.merchant_requests where user_id = t.id('VA')$q$, false),
    ('thông báo của người khác', $q$select 1 from public.notifications where recipient_id <> auth.uid() or auth.uid() is null$q$, false),
    ('vai trò của người khác', $q$select 1 from public.user_roles where user_id <> auth.uid() or auth.uid() is null$q$, false),
    ('tệp riêng tư', $q$select 1 from storage.objects where name like t.id('VA') || '/kin.%'$q$, false),
    ('ảnh đại diện của hồ sơ riêng tư', $q$select 1 from public.public_authors where id = t.id('VA') and avatar_url is not null$q$, true),
    ('email đăng nhập', $q$select email from auth.users$q$, false),
    ('tên đăng nhập', $q$select username from private.accounts$q$, false),
    ('sửa hồ sơ người khác', $q$update public.profiles set bio = 'x' where id = t.id('VA')$q$, false),
    ('tự xưng là người khác khi đăng tin', $q$insert into public.listings (owner_id, category_id, title) values (t.id('VA'), 'tim-tro', 'Giả danh VA')$q$, false),
    ('chuyển chủ tin', $q$update public.listings set owner_id = auth.uid() where id = t.id('va-tin')$q$, false),
    ('sửa tin người khác', $q$update public.listings set title = 'đổi tên tin' where id = t.id('va-tin')$q$, false),
    ('xóa tin người khác', $q$delete from public.listings where id = t.id('va-tin')$q$, false),
    ('ghi đè tin người khác qua save_listing', $q$select public.save_listing(t.id('va-tin'), t.data('1'), '{}')$q$, false),
    ('ghi đè bài người khác qua save_post', $q$select public.save_post(t.id('va-kin'), 'share', 'x', 'public', '{}')$q$, false),
    ('tự đặt cờ của tin', $q$update public.listings set is_featured = true$q$, false),
    ('tự thêm vai trò', $q$insert into public.user_roles values (auth.uid(), 'admin')$q$, false),
    ('tự đổi vai trò', $q$select public.set_user_role(auth.uid(), 'admin')$q$, false),
    ('gửi tin vào cuộc trò chuyện của người khác', $q$select public.send_message(t.id('va-vt'), 'x', gen_random_uuid())$q$, false),
    ('đánh dấu đã đọc hộ', $q$select public.mark_conversation_read(t.id('va-vt'))$q$, false),
    ('gọi vào cuộc trò chuyện của người khác', $q$select public.start_call(gen_random_uuid(), t.id('va-vt'), 'v=0')$q$, false),
    ('tự duyệt đơn, xem đơn', $q$select * from public.admin_merchant_requests()$q$, true),
    ('xem báo cáo quản trị', $q$select * from public.admin_reports(true)$q$, true),
    ('tìm thành viên', $q$select * from public.admin_members('')$q$, true),
    ('xem địa điểm chờ duyệt', $q$select * from public.admin_places()$q$, true)
  ) x(name, code, for_admin) loop
    if v_admin and q.for_admin then perform t.allowed('VQ được phép: ' || q.name, q.code) where q.name !~ 'ảnh đại diện'; else perform t.denied(k || ' không được: ' || q.name, q.code); end if;
  end loop;
  -- Thương gia VT ở trong cuộc trò chuyện nên thử riêng bên dưới.
end $$;
select t.kin(k) from unnest(array['guest', 'VX', 'VB', 'VQ']) k;
select t.login('VT');
select t.is('người trong cuộc đọc được tin nhắn', (select count(*) from public.messages where conversation_id = t.id('va-vt')) = 1);
select t.denied('thương gia không đọc hồ sơ riêng tư', $$select 1 from public.profiles where id = t.id('VA')$$);
select t.denied('thương gia không đọc tệp chat chưa gửi', $$select 1 from storage.objects where name like t.id('VA') || '/kin.%'$$);
select t.denied('thương gia không vào được phần quản trị', $$select * from public.admin_members('')$$);
select t.login('VX');
select t.denied('không sửa cửa hàng người khác', $$update public.stores set phone = '+853 0000 0009' where id = t.id('vt-shop')$$);
select t.denied('không ghi đè cửa hàng qua save_store', $$select public.save_store(t.id('vt-shop'), t.shop())$$);
select t.denied('không gắn tin vào cửa hàng người khác', $$select public.save_listing(gen_random_uuid(), t.data('5') || jsonb_build_object('store_id', t.id('vt-shop')), '{}')$$);
select t.denied('không thêm danh mục cho cửa hàng người khác', $$insert into public.store_categories values (t.id('vt-shop'), 'am-thuc')$$);
select t.denied('thành viên thường không mở cửa hàng', $$select public.save_store(gen_random_uuid(), t.shop())$$);
select t.login('VB');
select t.is('người bị chặn không mở chat được', t.code($$select public.start_conversation(t.id('va-tin'))$$) = 'CB001');

-- ---- 5. Giới hạn tần suất: xóa rồi làm lại, đổi mã, gửi nhiều dòng một lần đều vẫn bị tính
reset role; delete from private.throttle; select t.login('VX');
select t.is('một lệnh nhiều dòng không vượt được mức 20 tin', t.code($$insert into public.listings (owner_id, category_id, title) select t.id('VX'), 'tim-tro', 'Tin số ' || g from generate_series(1, 21) g$$) = 'PT429');
select t.is('xóa rồi đăng lại vẫn bị tính', t.burst($$with x as (insert into public.posts (author_id, topic, content) values (t.id('VX'), 'share', 'x$i') returning id) select 1 from x$$, 25) like '20%');
select t.is('không tự xóa được bộ đếm', t.code($$delete from private.throttle$$) = '42501' and t.code($$select public.account_throttle('post:' || auth.uid(), 1, -1)$$) = '42501');
reset role; drop function t.ghi(text, text), t.kin(text);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
