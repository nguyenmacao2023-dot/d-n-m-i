-- Kiểm thử anonymous_posts.sql. Chạy trên database chưa có bản này thì dừng ở mục hỏng đầu tiên: đó là bằng chứng.
-- AD1 viết bài và đăng tin ẩn danh; AD2, AD3 là người khác; ADX chỉ làm việc ẩn danh (để soát xem mã của họ có lọt ra đâu không); ADQ quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
select to_regclass('private.anon_authors') is not null as da_va \gset
\if :da_va
\else
  select 'LỖI: chưa có đăng ẩn danh (bảng private.anon_authors và các hàm)';
  \quit
\endif
\set an '''00000000-0000-4000-8000-00000000a0a0'''
insert into auth.users (id) select t.id(k) from unnest(array['AD1','AD2','AD3','ADX','ADQ']) k on conflict do nothing;
update public.profiles set display_name = 'Tên thật ' || k from unnest(array['AD1','AD2','AD3','ADX','ADQ']) k where id = t.id(k);
insert into public.user_roles values (t.id('ADQ'), 'admin') on conflict do nothing;
create function t.ad_an() returns uuid language sql immutable as $$ select '00000000-0000-4000-8000-00000000a0a0'::uuid $$;
-- Đọc bằng quyền máy chủ, để bài thử soát được cả thứ người thường không thấy.
create function t.ad_bao(p uuid, p_type text default null) returns bigint language sql security definer as $$ select count(*) from public.notifications where recipient_id = p and (p_type is null or type::text = p_type) $$;
create function t.ad_tu(p uuid) returns bigint language sql security definer as $$ select count(*) from public.notifications where actor_id = p $$;
create function t.ad_that(p_kind text, p_id uuid) returns uuid language sql security definer as $$ select user_id from private.anon_authors where kind = p_kind and id = p_id $$;
create function t.ad_tin(k text) returns jsonb language sql as $$ select jsonb_build_object('category_id', 'thanh-ly', 'title', 'Tin ẩn danh ' || k, 'description', 'Bán gấp, còn tốt', 'price', 100, 'currency', 'MOP', 'area', 'taipa', 'category_data', '{"condition":"Mới"}'::jsonb, 'phone', '+853 6200 0000') $$;
-- Người đang đăng nhập đọc được mã tài khoản p_who ở những cột nào của lược đồ public (trừ chính dòng hồ sơ của người đó)?
create function t.ad_lo(p_who uuid) returns text language plpgsql as $$
declare r record; n bigint; v_out text := '';
begin
  for r in select c.table_name, c.column_name from information_schema.columns c where c.table_schema = 'public' and c.data_type in ('uuid', 'text', 'jsonb', 'ARRAY')
      and has_column_privilege(current_user, format('public.%I', c.table_name), c.column_name, 'select') order by 1, 2 loop
    continue when r.table_name in ('profiles', 'public_authors') and r.column_name = 'id';
    begin
      execute format('select count(*) from public.%I where %I::text like %L', r.table_name, r.column_name, '%' || p_who::text || '%') into n;
    exception when others then n := 0; end;
    if n > 0 then v_out := v_out || r.table_name || '.' || r.column_name || ' '; end if;
  end loop;
  return v_out;
end $$;
-- Mã của bài và bình luận do database sinh ra trong lúc thử.
create table t.ad_bl (k text primary key, id uuid); grant all on t.ad_bl to anon, authenticated;
create function t.ad(p text) returns uuid language sql stable as $$ select id from t.ad_bl where k = p $$;
grant execute on function t.ad(text) to anon, authenticated;
grant execute on function t.ad_an(), t.ad_bao(uuid, text), t.ad_tu(uuid), t.ad_that(text, uuid), t.ad_tin(text), t.ad_lo(uuid) to anon, authenticated;

-- ================================================================ 1. Bài viết ẩn danh
select t.login('guest'); select t.is('khách không đăng ẩn danh được', t.code($$select public.save_anon_post(t.id('ad-bai'), 'share', 'x')$$) = '42501' and t.code($$select * from public.my_anon()$$) = '42501');
select t.login('AD1');
select t.is('bài trống bị từ chối', t.code($$select public.save_anon_post(t.id('ad-bai'), 'share', '   ')$$) = '23514');
select t.is('đăng bài ẩn danh', t.code($$select public.save_anon_post(t.id('ad-bai'), 'question', '  Ai biết chỗ đổi tiền?  ')$$) = 'ok');
select t.is('bài đứng tên tài khoản chung, công khai, chữ đã cắt khoảng trắng', exists (select 1 from public.posts where id = t.id('ad-bai') and author_id = t.ad_an() and visibility = 'public' and status = 'published' and content = 'Ai biết chỗ đổi tiền?'));
select t.is('người viết thấy bài trong danh sách của mình', exists (select 1 from public.my_anon() where kind = 'post' and id = t.id('ad-bai')));
select t.is('người viết sửa được bài: kết quả lệnh', t.code($$select public.save_anon_post(t.id('ad-bai'), 'share', 'Ai biết chỗ đổi tiền tốt?')$$) = 'ok');
select t.is('người viết sửa được bài', (select content = 'Ai biết chỗ đổi tiền tốt?' and topic = 'share' and author_id = t.ad_an() from public.posts where id = t.id('ad-bai')));
select t.login('AD2');
select t.is('người khác đọc được bài, thấy tên chung', (select a.display_name from public.posts p join public.public_authors a on a.id = p.author_id where p.id = t.id('ad-bai')) = 'Người dùng ẩn danh');
select t.is('người khác không thấy bài trong danh sách ẩn danh của họ', not exists (select 1 from public.my_anon()));
select t.is('người khác không sửa đè được', t.code($$select public.save_anon_post(t.id('ad-bai'), 'share', 'chiếm bài')$$) = '23505' and (select content from public.posts where id = t.id('ad-bai')) = 'Ai biết chỗ đổi tiền tốt?');
select t.denied('người khác không xóa được bài ẩn danh', $$delete from public.posts where id = t.id('ad-bai')$$);
select t.is('không theo dõi, không chặn được tài khoản chung', t.code($$insert into public.user_follows (follower_id, following_id) values (t.id('AD2'), t.ad_an())$$) = '23514' and t.code($$insert into public.user_blocks (blocker_id, blocked_id) values (t.id('AD2'), t.ad_an())$$) = '23514');
select t.is('bảng người viết thật và hàm tra người thật: người thường không đụng được', t.code($$select * from private.anon_authors$$) = '42501' and t.code($$select private.anon_owner('post', t.id('ad-bai'))$$) = '42501' and t.code($$select public.admin_anon_author('post', t.id('ad-bai'))$$) = '42501');
select t.login('guest'); select t.is('khách cũng không', t.code($$select * from private.anon_authors$$) = '42501' and t.code($$select private.anon_owner('post', t.id('ad-bai'))$$) = '42501' and t.code($$select public.admin_anon_author('post', t.id('ad-bai'))$$) = '42501');

-- ================================================================ 2. Bình luận, thích, thông báo
select t.login('AD2'); with x as (insert into public.post_comments (post_id, author_id, content) values (t.id('ad-bai'), t.id('AD2'), 'Bình luận đứng tên của AD2') returning id) insert into t.ad_bl select 'bl-2', id from x;
select t.is('bình luận dưới bài ẩn danh: người viết thật được báo', t.ad_bao(t.id('AD1'), 'comment') = 1);
insert into public.post_likes (post_id, user_id) values (t.id('ad-bai'), t.id('AD2'));
select t.is('thích bài ẩn danh: người viết thật được báo, tài khoản chung thì không', t.ad_bao(t.id('AD1'), 'like') = 1 and t.ad_bao(t.ad_an()) = 0);
select t.login('AD1'); insert into public.post_likes (post_id, user_id) values (t.id('ad-bai'), t.id('AD1'));
insert into t.ad_bl select 'tu-minh', public.add_anon_comment(t.id('ad-bai'), null, 'Tự trả lời ẩn danh dưới bài ẩn danh của mình', t.id('ad-c1'));
select t.is('tự thích, tự bình luận dưới bài ẩn danh của mình: không tự báo cho mình', t.ad_bao(t.id('AD1')) = 2);
select t.is('gửi lại cùng mã: không sinh bình luận thứ hai', public.add_anon_comment(t.id('ad-bai'), null, 'Tự trả lời ẩn danh dưới bài ẩn danh của mình', t.id('ad-c1')) = t.ad('tu-minh')
  and (select count(*) from public.post_comments where post_id = t.id('ad-bai') and author_id = t.ad_an()) = 1);
select t.is('bình luận trống bị từ chối', t.code($$select public.add_anon_comment(t.id('ad-bai'), null, '  ', t.id('ad-c0'))$$) = '23514');
-- ADX chỉ làm việc ẩn danh: bình luận dưới bài đứng tên của AD2, trả lời bình luận của AD2.
select t.login('AD2'); with x as (insert into public.posts (author_id, topic, content) values (t.id('AD2'), 'share', 'Bài đứng tên của AD2') returning id) insert into t.ad_bl select 'bai-2', id from x;
select t.login('ADX');
insert into t.ad_bl select 'x-binh-luan', public.add_anon_comment(t.ad('bai-2'), null, 'ADX bình luận ẩn danh', t.id('ad-cx1'));
insert into t.ad_bl select 'x-tra-loi', public.add_anon_comment(t.id('ad-bai'), t.ad('bl-2'), 'ADX trả lời ẩn danh bình luận của AD2', t.id('ad-cx2'));
select t.is('bình luận ẩn danh đứng tên tài khoản chung', (select count(*) = 2 and bool_and(author_id = t.ad_an()) from public.post_comments where id in (t.ad('x-binh-luan'), t.ad('x-tra-loi'))));
select t.is('chủ bài và người được trả lời được báo; người làm nên tin là tài khoản chung, không phải người thật', t.ad_bao(t.id('AD2'), 'comment') = 1 and t.ad_bao(t.id('AD2'), 'reply') = 1 and t.ad_tu(t.id('ADX')) = 0 and t.ad_tu(t.ad_an()) = 3);
select t.is('người viết bài ẩn danh cũng được báo khi có người ẩn danh khác bình luận', t.ad_bao(t.id('AD1'), 'comment') = 2);
-- AD2 trả lời bình luận ẩn danh của ADX: ADX được báo.
select t.login('AD2'); insert into public.post_comments (post_id, author_id, parent_id, content) values (t.ad('bai-2'), t.id('AD2'), t.ad('x-binh-luan'), 'AD2 trả lời người ẩn danh');
select t.is('trả lời bình luận ẩn danh: người viết thật được báo', t.ad_bao(t.id('ADX'), 'reply') = 1);
select t.is('người khác không xóa được bình luận ẩn danh', t.code(format('select public.delete_comment(%L)', t.ad('x-binh-luan'))) = '42501');
-- Chặn: chỉ xét với người đứng tên. Chặn người viết thật của bài ẩn danh không làm đổi gì, nên không dò ra họ bằng cách chặn thử.
insert into public.user_blocks (blocker_id, blocked_id) values (t.id('AD2'), t.id('AD3'));
select t.login('AD3');
select t.is('bị chủ bài đứng tên chặn thì bình luận ẩn danh cũng không được', t.code($$select public.add_anon_comment(t.ad('bai-2'), null, 'lách chặn', t.id('ad-c3'))$$) = 'CB001');
insert into public.user_blocks (blocker_id, blocked_id) values (t.id('AD3'), t.id('AD1'));
select t.is('chặn người viết thật rồi vẫn bình luận được dưới bài ẩn danh của họ (không dò ra được)', t.code($$select public.add_anon_comment(t.id('ad-bai'), null, 'AD3 bình luận', t.id('ad-c4'))$$) = 'ok'
  and t.code($$insert into public.post_comments (post_id, author_id, content) values (t.id('ad-bai'), t.id('AD3'), 'AD3 đứng tên')$$) = 'ok');
select t.login('ADX');
select t.is('người viết xóa được bình luận ẩn danh của mình: kết quả lệnh', t.code(format('select public.delete_comment(%L)', t.ad('x-tra-loi'))) = 'ok');
select t.is('người viết xóa được bình luận ẩn danh của mình', (select status = 'deleted' and content = '' from public.post_comments where id = t.ad('x-tra-loi')) and t.ad_bao(t.id('AD2'), 'reply') = 0);

-- ================================================================ 3. Tin đăng ẩn danh
reset role;
insert into storage.objects (bucket_id, name, owner_id) values ('listing-images', '00000000-0000-4000-8000-00000000a0a0/anh-cua-ad1.jpg', t.id('AD1')::text), ('listing-images', '00000000-0000-4000-8000-00000000a0a0/anh-cua-ad2.jpg', t.id('AD2')::text),
  ('listing-images', t.id('AD1')::text || '/anh-rieng.jpg', t.id('AD1')::text);
select t.login('guest'); select t.is('khách không đăng tin ẩn danh được', t.code($$select public.save_anon_listing(t.id('ad-tin'), t.ad_tin('1'), '{}')$$) = '42501');
select t.login('AD1');
select t.is('không ẩn danh được ở Gửi tiền, Việc làm', t.code($$select public.save_anon_listing(t.id('ad-tin'), t.ad_tin('1') || '{"category_id":"gui-tien"}', '{}')$$) = '23514' and t.code($$select public.save_anon_listing(t.id('ad-tin'), t.ad_tin('1') || '{"category_id":"viec-lam"}', '{}')$$) = '23514');
select t.is('ảnh trong thư mục riêng (đường dẫn mang mã tài khoản) bị từ chối', t.code(format('select public.save_anon_listing(t.id(''ad-tin''), t.ad_tin(''1''), array[%L])', t.id('AD1')::text || '/anh-rieng.jpg')) = '23514');
select t.is('ảnh của người khác trong thư mục chung bị từ chối', t.code($$select public.save_anon_listing(t.id('ad-tin'), t.ad_tin('1'), array['00000000-0000-4000-8000-00000000a0a0/anh-cua-ad2.jpg'])$$) = '23514');
select t.is('đăng tin ẩn danh kèm ảnh mình vừa tải lên', t.code($$select public.save_anon_listing(t.id('ad-tin'), t.ad_tin('1') || '{"category_data":{"condition":"Mới","seller":"Chị Lan","proxy":true,"source":"https://www.facebook.com/x"}}', array['00000000-0000-4000-8000-00000000a0a0/anh-cua-ad1.jpg'])$$) = 'ok');
select t.is('tin đứng tên tài khoản chung, đang hiện, không gắn cửa hàng, bỏ tên người bán và nguồn', exists (select 1 from public.listings where id = t.id('ad-tin') and owner_id = t.ad_an() and status = 'published' and store_id is null and category_data = '{"condition":"Mới"}'));
select t.is('có số điện thoại và ảnh', (select count(*) from public.listing_contact(t.id('ad-tin')) where phone = '+853 6200 0000') = 1 and (select count(*) from public.listing_images where listing_id = t.id('ad-tin')) = 1);
select t.is('sửa tin, giữ ảnh cũ: kết quả lệnh', t.code($$select public.save_anon_listing(t.id('ad-tin'), t.ad_tin('1') || '{"price":80}', array['00000000-0000-4000-8000-00000000a0a0/anh-cua-ad1.jpg'])$$) = 'ok');
select t.is('sửa tin: giá đã đổi, ảnh còn, chủ tin vẫn là tài khoản chung', (select price = 80 and owner_id = t.ad_an() from public.listings where id = t.id('ad-tin')) and (select count(*) from public.listing_images where listing_id = t.id('ad-tin')) = 1);
select t.is('người đăng thấy tin trong danh sách của mình và gia hạn được', exists (select 1 from public.my_anon() where kind = 'listing' and id = t.id('ad-tin')) and t.code($$select public.renew_listing(t.id('ad-tin'))$$) = 'ok');
select t.is('người đăng không tự đổi tên chủ tin, không gắn cửa hàng, không chuyển sang Gửi tiền được', t.code($$update public.listings set owner_id = t.id('AD1') where id = t.id('ad-tin')$$) = '42501'
  and t.code($$update public.listings set category_id = 'gui-tien' where id = t.id('ad-tin')$$) = '23514');
select t.is('bài của tin trong dòng tin cũng biết người thật', t.ad_that('post', (select id from public.posts where listing_id = t.id('ad-tin'))) = t.id('AD1'));
select t.is('bài đại diện của tin trong dòng tin không sửa được bằng save_anon_post', t.code(format('select public.save_anon_post(%L, ''share'', ''chữ lạ trong dòng tin'')', (select id from public.posts where listing_id = t.id('ad-tin')))) = '23514');
select t.login('AD2');
select t.is('người khác thấy tin dưới tên chung', (select a.display_name from public.listings l join public.public_authors a on a.id = l.owner_id where l.id = t.id('ad-tin')) = 'Người dùng ẩn danh');
select t.denied('người khác không sửa thẳng được tin ẩn danh', $$update public.listings set title = 'chiếm tin' where id = t.id('ad-tin')$$);
select t.denied('người khác không xóa được tin ẩn danh', $$delete from public.listings where id = t.id('ad-tin')$$);
select t.is('người khác không sửa đè, không gia hạn được', t.code($$select public.save_anon_listing(t.id('ad-tin'), t.ad_tin('chiếm'), '{}')$$) = '23505' and t.code($$select public.renew_listing(t.id('ad-tin'))$$) = 'P0002'
  and (select title from public.listings where id = t.id('ad-tin')) = 'Tin ẩn danh 1');
select t.is('người khác không thấy tệp ảnh ẩn danh trong kho', not exists (select 1 from storage.objects where name like '%anh-cua-ad1%'));
insert into public.post_comments (post_id, author_id, content) select id, t.id('AD2'), 'Còn không bạn?' from public.posts where listing_id = t.id('ad-tin');
reset role; select t.is('bình luận dưới tin ẩn danh: người đăng thật được báo', exists (select 1 from public.notifications n join public.posts p on p.id = n.post_id where p.listing_id = t.id('ad-tin') and n.recipient_id = t.id('AD1') and n.actor_id = t.id('AD2') and n.type = 'comment'));
reset role;
select t.is('không mở được cuộc trò chuyện với tài khoản chung', t.code($$insert into public.conversations (buyer_id, seller_id, listing_id) values (t.id('AD2'), t.ad_an(), t.id('ad-tin'))$$) = '23514');
-- Hết hạn: nhắc người thật.
update public.listings set expires_at = now() - interval '1 minute' where id = t.id('ad-tin'); select private.expire_listings();
select t.is('tin ẩn danh hết hạn: nhắc người đăng thật', t.ad_bao(t.id('AD1'), 'listing_expired') = 1 and t.ad_bao(t.ad_an(), 'listing_expired') = 0);
select t.login('AD1'); select public.renew_listing(t.id('ad-tin'));
select t.is('gia hạn xong thì lời nhắc được dọn', t.ad_bao(t.id('AD1'), 'listing_expired') = 0 and (select status = 'published' from public.listings where id = t.id('ad-tin')));
select t.login('ADX'); select public.save_anon_listing(t.id('ad-tin-x'), t.ad_tin('X'), '{}'); select public.save_anon_post(t.id('ad-bai-x'), 'share', 'Bài ẩn danh của ADX');

-- ================================================================ 4. Báo cáo và quản trị viên
select t.login('AD2'); insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('AD2'), 'post', t.id('ad-bai'), 'spam');
select t.login('ADQ');
select t.is('quản trị viên xem báo cáo thấy người viết thật, có ghi "đăng ẩn danh"', exists (select 1 from public.admin_reports(true) where target_id = t.id('ad-bai') and owner_id = t.id('AD1') and owner_name = 'Tên thật AD1 (đăng ẩn danh)'));
select t.is('báo cáo nội dung đứng tên không đổi', not exists (select 1 from public.admin_reports(true) where owner_name like '%(đăng ẩn danh)' and target_id <> t.id('ad-bai')));
select t.is('quản trị viên tra được người đăng thật của tin và bài', public.admin_anon_author('listing', t.id('ad-tin')) = 'Tên thật AD1' and public.admin_anon_author('post', t.id('ad-bai-x')) = 'Tên thật ADX' and public.admin_anon_author('post', t.ad('bai-2')) is null);

-- ================================================================ 5. Soát: mã tài khoản của người chỉ làm việc ẩn danh không lọt ra cột nào người khác đọc được
select t.login('AD2'); select t.is('thành viên khác: không cột nào trong public chứa mã của ADX (thấy: ' || t.ad_lo(t.id('ADX')) || ')', t.ad_lo(t.id('ADX')) = '');
select t.login('guest'); select t.is('khách: không cột nào trong public chứa mã của ADX (thấy: ' || t.ad_lo(t.id('ADX')) || ')', t.ad_lo(t.id('ADX')) = '');
select t.login('AD2'); select t.is('thông báo AD2 nhận về việc ẩn danh đều mang tên tài khoản chung', (select count(*) > 0 and bool_and(a.display_name = 'Người dùng ẩn danh') from public.notifications n join public.public_authors a on a.id = n.actor_id where n.comment_id in (select id from t.ad_bl)));
reset role;
select t.is('lời đẩy tới điện thoại (push_job) có nội dung và không mang mã hay tên người viết thật', exists (select 1 from public.notifications n where n.comment_id in (select id from t.ad_bl) and public.push_job((select value from private.app_secret where name = 'push_key'), 'notification', n.id) ->> 'name' = 'Người dùng ẩn danh') and not exists (select 1 from public.notifications n, lateral (select public.push_job((select value from private.app_secret where name = 'push_key'), 'notification', n.id) as j) x
  where n.comment_id in (select id from t.ad_bl) and (x.j::text like '%' || t.id('ADX')::text || '%' or x.j::text like '%' || t.id('AD1')::text || '%' or x.j::text like '%Tên thật ADX%')));

-- ================================================================ 6. Xóa tin, xóa tài khoản
select t.login('AD1'); delete from public.listings where id = t.id('ad-tin'); reset role;
select t.is('người đăng xóa tin ẩn danh: tin, bài trong dòng tin và dấu người thật đều đi', not exists (select 1 from public.listings where id = t.id('ad-tin')) and not exists (select 1 from public.posts where listing_id = t.id('ad-tin'))
  and not exists (select 1 from private.anon_authors a where a.kind = 'listing' and a.id = t.id('ad-tin')) and not exists (select 1 from private.anon_authors a left join public.posts p on p.id = a.id where a.kind = 'post' and p.id is null));
select t.login('AD1'); delete from public.posts where id = t.id('ad-bai'); reset role;
select t.is('người viết xóa được bài ẩn danh của mình', not exists (select 1 from public.posts where id = t.id('ad-bai')));
delete from auth.users where id = t.id('ADX');
select t.is('xóa tài khoản: bài và tin ẩn danh của người đó mất, bình luận thành đã xóa, không còn dấu người thật', not exists (select 1 from public.posts where id = t.id('ad-bai-x')) and not exists (select 1 from public.listings where id = t.id('ad-tin-x'))
  and (select status = 'deleted' and content = '' from public.post_comments where id = t.ad('x-binh-luan')) and not exists (select 1 from private.anon_authors where user_id = t.id('ADX')));
select t.is('tài khoản chung vẫn còn, hồ sơ công khai, không ảnh', exists (select 1 from public.profiles where id = t.ad_an() and is_public and avatar_url is null and display_name = 'Người dùng ẩn danh'));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
