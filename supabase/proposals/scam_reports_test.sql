-- Kiểm thử scam_reports.sql: lời báo phải qua duyệt, đủ 3 tài khoản khác nhau trong 90 ngày mới hiện cảnh báo, công khai chỉ có số đếm và kiểu lừa, bảng không lưu số điện thoại.
-- LA, LB, LC, LD, LE, LF: thành viên. LQ: quản trị viên.
reset role; truncate t.log;
select to_regprocedure('public.scam_check(text)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có chỗ báo và tra số lừa đảo';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['LA','LB','LC','LD','LE','LF','LQ']) k on conflict do nothing;
insert into public.user_roles values (t.id('LQ'), 'admin') on conflict do nothing;
create function t.dem(p text) returns int language sql as $$ select (public.scam_check(p) ->> 'count')::int $$; grant execute on function t.dem(text) to anon, authenticated;

-- Khách
select t.login('guest');
select t.is('khách tra được, số chưa ai báo thì ra 0', public.scam_check('+853 6000 0001') = '{"count":0,"kinds":[],"days":90,"mine":false}');
select t.is('khách không báo, không khiếu nại, không xem hàng chờ, không duyệt được', t.code($$select public.scam_report('+85360000001', 'coc', 'Đòi cọc 2000 rồi chặn số')$$) = '42501'
  and t.code($$select public.scam_dispute('+85360000001', 'Số này của tôi, tôi không lừa ai')$$) = '42501' and t.code('select public.scam_admin_list()') = '42501'
  and t.code('select public.scam_review(gen_random_uuid(), true)') = '42501' and t.code('select public.scam_resolve(gen_random_uuid(), true)') = '42501');
select t.is('số sai dạng bị từ chối', t.code($$select public.scam_check('12345')$$) = '22023' and t.code($$select public.scam_check('+1 202 555 0100')$$) = '22023' and t.code($$select public.scam_check(null)$$) = '22023'
  and t.code($$select public.scam_check('+853 6000 000')$$) = '22023' and t.code($$select public.scam_check('60000001')$$) = '22023');
select t.is('bốn mã nước đều nhận', t.code($$select public.scam_check('+84 912 345 678')$$) = 'ok' and t.code($$select public.scam_check('+86 138-0013-8000')$$) = 'ok' and t.code($$select public.scam_check('+852 5123 4567')$$) = 'ok' and t.code($$select public.scam_check('+853 (6612) 3456')$$) = 'ok');

-- Báo
select t.login('LA');
select t.is('thành viên báo được', t.code($$select public.scam_report('+853 6000 0001', 'coc', '  Đòi cọc 2000 trước khi cho xem phòng rồi chặn số  ')$$) = 'ok');
select t.is('mỗi tài khoản báo một số một lần, viết kiểu khác cũng vậy', t.code($$select public.scam_report('+853-6000-0001', 'khac', 'Báo lần hai cho cùng số này')$$) = '23505');
select t.is('kiểu lừa lạ, mô tả quá ngắn hay quá dài bị từ chối', t.code($$select public.scam_report('+85360000002', 'bia', 'Mô tả đủ dài để qua')$$) = '22023' and t.code($$select public.scam_report('+85360000002', 'coc', 'ngắn')$$) = '22023'
  and t.code(format('select public.scam_report(%L, %L, %L)', '+85360000002', 'coc', repeat('a', 501))) = '22023' and t.code($$select public.scam_report('+85360000002', null, 'Mô tả đủ dài để qua')$$) = '22023');
select t.is('thành viên không đọc được hai bảng', t.code('select * from private.scam_reports') = '42501' and t.code('select * from private.scam_disputes') = '42501');
select t.is('thành viên không xem hàng chờ, không duyệt, không gỡ được', t.code('select public.scam_admin_list()') = '42501' and t.code('select public.scam_review(gen_random_uuid(), true)') = '42501' and t.code('select public.scam_resolve(gen_random_uuid(), true)') = '42501');
select t.is('thành viên không gọi được hàm băm', t.code($$select private.scam_hash('+85360000001')$$) = '42501');
select t.is('người báo biết mình đã báo, nhưng lời báo chưa duyệt thì chưa tính', public.scam_check('+85360000001') = '{"count":0,"kinds":[],"days":90,"mine":true}');
select t.login('LB'); select public.scam_report('+85360000001', 'coc', 'Cũng bị đòi cọc giữ phòng rồi mất liên lạc');
select t.login('LC'); select public.scam_report('+85360000001', 'chuyen-khoan', 'Chuyển khoản xong thì không nghe máy nữa');
reset role;
select t.is('bảng không lưu số điện thoại, chỉ lưu mã băm và ba số cuối', (select bool_and(phone_hash ~ '^[0-9a-f]{64}$' and phone_hint = '+853 •••001' and to_jsonb(r)::text !~ '6000 ?0001') from private.scam_reports r) and (select count(distinct phone_hash) from private.scam_reports) = 1);
select t.is('mô tả đã bỏ khoảng trắng thừa, mới vào thì đang chờ', (select details = 'Đòi cọc 2000 trước khi cho xem phòng rồi chặn số' and status = 'pending' from private.scam_reports where user_id = t.id('LA')));
select t.is('ba người báo nhưng chưa ai duyệt: không cảnh báo', t.dem('+85360000001') = 0);

-- Duyệt
select t.login('LQ');
select t.is('quản trị viên thấy ba lời đang chờ, có mô tả và tên người báo, không có số điện thoại', (select jsonb_array_length(l -> 'reports') = 3 and l -> 'reports' -> 0 ? 'details' and l -> 'reports' -> 0 ? 'reporter_name' and (l -> 'reports' -> 0 ->> 'same')::int = 3 and l::text !~ '6000 ?0001' from public.scam_admin_list() l));
select public.scam_review((r ->> 'id')::uuid, true) from jsonb_array_elements(public.scam_admin_list() -> 'reports') r where (r ->> 'user_id')::uuid in (t.id('LA'), t.id('LB'));
select t.is('hai lời đã duyệt: vẫn dưới ngưỡng, không lộ con số hay kiểu lừa', public.scam_check('+85360000001') = '{"count":0,"kinds":[],"days":90,"mine":false}');
select public.scam_review((r ->> 'id')::uuid, true) from jsonb_array_elements(public.scam_admin_list() -> 'reports') r where (r ->> 'user_id')::uuid = t.id('LC');
select t.is('không còn lời báo thì báo rõ', t.code('select public.scam_review(gen_random_uuid(), true)') = 'P0002');
select t.login('LD');
select t.is('đủ ba tài khoản đã duyệt: hiện số người và kiểu lừa, kiểu nhiều người báo đứng trước, không kèm gì khác', public.scam_check('+853 6000 0001') = '{"count":3,"kinds":["coc","chuyen-khoan"],"days":90,"mine":false}');
select t.is('số khác không bị vạ lây', t.dem('+85360000002') = 0 and t.dem('+85260000001') = 0);
select t.login('guest');
select t.is('khách cũng thấy cảnh báo', t.dem('+85360000001') = 3);
reset role;
update private.scam_reports set created_at = now() - interval '91 days' where user_id = t.id('LB');
select t.is('một lời báo quá 90 ngày: còn hai, thôi cảnh báo', t.dem('+85360000001') = 0);
update private.scam_reports set created_at = now() where user_id = t.id('LB');
select t.login('LQ');
select public.scam_review((r ->> 'id')::uuid, false) from jsonb_array_elements(public.scam_admin_list() -> 'reports') r where (r ->> 'user_id')::uuid = t.id('LC');
select t.is('quản trị viên gỡ một lời đã duyệt: thôi cảnh báo', t.dem('+85360000001') = 0);
reset role; update private.scam_reports set status = 'approved' where user_id = t.id('LC');

-- Báo sai
select t.login('LD');
select t.is('chủ số gửi được khiếu nại báo sai, gửi lại không thêm dòng', t.code($$select public.scam_dispute('+853 6000 0001', ' Số này là của tôi, tôi không cho thuê phòng ')$$) = 'ok' and t.code($$select public.scam_dispute('+85360000001', 'Số này là của tôi, gửi lần hai')$$) = 'ok');
select t.is('lời nhắn quá ngắn bị từ chối', t.code($$select public.scam_dispute('+85360000002', 'sai')$$) = '22023');
reset role;
select t.is('khiếu nại cũng không lưu số', (select count(*) = 1 and bool_and(note = 'Số này là của tôi, tôi không cho thuê phòng' and phone_hint = '+853 •••001' and to_jsonb(d)::text !~ '6000 ?0001') from private.scam_disputes d));
select t.login('LQ');
select t.is('quản trị viên thấy khiếu nại kèm số lời báo của số đó', (select jsonb_array_length(l -> 'disputes') = 1 and (l -> 'disputes' -> 0 ->> 'approved')::int = 3 and l -> 'disputes' -> 0 ->> 'note' like 'Số này là của tôi%' from public.scam_admin_list() l));
select public.scam_resolve((public.scam_admin_list() -> 'disputes' -> 0 ->> 'id')::uuid, true);
select t.is('gỡ theo khiếu nại: mọi lời báo của số đó thôi tính, khiếu nại đóng', t.dem('+85360000001') = 0 and (select jsonb_array_length(l -> 'disputes') = 0 and jsonb_array_length(l -> 'reports') = 0 from public.scam_admin_list() l));
select t.is('khiếu nại đã đóng thì không xử lý lại', t.code('select public.scam_resolve(gen_random_uuid(), false)') = 'P0002');
select t.login('LA');
select t.is('đã bị gỡ thì người báo cũ vẫn không báo lại được số đó', t.code($$select public.scam_report('+85360000001', 'coc', 'Báo lại sau khi bị gỡ xem sao')$$) = '23505');

-- Giới hạn lượt
select t.login('LE');
select t.is('thành viên tra tối đa 30 lượt một giờ', (select bool_and(t.code(format('select public.scam_check(%L)', '+8536100' || lpad(n::text, 4, '0'))) = 'ok') from generate_series(1, 30) n) and t.code($$select public.scam_check('+85361009999')$$) = 'PT429');
select t.login('LF');
select t.is('mỗi người báo tối đa 5 số một ngày', (select bool_and(t.code(format('select public.scam_report(%L, %L, %L)', '+8536200000' || n, 'hang', 'Trả tiền rồi không giao hàng')) = 'ok') from generate_series(1, 5) n)
  and t.code($$select public.scam_report('+85362000009', 'hang', 'Trả tiền rồi không giao hàng')$$) = 'PT429');
select t.login('guest');
select set_config('request.headers', '{"x-forwarded-for":"10.0.0.1, 203.0.113.7"}', false);
select t.is('khách tra tối đa 10 lượt một giờ theo địa chỉ mạng', (select bool_and(t.code(format('select public.scam_check(%L)', '+8536300' || lpad(n::text, 4, '0'))) = 'ok') from generate_series(1, 10) n) and t.code($$select public.scam_check('+85363009999')$$) = 'PT429');
select set_config('request.headers', '{"x-forwarded-for":"10.0.0.1, 203.0.113.8"}', false);
select t.is('khách ở địa chỉ khác không bị vạ lây', t.code($$select public.scam_check('+85363009999')$$) = 'ok');
select set_config('request.headers', '', false);

reset role;
select t.is('hai bảng bật RLS và không có quy tắc nào mở', (select bool_and(relrowsecurity) from pg_class where oid in ('private.scam_reports'::regclass, 'private.scam_disputes'::regclass)) and not exists (select 1 from pg_policies where tablename in ('scam_reports', 'scam_disputes')));
select t.is('hàm tra chỉ trả bốn mục, không có mô tả hay người báo', (select array_agg(k order by k) from jsonb_object_keys(public.scam_check('+85360000001')) k) = array['count', 'days', 'kinds', 'mine']);
delete from auth.users where id = t.id('LF');
select t.is('xóa tài khoản thì lời báo của tài khoản đó đi theo', not exists (select 1 from private.scam_reports where phone_hint = '+853 •••005'));
drop function t.dem(text);
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
