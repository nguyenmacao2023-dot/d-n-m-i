-- Kiểm thử security_fixes.sql. Chạy trên database chưa vá thì có mục hỏng: đó là bằng chứng lỗi có thật. SA nạn nhân, SX kẻ phá, STG thương gia.
reset role; truncate t.log; delete from private.throttle; delete from net.sent;
insert into auth.users (id) select t.id(k) from unnest(array['SA','SX','STG']) k;
insert into public.user_roles values (t.id('STG'), 'merchant');
create function t.tim(k text) returns int language sql security definer as $$ select favorite_count from public.listings where id = t.id(k) $$;
create function t.theo(k text) returns int language sql security definer as $$ select follower_count from public.stores where id = t.id(k) $$;
grant execute on function t.tim(text), t.theo(text) to anon, authenticated;

select t.login('SA'); select public.save_listing(t.id('tin-sa'), t.data('5'), '{}');
select t.login('STG'); select public.save_store(t.id('shop-1'), t.shop()), public.save_store(t.id('shop-2'), t.shop());
select t.login('SX'); select public.save_listing(t.id('tin-sx'), t.data('5'), '{}');
select t.is('lưu tin như thường', t.code($$insert into public.favorites (user_id, listing_id) values (t.id('SX'), t.id('tin-sa')) on conflict do nothing$$) = 'ok' and t.tim('tin-sa') = 1);
select t.is('gửi lại không đếm hai lần', t.code($$insert into public.favorites (user_id, listing_id) values (t.id('SX'), t.id('tin-sa')) on conflict do nothing$$) = 'ok' and t.tim('tin-sa') = 1);
select t.is('bỏ lưu', t.code($$delete from public.favorites where listing_id = t.id('tin-sa')$$) = 'ok' and t.tim('tin-sa') = 0);
do $$ begin for i in 1..5 loop
  insert into public.favorites (user_id, listing_id) values (t.id('SX'), t.id('tin-sx'));
  perform t.code($q$update public.favorites set listing_id = t.id('tin-sa') where user_id = t.id('SX')$q$);
  delete from public.favorites where user_id = t.id('SX');
  insert into public.store_follows (user_id, store_id) values (t.id('SX'), t.id('shop-1'));
  perform t.code($q$update public.store_follows set store_id = t.id('shop-2') where user_id = t.id('SX')$q$);
  delete from public.store_follows where user_id = t.id('SX');
end loop; end $$;
select t.is('không kéo được số lượt lưu của tin người khác xuống', t.tim('tin-sa') = 0);
select t.is('không tự bơm được số lượt lưu của mình', t.tim('tin-sx') = 0);
select t.is('không sửa được số người theo dõi cửa hàng', t.theo('shop-1') = 0 and t.theo('shop-2') = 0);

select t.is('ảnh đúng chỗ vẫn tải được', t.code($$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('SX') || '/' || gen_random_uuid() || '.jpg'), ('chat-images', t.id('SX') || '/a.jpg'), ('post-images', t.id('SX') || '/a.jpg'), ('chat-media', t.id('SX') || '/a.webm')$$) = 'ok');
select t.is('không tải được vào thư mục con', t.code($$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('SX') || '/con/a.jpg')$$) = '42501');
select t.is('không tải được đuôi lạ', t.code($$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('SX') || '/a.html')$$) = '42501');
select t.is('tin nhận ảnh đúng dạng', t.code($$insert into public.listing_images (listing_id, storage_path, sort_order) values (t.id('tin-sx'), t.id('SX') || '/sx1.jpg', 0)$$) = 'ok');
select t.is('đường dẫn ảnh không đi ra ngoài thư mục', t.code($$insert into public.listing_images (listing_id, storage_path, sort_order) values (t.id('tin-sx'), t.id('SX') || '/../../x.jpg', 1)$$) = '23514');
select t.is('tên khu vực của tin có giới hạn', t.code($$update public.listings set location_label = repeat('x', 100000) where id = t.id('tin-sx')$$) = '23514');
select t.is('số điện thoại trong hồ sơ có giới hạn', t.code($$update public.profiles set phone = repeat('1', 100000) where id = t.id('SX')$$) = '23514' and t.code($$update public.profiles set phone = '+853 0000 0001' where id = t.id('SX')$$) = 'ok');

select t.is('tiêu đề tin không nhét thêm được khoảng trắng', t.code($$update public.listings set title = title || repeat(' ', 1000) where id = t.id('tin-sx')$$) = '23514' and t.code($$update public.listings set title = 'Xe đạp gấp còn tốt' where id = t.id('tin-sx')$$) = 'ok');
select t.is('số liên hệ của tin không nhét thêm được khoảng trắng', t.code($$insert into public.listing_contacts (listing_id, phone) values (t.id('tin-sx'), '+853 0000 0001' || repeat(' ', 1000)) on conflict (listing_id) do update set phone = excluded.phone$$) = '23514');
select t.is('tên hiển thị không nhét thêm được khoảng trắng', t.code($$update public.profiles set display_name = 'Lan' || repeat(' ', 1000) where id = t.id('SX')$$) = '23514' and t.code($$update public.profiles set display_name = 'Lan' where id = t.id('SX')$$) = 'ok');
select t.login('STG');
select t.is('tên và số của cửa hàng không nhét thêm được khoảng trắng', t.code($$update public.stores set name = name || repeat(' ', 1000) where id = t.id('shop-1')$$) = '23514' and t.code($$update public.stores set phone = '+853 0000 0001' || repeat(' ', 1000) where id = t.id('shop-1')$$) = '23514' and t.code($$update public.stores set phone = '+853 0000 0001' where id = t.id('shop-1')$$) = 'ok');

reset role; insert into private.push_devices (endpoint, user_id, p256dh, auth) values ('https://fcm.googleapis.com/fcm/send/sa', t.id('SA'), repeat('B', 87), repeat('a', 22)); delete from net.sent;
select t.login('SX');
do $$ begin for i in 1..10 loop insert into public.user_follows (follower_id, following_id) values (t.id('SX'), t.id('SA')); delete from public.user_follows where follower_id = t.id('SX'); end loop; end $$;
insert into public.user_follows (follower_id, following_id) values (t.id('SX'), t.id('SA'));
reset role;
select t.is('lần theo dõi đầu có reo', (select count(*) from net.sent) >= 1);
select t.is('theo dõi đi theo dõi lại chỉ reo một lần', (select count(*) from net.sent) = 1);
select t.is('lời báo trong ứng dụng vẫn còn', (select count(*) from public.notifications where recipient_id = t.id('SA') and type = 'follow') = 1);
select t.login('SA'); insert into public.posts (id, author_id, topic, content) values (t.id('bai-sa'), t.id('SA'), 'share', 'chào');
select t.login('SX'); insert into public.post_comments (post_id, author_id, content) values (t.id('bai-sa'), t.id('SX'), 'chào bạn');
reset role; select t.is('bình luận vẫn reo như cũ', (select count(*) from net.sent) = 2);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
