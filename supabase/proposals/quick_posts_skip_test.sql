-- SK: người gửi, SL: người khác.
reset role; truncate t.log; insert into auth.users (id) select t.id(k) from unnest(array['SK','SL']) k;
insert into public.quick_posts (id, body, phone, user_id, draft) values (t.id('S1'), 'Bán tủ lạnh còn mới', '62123456', t.id('SK'), '{"title": "Tủ lạnh", "verdict": "ask", "ask_message": "Giá bao nhiêu?"}'), (t.id('S2'), 'Bán ghế gỗ còn tốt', '62123457', t.id('SK'), null);
create function t.bo(k text) returns text language sql as $$ select t.code(format('select public.skip_quick_question(%L)', t.id(k))) $$;
grant execute on function t.bo(text) to anon, authenticated;
select set_config('request.jwt.claim.sub', '', false); set role anon; select t.is('khách không gọi được', t.bo('S1') = '42501');
select t.login('SL'); select t.is('người khác không bỏ được câu hỏi', t.bo('S1') = 'P0002');
select t.login('SK'); select t.is('chính người gửi thì được', t.bo('S1') = 'ok'); select t.is('bot chưa viết thì chưa có gì để bỏ', t.bo('S2') = 'P0002');
reset role;
select t.is('hết câu hỏi, chữ đã viết còn nguyên', (select draft = '{"title": "Tủ lạnh", "verdict": "ask", "ask_message": "", "skipped": true}' from public.quick_posts where id = t.id('S1')));
select t.is('tin bot chưa viết không đổi', (select draft is null from public.quick_posts where id = t.id('S2')));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
