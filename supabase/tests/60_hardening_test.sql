-- Chống spam, số điện thoại, kho ảnh, quyền thừa. H, I: hai người dùng; J: quản trị viên.
reset role; truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['H','I','J']) k;
insert into public.user_roles values (t.id('J'), 'admin');
insert into public.posts (id, author_id, topic, content) values (t.id('bai-i'), t.id('I'), 'share', 'bài của I');
-- Chạy một câu nhiều lần, trả về số lần qua được và mã lỗi đầu tiên.
create function t.burst(p_sql text, p_n int) returns text language plpgsql as $$ declare n int := 0; begin for i in 1..p_n loop begin execute replace(p_sql, '$i', i::text); n := n + 1; exception when others then return n || ' ' || sqlstate; end; end loop; return n || ' ok'; end $$; grant execute on function t.burst(text, int) to authenticated;

select t.login('H');
select t.is('20 tin mỗi giờ', t.burst($$insert into public.listings (owner_id, category_id, title, price, status) values (t.id('H'), 'cong-nghe', 'Tin thử $i', 5, 'published')$$, 25) = '20 PT429');
select t.is('xóa tin rồi đăng lại vẫn tính', t.code($$delete from public.listings where owner_id = t.id('H')$$) = 'ok' and t.code($$insert into public.listings (owner_id, category_id, title) values (t.id('H'), 'cong-nghe', 'Tin nữa')$$) = 'PT429');
select t.is('20 bài mỗi giờ', t.burst($$insert into public.posts (author_id, topic, content) values (t.id('H'), 'share', 'bài $i')$$, 25) = '20 PT429');
select t.is('sửa bài không tính', t.burst($$update public.posts set content = 'sửa $i' where author_id = t.id('H')$$, 30) = '30 ok');
select t.is('100 bình luận mỗi giờ', t.burst($$insert into public.post_comments (post_id, author_id, content) values (t.id('bai-i'), t.id('H'), 'bl $i')$$, 105) = '100 PT429');
select t.is('theo dõi rồi bỏ liên tục', t.burst($$with a as (insert into public.user_follows (follower_id, following_id) values (t.id('H'), t.id('I')) returning 1) select * from a; delete from public.user_follows where follower_id = t.id('H')$$, 125) = '120 PT429');
select t.login('I');
select t.is('người khác không bị ảnh hưởng', t.code($$insert into public.listings (id, owner_id, category_id, title, price, status) values (t.id('tin-i'), t.id('I'), 'cong-nghe', 'Tin của I', 5, 'published')$$) = 'ok' and t.code($$insert into public.listing_contacts (listing_id, phone) values (t.id('tin-i'), '+853 0000 7777')$$) = 'ok');
select t.is('tin của I vẫn tự có mục trong dòng tin', exists (select 1 from public.posts where listing_id = t.id('tin-i')));
select t.is('chủ tin xem số của mình không giới hạn', t.burst($$select * from public.listing_contact(t.id('tin-i'))$$, 70) = '70 ok');

select t.login('guest');
select t.is('khách không gọi được', t.code($$select * from public.listing_contact(t.id('tin-i'))$$) = '42501');
select t.is('khách vẫn đọc bài và tin công khai', exists (select 1 from public.posts where id = t.id('bai-i')) and exists (select 1 from public.listings where id = t.id('tin-i')) and exists (select 1 from public.posts where listing_id = t.id('tin-i')));
select t.login('J');
select t.is('quản trị viên cũng không tải được bảng số điện thoại', not exists (select 1 from public.listing_contacts));
select t.login('H');
select t.is('không đọc thẳng bảng số', not exists (select 1 from public.listing_contacts));
select t.is('60 số mỗi giờ', t.burst($$select * from public.listing_contact(t.id('tin-i'))$$, 65) = '60 PT429');
select t.denied('tự xóa bộ đếm', $$delete from private.throttle$$);
select t.denied('tự gọi hàm đếm', $$select private.count_action('x', 1, 1)$$);
select t.denied('sửa danh mục', $$update public.categories set name = 'x'$$);
select t.denied('thêm danh mục', $$insert into public.categories (id, name) values ('x', 'x')$$);
select t.is('200 ảnh mỗi giờ', t.burst($$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('H') || '/$i.jpg')$$, 205) = '200 42501');
select t.is('kho bài viết dùng chung mức', t.code($$insert into storage.objects (bucket_id, name) values ('post-images', t.id('H') || '/x.jpg')$$) = '42501');
reset role; update storage.objects set created_at = now() - interval '2 hours' where name like t.id('H') || '/%';
select t.login('H');
select t.is('giờ sau lại tải được, tới 600 ảnh', t.code($$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('H') || '/y.jpg')$$) = 'ok');
reset role; insert into storage.objects (bucket_id, name, created_at) select 'post-images', t.id('H') || '/cu' || g || '.jpg', now() - interval '3 days' from generate_series(1, 399) g;
select t.login('H');
select t.is('đủ 600 ảnh thì dừng', t.code($$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('H') || '/z.jpg')$$) = '42501');
select t.login('I');
select t.is('mức của người này không tính cho người kia', t.code($$insert into storage.objects (bucket_id, name) values ('listing-images', t.id('I') || '/1.jpg')$$) = 'ok');

reset role; update private.throttle set resets_at = now() - interval '1 second';
select t.login('H');
select t.is('hết giờ thì đăng lại được', t.code($$insert into public.listings (owner_id, category_id, title) values (t.id('H'), 'cong-nghe', 'Tin giờ sau')$$) = 'ok');
reset role;
-- Policy đọc bài viết được viết lại cho nhanh: phải cho đúng kết quả như hàm can_view, với mọi người xem và mọi loại bài.
insert into public.posts (author_id, topic, content, visibility, status) select t.id(a), 'share', 'so', v, s from unnest(array['H','I']) a, unnest(enum_range(null::public.post_visibility)) v, unnest(enum_range(null::public.content_status)) s;
insert into public.user_follows values (t.id('H'), t.id('I')); update public.profiles set is_public = false where id = t.id('H'); update public.listings set is_hidden = true where id = t.id('tin-i');
create function t.same_view() returns boolean language plpgsql as $$ declare a uuid[]; b uuid[]; begin select array_agg(id order by id) into a from public.posts; select array_agg(id order by id) into b from t.all_posts() p where private.can_view(p.author_id, p.post_type, p.visibility, p.status, p.listing_id); return a is not distinct from b; end $$;
create function t.all_posts() returns setof public.posts language sql stable security definer as $$ select * from public.posts $$; grant execute on function t.same_view(), t.all_posts() to anon, authenticated;
select t.is('có đủ loại bài để so', (select count(*) from public.posts where content = 'so') = 18);
select t.login('guest'); select t.is('policy mới giống can_view: khách', t.same_view());
select t.login('H'); select t.is('policy mới giống can_view: H (theo dõi I, hồ sơ kín)', t.same_view());
select t.login('I'); select t.is('policy mới giống can_view: I', t.same_view());
select t.login('J'); select t.is('policy mới giống can_view: quản trị viên', t.same_view());
reset role;
select t.is('không còn policy nào hỏi auth.uid() theo từng dòng', not exists (select 1 from pg_policies where schemaname = 'public' and coalesce(qual, '') || coalesce(with_check, '') ~ '(?<!SELECT )auth\.uid\(\)'));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
