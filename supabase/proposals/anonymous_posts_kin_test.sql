-- Kiểm thử anonymous_posts_kin.sql. Chạy trên database mới có anonymous_posts.sql thì có mục hỏng: đó là bằng chứng.
-- KD1, KD2: thành viên; KD1 vừa bình luận đứng tên vừa ẩn danh.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['KD1','KD2']) k on conflict do nothing;
create table t.kd (k text primary key, id uuid); grant all on t.kd to anon, authenticated;
create function t.kd(p text) returns uuid language sql stable as $$ select id from t.kd where k = p $$;
create function t.kd_an() returns uuid language sql immutable as $$ select '00000000-0000-4000-8000-00000000a0a0'::uuid $$;
create function t.kd_that(p_id uuid) returns uuid language sql security definer as $$ select user_id from private.anon_authors where kind = 'comment' and id = p_id $$;
grant execute on function t.kd(text), t.kd_an(), t.kd_that(uuid) to anon, authenticated;
select exists (select 1 from information_schema.columns where table_schema = 'private' and table_name = 'anon_authors' and column_name = 'client_id') as da_va \gset

-- ---------------------------------------------------------------- 1. RLS trên bảng người viết thật
select t.is('bảng người viết thật đã bật RLS, không có chính sách nào', (select relrowsecurity from pg_class where oid = 'private.anon_authors'::regclass) and not exists (select 1 from pg_policy where polrelid = 'private.anon_authors'::regclass));
select t.login('KD2'); with x as (insert into public.posts (author_id, topic, content) values (t.id('KD2'), 'share', 'Bài của KD2') returning id) insert into t.kd select 'bai', id from x;
select t.login('KD1'); insert into t.kd select 'an-1', public.add_anon_comment(t.kd('bai'), null, 'KD1 bình luận ẩn danh', t.id('kd-ma-1'));
reset role; grant select on private.anon_authors to authenticated; -- giả một lần cấp quyền nhầm
select t.login('KD2'); select t.is('lỡ cấp quyền đọc bảng thì người thường vẫn không thấy dòng nào', (select count(*) from private.anon_authors) = 0);
reset role; revoke select on private.anon_authors from authenticated;
select t.login('KD1'); select t.is('người viết vẫn thấy nội dung ẩn danh của mình qua my_anon, vẫn xóa được', exists (select 1 from public.my_anon() where id = t.kd('an-1')) and private.mine_anon('comment', t.kd('an-1')));

-- ---------------------------------------------------------------- 2. Mã chống gửi trùng không còn nối bình luận đứng tên với bình luận ẩn danh
select t.is('gửi lại bình luận ẩn danh cùng mã: vẫn chỉ một bình luận', public.add_anon_comment(t.kd('bai'), null, 'KD1 bình luận ẩn danh', t.id('kd-ma-1')) = t.kd('an-1'));
reset role; select t.is('mã của bình luận ẩn danh không nằm ở cột ai cũng đọc được', (select count(*) = 1 and bool_and(client_id is null) from public.post_comments where author_id = t.kd_an() and post_id = t.kd('bai')));
-- Gửi đứng tên, mất câu trả lời, tích ẩn danh rồi gửi lại với cùng mã.
select t.login('KD1'); with x as (insert into public.post_comments (post_id, author_id, content, client_id) values (t.kd('bai'), t.id('KD1'), 'Câu này gửi đứng tên trước', t.id('kd-ma-2')) returning id) insert into t.kd select 'ten', id from x;
insert into t.kd select 'gui-lai', public.add_anon_comment(t.kd('bai'), null, 'Câu này gửi đứng tên trước', t.id('kd-ma-2'));
select t.is('gửi lại bản ẩn danh của câu đã gửi đứng tên: nhận lại chính câu đó, không sinh bản ẩn danh', t.kd('gui-lai') = t.kd('ten'));
select t.login('KD2');
select t.is('người khác: không bình luận ẩn danh nào chung mã với một bình luận đứng tên', not exists (select 1 from public.post_comments a join public.post_comments b on b.client_id = a.client_id and b.id <> a.id where a.author_id = t.kd_an()));
select t.is('hai người dùng cùng một mã vẫn bình luận ẩn danh được, mỗi người một câu', t.code($$select public.add_anon_comment(t.kd('bai'), null, 'KD2 trùng mã với KD1', t.id('kd-ma-1'))$$) = 'ok'
  and t.code($$select public.add_anon_comment(t.kd('bai'), null, 'KD2 không gửi mã', null)$$) = 'ok' and t.code($$select public.add_anon_comment(t.kd('bai'), null, 'KD2 không gửi mã lần hai', null)$$) = 'ok');
reset role; select t.is('người viết thật vẫn được ghi đúng', t.kd_that(t.kd('an-1')) = t.id('KD1') and (select count(*) from private.anon_authors where user_id = t.id('KD2') and kind = 'comment') = 3);
-- Bình luận ẩn danh có từ trước bản vá: mô phỏng dòng cũ rồi chạy đúng hai câu chuyển dữ liệu của tệp.
\if :da_va
  update public.post_comments set client_id = t.id('kd-ma-cu') where id = t.kd('an-1'); update private.anon_authors set client_id = null where id = t.kd('an-1');
  update private.anon_authors a set client_id = c.client_id from public.post_comments c where a.kind = 'comment' and c.id = a.id and c.client_id is not null;
  update public.post_comments set client_id = null where author_id = '00000000-0000-4000-8000-00000000a0a0' and client_id is not null;
  select t.is('bình luận ẩn danh cũ: mã được cất đi, cột công khai để trống', (select client_id is null from public.post_comments where id = t.kd('an-1')) and (select client_id = t.id('kd-ma-cu') from private.anon_authors where id = t.kd('an-1')));
  select t.login('KD1'); select t.is('bình luận ẩn danh cũ: gửi lại cùng mã vẫn không sinh câu mới', public.add_anon_comment(t.kd('bai'), null, 'KD1 bình luận ẩn danh', t.id('kd-ma-cu')) = t.kd('an-1'));
\else
  select t.is('bình luận ẩn danh cũ: mã được cất đi, cột công khai để trống', false);
\endif

-- ---------------------------------------------------------------- 3. Hạn mức thư mục ảnh chung
reset role;
insert into storage.objects (bucket_id, name, owner_id, created_at) select 'listing-images', '00000000-0000-4000-8000-00000000a0a0/kd-' || n || '.jpg', t.id('KD1')::text, now() - interval '2 hours' from generate_series(1, 119) n;
select t.login('KD1');
select t.is('ảnh thứ 120 vào thư mục chung còn được', t.code(format('insert into storage.objects (bucket_id, name, owner_id) values (''listing-images'', ''00000000-0000-4000-8000-00000000a0a0/kd-120.jpg'', %L)', t.id('KD1'))) = 'ok');
select t.is('ảnh thứ 121 bị từ chối', t.code(format('insert into storage.objects (bucket_id, name, owner_id) values (''listing-images'', ''00000000-0000-4000-8000-00000000a0a0/kd-121.jpg'', %L)', t.id('KD1'))) = '42501');
select t.is('thư mục riêng của người đó không bị ảnh hưởng', t.code(format('insert into storage.objects (bucket_id, name, owner_id) values (''listing-images'', %L, %L)', t.id('KD1')::text || '/rieng.jpg', t.id('KD1'))) = 'ok');
select t.login('KD2');
select t.is('người khác vẫn tải lên thư mục chung được', t.code(format('insert into storage.objects (bucket_id, name, owner_id) values (''listing-images'', ''00000000-0000-4000-8000-00000000a0a0/kd2-1.jpg'', %L)', t.id('KD2'))) = 'ok');
reset role;
insert into storage.objects (bucket_id, name, owner_id) select 'listing-images', '00000000-0000-4000-8000-00000000a0a0/kd2-nhanh-' || n || '.jpg', t.id('KD2')::text from generate_series(1, 39) n;
select t.login('KD2');
select t.is('quá 40 ảnh trong một giờ thì chờ', t.code(format('insert into storage.objects (bucket_id, name, owner_id) values (''listing-images'', ''00000000-0000-4000-8000-00000000a0a0/kd2-41.jpg'', %L)', t.id('KD2'))) = '42501');
select t.login('guest'); select t.is('khách không gọi được hàm đếm hạn mức', t.code($$select private.can_upload_anon()$$) in ('42501', '42883'));
reset role;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
