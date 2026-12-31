-- Kiểm thử luong_nghe.sql: không ai đọc được từng bản báo lương, chỉ có số gộp; nhóm dưới 5 bản thì không ra con số nào; khoảng lương làm tròn 100 MOP.
-- GA…GJ: thành viên có tài khoản cũ. GN: tài khoản vừa tạo. GX: người sẽ xóa tài khoản. GB1…: người báo hàng loạt cho bài bỏ 5% hai đầu.
-- Bộ số ở đây dùng chung với tests/luong-nghe.test.mjs: hai nơi phải ra cùng kết quả.
reset role; truncate t.log;
select to_regprocedure('public.luong_xem(text, text)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có chỗ báo lương ẩn danh và xem khoảng lương theo nghề';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['GA','GB','GC','GD','GE','GF','GG','GH','GI','GJ','GN','GX','GT']) k on conflict do nothing;
update auth.users set created_at = now() - interval '30 days' where id = t.id('GA'); -- có ngày tạo, đã cũ
update auth.users set created_at = now() - interval '2 hours' where id = t.id('GN');  -- tài khoản vừa tạo
create function t.bao(p_job text, p_area text, p_pay int, p_fee int default null, p_meals boolean default true, p_housing boolean default false, p_overtime boolean default true) returns text
  language sql as $$ select t.code(format('select public.luong_bao(%L, %L, %L, %L, %L, %L, %L)', p_job, p_area, p_pay, p_meals, p_housing, p_overtime, p_fee)) $$;
grant execute on function t.bao(text, text, int, int, boolean, boolean, boolean) to anon, authenticated;

-- Khách
select t.login('guest');
select t.is('khách xem được; nghề chưa ai báo thì chỉ nói còn thiếu 5 người', public.luong_xem('phuc-vu') = '{"enough":false,"job":"phuc-vu","need":5}');
select t.is('khách không báo, không xóa, không xem "bản của tôi" được', t.bao('phuc-vu', 'cotai', 9000) = '42501' and t.code($$select public.luong_xoa('phuc-vu')$$) = '42501' and t.code('select public.luong_cua_toi()') = '42501');
select t.is('khách không đọc, không ghi thẳng vào bảng được', t.code('select * from private.luong_nghe') = '42501' and t.code($$insert into private.luong_nghe values (gen_random_uuid(), 'bep', 'cotai', 9000, true, true, true)$$) = '42501'
  and t.code('update private.luong_nghe set pay = 60000') = '42501' and t.code('delete from private.luong_nghe') = '42501');
select t.is('nghề lạ, khu lạ bị từ chối', t.code($$select public.luong_xem('giam-doc')$$) = '22023' and t.code($$select public.luong_xem(null)$$) = '22023' and t.code($$select public.luong_xem('bep', 'zhuhai')$$) = '22023');

-- Báo, sửa
select t.login('GA');
select t.is('thành viên báo được, có và không có phí môi giới', t.bao('phuc-vu', 'cotai', 8000, 9000, true, true, true) = 'ok' and t.bao('bep', 'taipa', 12000) = 'ok');
select t.is('lương ngoài khoảng 3.000–60.000 bị từ chối', t.bao('khac', 'cotai', 2999) = '22023' and t.bao('khac', 'cotai', 60001) = '22023' and t.bao('khac', 'cotai', null) = '22023' and t.bao('khac', 'cotai', -5) = '22023');
select t.is('nghề, khu ngoài danh sách bị từ chối; hàm không còn chỗ nào nhận quốc tịch hay chữ tự do', t.bao('Công ty ABC', 'cotai', 9000) = '22023' and t.bao('bep', 'Rua 1', 9000) = '22023' and t.bao(null, 'cotai', 9000) = '22023' and t.bao('bep', null, 9000) = '22023'
  and t.code($$select public.luong_bao('khac', 'cotai', 9000, true, true, true, null, 'Ông chủ Trần')$$) = '42883');
select t.is('phí môi giới ngoài khoảng, ba câu có-không bỏ trống bị từ chối', t.bao('khac', 'cotai', 9000, -1) = '22023' and t.bao('khac', 'cotai', 9000, 150001) = '22023'
  and t.bao('khac', 'cotai', 9000, null, null) = '22023' and t.bao('khac', 'cotai', 9000, null, true, null) = '22023' and t.bao('khac', 'cotai', 9000, null, true, true, null) = '22023');
select t.is('lời từ chối không ghi dòng nào', public.luong_cua_toi() @> '[{"job":"bep"},{"job":"phuc-vu"}]' and jsonb_array_length(public.luong_cua_toi()) = 2);
select t.is('báo lại cùng nghề thì được nhận', t.bao('bep', 'cotai', 12500, 0, false, true, false) = 'ok');
select t.is('báo lại cùng nghề là SỬA bản cũ, không thêm bản thứ hai', jsonb_array_length(public.luong_cua_toi()) = 2 and public.luong_cua_toi() -> 0 = '{"job":"bep","area":"cotai","pay":12500,"meals":false,"housing":true,"overtime":false,"fee":0,"counted":true}');
select t.is('thành viên không đọc, không ghi thẳng vào bảng được, kể cả dòng của chính mình', t.code('select * from private.luong_nghe') = '42501' and t.code($$select pay from private.luong_nghe where user_id = auth.uid()$$) = '42501'
  and t.code($$insert into private.luong_nghe values (auth.uid(), 'khac', 'cotai', 9000, true, true, true)$$) = '42501' and t.code('update private.luong_nghe set pay = 60000') = '42501' and t.code('delete from private.luong_nghe') = '42501');
select t.is('một bản báo: người báo cũng chỉ thấy còn thiếu 4 người, không kèm lương của ai', public.luong_xem('phuc-vu') = '{"enough":false,"job":"phuc-vu","need":4}' and public.luong_xem('phuc-vu', 'cotai') = '{"enough":false,"job":"phuc-vu","need":4}');

-- Người khác
select t.login('GB');
select t.is('người khác không thấy bản của GA trong "bản của tôi"', public.luong_cua_toi() = '[]');
select t.is('người khác không xóa được bản của GA', t.code($$select public.luong_xoa('phuc-vu')$$) = 'P0002');
reset role;
select t.is('bản của GA còn nguyên', (select count(*) = 2 from private.luong_nghe where user_id = t.id('GA')));
select t.is('bảng không có cột chữ tự do nào', (select bool_and(data_type in ('uuid', 'integer', 'boolean', 'timestamp with time zone') or column_name in ('job', 'area')) from information_schema.columns where table_schema = 'private' and table_name = 'luong_nghe')
  and (select count(*) = 2 from information_schema.columns where table_schema = 'private' and table_name = 'luong_nghe' and data_type = 'text')
  and not exists (select 1 from information_schema.columns where table_schema = 'private' and table_name = 'luong_nghe' and column_name ~ 'nation|name|note|company')
  and (select count(*) >= 2 from pg_constraint where conrelid = 'private.luong_nghe'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ '(job|area)'));

-- Ngưỡng 5. Phục vụ ở Cotai: 8000 (GA), 8500, 9000, 9500 rồi 10450, 12000. Ở Taipa: 7000, 7200.
select t.login('GB'); select t.bao('phuc-vu', 'cotai', 8500, 12000, true, true, false);
select t.login('GC'); select t.bao('phuc-vu', 'cotai', 9000, 15000, true, false, true);
select t.login('GD'); select t.bao('phuc-vu', 'cotai', 9500, 8000, false, true, false);
select t.is('bốn bản: chưa đủ, chỉ nói thiếu 1 người; không có khóa nào khác', public.luong_xem('phuc-vu', 'cotai') = '{"enough":false,"job":"phuc-vu","need":1}');
select t.login('guest');
select t.is('bốn bản: khách cũng không moi được gì', public.luong_xem('phuc-vu') = '{"enough":false,"job":"phuc-vu","need":1}');
select t.login('GE'); select t.bao('phuc-vu', 'cotai', 10450, null, true, true, true);
select t.is('đủ năm bản: hiện khoảng 25–75 và mức giữa đã làm tròn 100, lương của người hỏi; ba tỷ lệ chưa trả ra vì nhóm dưới 10 bản; phí môi giới mới 4 người điền nên chưa hiện',
  public.luong_xem('phuc-vu', 'cotai') = '{"enough":true,"job":"phuc-vu","area":"cotai","fallback":false,"count":5,"low":8500,"mid":9000,"high":9500,"meals":null,"housing":null,"overtime":null,"fee":null,"mine":10450}');
select t.login('GF'); select t.bao('phuc-vu', 'cotai', 12000, 20000, true, false, true);
select t.is('sáu bản, năm người có điền phí: 8625 → 8.600, 9250 → 9.300, 10212,5 → 10.200; phí 9.000–15.000',
  public.luong_xem('phuc-vu', 'cotai') = '{"enough":true,"job":"phuc-vu","area":"cotai","fallback":false,"count":6,"low":8600,"mid":9300,"high":10200,"meals":null,"housing":null,"overtime":null,"fee":{"low":9000,"high":15000,"count":5},"mine":12000}');
select t.login('GG'); select t.bao('phuc-vu', 'taipa', 7000, null, false, false, false);
select t.login('GH'); select t.bao('phuc-vu', 'taipa', 7200, null, false, false, false);
select t.is('Taipa mới có 2 bản: tự lùi về cả Macao (8 bản), không lộ con số riêng của Taipa',
  public.luong_xem('phuc-vu', 'taipa') = '{"enough":true,"job":"phuc-vu","area":null,"fallback":true,"count":8,"low":7800,"mid":8800,"high":9700,"meals":null,"housing":null,"overtime":null,"fee":{"low":9000,"high":15000,"count":5},"mine":7200}');
select t.is('không chọn khu: cả Macao, không gọi là lùi', public.luong_xem('phuc-vu') @> '{"enough":true,"area":null,"fallback":false,"count":8,"low":7800,"mid":8800,"high":9700}');
select t.is('Cotai đủ người thì vẫn tính riêng Cotai', public.luong_xem('phuc-vu', 'cotai') @> '{"area":"cotai","fallback":false,"count":6,"mine":7200}');
select t.login('guest');
select t.is('khách thấy đúng số gộp ấy, không có lương của ai', public.luong_xem('phuc-vu', 'cotai') @> '{"count":6,"low":8600,"mid":9300,"high":10200,"mine":null}');
select t.is('số gộp chỉ có các khóa đã định: không tên, không mã tài khoản, không quốc tịch, không từng dòng',
  (select array_agg(k order by k) from jsonb_object_keys(public.luong_xem('phuc-vu')) k) = array['area', 'count', 'enough', 'fallback', 'fee', 'high', 'housing', 'job', 'low', 'meals', 'mid', 'mine', 'overtime']
  and public.luong_xem('phuc-vu')::text !~ '[0-9a-f]{8}-[0-9a-f]{4}');
select t.is('nghề khác không bị vạ lây: Bếp mới có 1 bản', public.luong_xem('bep') = '{"enough":false,"job":"bep","need":4}');

-- Làm tròn 100 MOP: thêm một người vào nhóm thì hai lần hỏi không cho ra con số lẻ của người đó.
select t.login('GI'); select t.bao('phuc-vu', 'cotai', 9137);
select t.is('mọi con số lương và phí trả về đều tròn trăm', (select bool_and((x ->> k)::int % 100 = 0) from public.luong_xem('phuc-vu', 'cotai') x, unnest(array['low', 'mid', 'high']) k)
  and (select ((x -> 'fee' ->> 'low')::int % 100 = 0) and ((x -> 'fee' ->> 'high')::int % 100 = 0) from public.luong_xem('phuc-vu', 'cotai') x));
select t.is('người vừa báo 9.137: mức giữa ra 9.100, không ra 9.137', public.luong_xem('phuc-vu', 'cotai') @> '{"count":7,"mid":9100,"mine":9137}');
select t.code($$select public.luong_xoa('phuc-vu')$$);

-- Tài khoản mới tạo chưa đủ 24 giờ: ghi được, nhưng chưa được tính.
select t.login('GN');
select t.is('tài khoản vừa tạo vẫn báo được', t.bao('phuc-vu', 'cotai', 59000) = 'ok');
select t.is('bản đó chưa được tính vào số gộp, người báo được nói rõ là chưa tính', public.luong_xem('phuc-vu', 'cotai') @> '{"count":6,"low":8600,"mid":9300,"high":10200,"mine":59000}' and public.luong_cua_toi() -> 0 ->> 'counted' = 'false');
reset role; update auth.users set created_at = now() - interval '25 hours' where id = t.id('GN');
select t.login('GN');
select t.is('qua 24 giờ thì được tính', public.luong_xem('phuc-vu', 'cotai') @> '{"count":7}' and public.luong_cua_toi() -> 0 ->> 'counted' = 'true');

-- Xóa bản của mình
select t.is('tự xóa bản của mình; xóa lần nữa thì báo không còn', t.code($$select public.luong_xoa('phuc-vu')$$) = 'ok' and t.code($$select public.luong_xoa('phuc-vu')$$) = 'P0002');
select t.is('xóa rồi thì "bản của tôi" trống', public.luong_cua_toi() = '[]');
select t.is('xóa rồi thì số gộp bớt đi một', public.luong_xem('phuc-vu', 'cotai') @> '{"count":6,"mine":null}');
select t.login('GH'); select public.luong_xoa('phuc-vu');
select t.login('GG'); select public.luong_xoa('phuc-vu');
select t.login('GF'); select public.luong_xoa('phuc-vu');
select t.login('GE'); select public.luong_xoa('phuc-vu');
select t.is('nhóm tụt xuống dưới 5 thì thôi hiện, kể cả với người còn bản trong nhóm', public.luong_xem('phuc-vu', 'cotai') = '{"enough":false,"job":"phuc-vu","need":1}');

-- Bỏ 5% hai đầu. 20 bản Bảo vệ: 3000, 5000×4, 9000×10, 20000×4, 60000. Bỏ 1 bản mỗi đầu thì khoảng là 9.000–9.000; không bỏ thì ra 8.000–11.800.
reset role;
insert into auth.users (id) select t.id('GB' || i) from generate_series(1, 20) i on conflict do nothing;
insert into private.luong_nghe (user_id, job, area, pay, meals, housing, overtime, fee)
  select t.id('GB' || i), 'bao-ve', 'peninsula', (array[3000, 5000, 5000, 5000, 5000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 9000, 20000, 20000, 20000, 20000, 60000])[i], i <= 7, true, false, case when i <= 4 then 10000 end
  from generate_series(1, 20) i;
select t.login('GB');
select t.is('20 bản: bỏ bản thấp nhất và cao nhất rồi mới tính khoảng; số người báo vẫn là 20; tỷ lệ làm tròn 10% (7/20 = 35% ra 40); phí mới 4 người điền nên không hiện',
  public.luong_xem('bao-ve') = '{"enough":true,"job":"bao-ve","area":null,"fallback":false,"count":20,"low":9000,"mid":9000,"high":9000,"meals":40,"housing":100,"overtime":0,"fee":null,"mine":null}');

-- Ba tỷ lệ bao ăn, bao ở, tăng ca: chỉ từ 10 bản, làm tròn 10%. Dọn phòng: 9 bản rồi thêm bản thứ 10.
reset role;
insert into private.luong_nghe (user_id, job, area, pay, meals, housing, overtime)
  select t.id('GB' || i), 'don-phong', 'cotai', 7000 + 100 * i, i <= 3, i <= 8, i <= 5 from generate_series(1, 9) i;
select t.login('GB');
select t.is('9 bản: có khoảng lương nhưng KHÔNG trả ba tỷ lệ', public.luong_xem('don-phong') @> '{"enough":true,"count":9,"low":7300,"mid":7500,"high":7700,"meals":null,"housing":null,"overtime":null}');
reset role;
insert into private.luong_nghe (user_id, job, area, pay, meals, housing, overtime) values (t.id('GB10'), 'don-phong', 'cotai', 8000, false, false, false);
select t.login('GB');
select t.is('10 bản: trả ba tỷ lệ, làm tròn 10% (3/10, 8/10, 5/10)', public.luong_xem('don-phong') @> '{"count":10,"meals":30,"housing":80,"overtime":50}');
reset role;
insert into private.luong_nghe (user_id, job, area, pay, meals, housing, overtime) values (t.id('GB11'), 'don-phong', 'cotai', 8100, true, true, true);
select t.login('GB');
select t.is('11 bản: 4/11 = 36% ra 40, 9/11 = 82% ra 80, 6/11 = 55% ra 50; không con số nào lẻ', public.luong_xem('don-phong') @> '{"count":11,"meals":40,"housing":80,"overtime":50}');

-- Giới hạn lượt
select t.login('GT');
select t.is('mỗi tài khoản ghi tối đa 10 lượt một ngày', t.burst($$select public.luong_bao('khac', 'cotai', 9000 + $i, true, true, true)$$, 11) = '10 PT429');
reset role;
select t.is('lượt bị chặn không ghi gì', (select pay = 9010 from private.luong_nghe where user_id = t.id('GT')));
select t.login('guest');
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.7"}', false);
select t.is('khách hỏi tối đa 60 lượt một giờ theo địa chỉ mạng', (select count(*) filter (where c = 'ok') = 60 and count(*) filter (where c = 'PT429') = 1 from (select t.code($$select public.luong_xem('bep')$$) as c from generate_series(1, 61)) x));
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.8"}', false);
select t.is('khách ở địa chỉ khác không bị vạ lây', t.code($$select public.luong_xem('bep')$$) = 'ok');
select set_config('request.headers', '', false);
select t.login('GJ');
select t.is('thành viên hỏi tối đa 120 lượt một giờ', t.burst($$select public.luong_xem('bep')$$, 121) = '120 PT429');

-- Quyền và xóa tài khoản
reset role;
select t.is('bảng bật RLS, không có quy tắc nào mở, anon và authenticated không có quyền gì trên bảng', (select relrowsecurity from pg_class where oid = 'private.luong_nghe'::regclass) and not exists (select 1 from pg_policies where tablename = 'luong_nghe')
  and not exists (select 1 from information_schema.role_table_grants where table_schema = 'private' and table_name = 'luong_nghe' and grantee in ('anon', 'authenticated', 'PUBLIC')));
select t.is('khách chỉ gọi được hàm xem số gộp', has_function_privilege('anon', 'public.luong_xem(text, text)', 'execute') and not has_function_privilege('anon', 'public.luong_bao(text, text, int, boolean, boolean, boolean, int)', 'execute')
  and not has_function_privilege('anon', 'public.luong_xoa(text)', 'execute') and not has_function_privilege('anon', 'public.luong_cua_toi()', 'execute'));
insert into private.luong_nghe (user_id, job, area, pay, meals, housing, overtime) values (t.id('GX'), 'lam-dep', 'coloane', 11000, true, true, true);
delete from auth.users where id = t.id('GX');
select t.is('xóa tài khoản thì bản báo lương của tài khoản đó đi theo', not exists (select 1 from private.luong_nghe where job = 'lam-dep'));
drop function t.bao(text, text, int, int, boolean, boolean, boolean);
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
