-- Kiểm thử authors_private.sql. Chạy trên database chưa vá thì có mục hỏng: đó là bằng chứng.
-- TK0: công khai, chưa đăng gì. TKR: riêng tư, có tin rao. TKT: công khai, có tin rao. TKB: công khai, có bài công khai.
-- TKF: công khai, chỉ có bài cho người theo dõi. TKC: công khai, chỉ bình luận dưới bài của TKB. TKQ: thương gia có cửa hàng. TKA: quản trị viên, chưa đăng gì.
-- TKN: công khai, chỉ có tin nháp và tin bị ẩn.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['TK0','TKR','TKT','TKB','TKF','TKC','TKQ','TKA','TKN']) k on conflict do nothing;
update public.profiles set display_name = 'Tên thật ' || k, avatar_url = t.id(k)::text || '/mat.jpg' from unnest(array['TK0','TKR','TKT','TKB','TKF','TKC','TKQ','TKA','TKN']) k where id = t.id(k);
update public.profiles set is_public = false where id = t.id('TKR');
insert into public.user_roles values (t.id('TKQ'), 'merchant'), (t.id('TKA'), 'admin') on conflict do nothing;
-- Người hỏi thấy gì ở view và ở bảng hồ sơ.
create function t.ten(k text) returns text language sql as $$ select display_name from public.public_authors where id = t.id(k) $$;
create function t.vai(k text) returns text language sql as $$ select role::text from public.public_authors where id = t.id(k) $$;
create function t.anh_tk(k text) returns text language sql as $$ select avatar_url from public.public_authors where id = t.id(k) $$;
create function t.ho_so(k text) returns boolean language sql as $$ select exists (select 1 from public.profiles where id = t.id(k)) $$;
-- Hàm security definer (như hàm soạn lời thông báo đẩy) đọc view thay người gọi.
create function t.ten_may_chu(k text) returns text language sql security definer as $$ select display_name from public.public_authors where id = t.id(k) $$;
grant execute on function t.ten(text), t.vai(text), t.anh_tk(text), t.ho_so(text), t.ten_may_chu(text) to anon, authenticated;

select t.login('TKR'); select public.save_listing(t.id('tk-tin-r'), t.data('100', '+853 0000 5678', 'Tin của hồ sơ riêng tư'), '{}');
select t.login('TKT'); select public.save_listing(t.id('tk-tin-t'), t.data('100', '+853 0000 5678', 'Tin của hồ sơ công khai'), '{}');
select t.login('TKN'); select public.save_listing(t.id('tk-tin-n1'), t.data('100', '+853 0000 5678', 'Tin sẽ bị ẩn'), '{}'); select public.save_listing(t.id('tk-tin-n2'), t.data('100', '+853 0000 5678', 'Tin sẽ thành nháp'), '{}');
select t.login('TKB'); insert into public.posts (id, author_id, topic, content) values (t.id('tk-bai'), t.id('TKB'), 'share', 'Bài công khai của TKB');
select t.login('TKF'); insert into public.posts (id, author_id, topic, content, visibility) values (t.id('tk-bai-f'), t.id('TKF'), 'share', 'Chỉ người theo dõi', 'followers');
select t.login('TKC'); insert into public.post_comments (post_id, author_id, content) values (t.id('tk-bai'), t.id('TKC'), 'Bình luận của TKC');
select t.login('TKQ'); select public.save_store(t.id('tk-quan'), '{"name":"Quán TKQ","store_type":"Quán ăn","area":"taipa","address":"Rua 1","phone":"+853 0000 0001"}');
reset role; select set_config('request.jwt.claim.sub', '', false);
update public.listings set is_hidden = true where id = t.id('tk-tin-n1'); update public.listings set status = 'draft' where id = t.id('tk-tin-n2');
create temp table truoc as select (select count(*) from public.public_authors) as tac_gia; grant select on truoc to anon;

select t.login('guest');
select t.is('khách: người chưa đăng gì thì không lộ tên, ảnh', t.ten('TK0') is null and t.anh_tk('TK0') is null);
select t.is('khách: hồ sơ riêng tư có tin rao cũng không lộ tên', t.ten('TKR') is null);
select t.is('khách: chỉ có bài cho người theo dõi thì không lộ tên', t.ten('TKF') is null);
select t.is('khách: chỉ có tin nháp, tin bị ẩn thì không lộ tên', t.ten('TKN') is null);
select t.is('khách: quản trị viên chưa đăng gì thì không lộ tên lẫn vai trò', t.ten('TKA') is null and t.vai('TKA') = 'user');
select t.is('khách: không đọc được hồ sơ của những người đó qua bảng profiles', not t.ho_so('TK0') and not t.ho_so('TKR') and not t.ho_so('TKF') and not t.ho_so('TKN') and not t.ho_so('TKA'));
select t.is('khách: không liệt kê được tên thành viên', (select count(*) from public.public_authors where display_name like 'Tên thật %') = 4 and (select count(*) from public.profiles where display_name like 'Tên thật %') = 4);
select t.is('khách: người có tin rao công khai vẫn hiện tên và ảnh', t.ten('TKT') = 'Tên thật TKT' and t.anh_tk('TKT') is not null and t.ho_so('TKT'));
select t.is('khách: người có bài công khai vẫn hiện tên', t.ten('TKB') = 'Tên thật TKB' and t.ho_so('TKB'));
select t.is('khách: người bình luận dưới bài công khai vẫn hiện tên', t.ten('TKC') = 'Tên thật TKC');
select t.is('khách: chủ cửa hàng vẫn hiện tên và vai trò', t.ten('TKQ') = 'Tên thật TKQ' and t.vai('TKQ') = 'merchant');
select t.is('khách: view vẫn đủ dòng, câu hỏi lồng không mất tin', (select count(*) from public.public_authors) = (select tac_gia from truoc)
  and exists (select 1 from public.listings l join public.public_authors a on a.id = l.owner_id where l.id = t.id('tk-tin-r') and a.display_name is null and not a.is_public));
select t.is('khách: dòng tin (feed_items) vẫn có tin của hồ sơ riêng tư, tên trống', exists (select 1 from public.feed_items where listing_id = t.id('tk-tin-r') and author_name is null)
  and exists (select 1 from public.feed_items where id = t.id('tk-bai') and author_name = 'Tên thật TKB'));
select t.is('khách: hàm máy chủ (thông báo đẩy) vẫn đọc được tên', t.ten_may_chu('TK0') = 'Tên thật TK0' and t.ten_may_chu('TKR') = 'Tên thật TKR');
select t.is('khách: không sửa được view', t.code($$update public.public_authors set display_name = 'x'$$) in ('42501', '0A000') and t.code($$update public.public_authors set is_public = false$$) = '42501');

-- Nội dung công khai mất đi thì tên cũng thôi hiện; có lại thì hiện lại.
reset role; update public.posts set status = 'hidden' where id = t.id('tk-bai');
select t.login('guest'); select t.is('khách: bài bị ẩn thì tác giả và người bình luận thôi lộ tên', t.ten('TKB') is null and t.ten('TKC') is null);
reset role; update public.posts set status = 'published' where id = t.id('tk-bai'); update public.profiles set is_public = false where id = t.id('TKB');
select t.login('guest'); select t.is('khách: tác giả chuyển riêng tư thì cả người bình luận dưới bài đó cũng thôi lộ tên', t.ten('TKB') is null and t.ten('TKC') is null);
reset role; update public.profiles set is_public = true where id = t.id('TKB');
select t.login('guest'); select t.is('khách: công khai lại thì hiện lại', t.ten('TKB') = 'Tên thật TKB' and t.ten('TKC') = 'Tên thật TKC');

-- Người đã đăng nhập và quản trị viên: y như trước.
select t.login('TK0');
select t.is('thành viên: thấy tên mọi người như cũ', t.ten('TKR') = 'Tên thật TKR' and t.ten('TKF') = 'Tên thật TKF' and t.ten('TKN') = 'Tên thật TKN' and t.ten('TKA') = 'Tên thật TKA' and t.vai('TKA') = 'admin');
select t.is('thành viên: hồ sơ riêng tư vẫn không lộ ảnh, hồ sơ công khai thì có', t.anh_tk('TKR') is null and t.anh_tk('TKF') is not null and t.anh_tk('TK0') is not null);
select t.is('thành viên: đọc hồ sơ công khai như cũ, hồ sơ riêng tư thì không', t.ho_so('TKF') and t.ho_so('TKA') and not t.ho_so('TKR'));
select t.login('TKR'); select t.is('chủ hồ sơ riêng tư thấy tên và ảnh của mình', t.ten('TKR') = 'Tên thật TKR' and t.anh_tk('TKR') is not null and t.ho_so('TKR'));
select t.login('TKA'); select t.is('quản trị viên thấy hết', t.ten('TK0') = 'Tên thật TK0' and t.anh_tk('TKR') is not null and t.ho_so('TKR'));
reset role; select set_config('request.jwt.claim.sub', '', false);
select t.is('máy chủ thấy hết', (select count(*) from public.public_authors where display_name is null) = 0);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
