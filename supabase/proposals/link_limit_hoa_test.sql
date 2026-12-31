-- Kiểm thử link_limit_hoa.sql (database đã có link_limit.sql). LH viết bài, LK gắn mục.
reset role; truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['LH','LK']) k on conflict do nothing;
create or replace function t.gan_hoa(p text, chu text) returns text language sql as $$
  select t.code(format('insert into public.post_comments (post_id, author_id, content, client_id) values (%L, %L, %L, %L)', t.id(p), t.id('LK'), chu, gen_random_uuid())) $$;
grant execute on function t.gan_hoa(text, text) to authenticated;
select t.login('LH');
select t.code($$select public.save_post(t.id('lh1'), 'question', 'Cần phòng', 'public', '{}')$$);
select t.code($$select public.save_post(t.id('lh2'), 'question', 'Cần việc', 'public', '{}')$$);
select t.login('LK');
select t.is('tên máy viết hoa cũng là một lần gắn', t.gan_hoa('lh1', 'https://D-N-M-I-TAU.Vercel.App/tin/abc') = 'ok');
select t.is('chèn ? trước # cũng là một lần gắn', t.gan_hoa('lh1', 'https://d-n-m-i-tau.vercel.app/?a#/tin/abc') = 'ok');
select t.is('đường dẫn lạ trước # cũng vậy', t.gan_hoa('lh1', 'http://[::1]:4173/index.html?x=1#/cua-hang/abc') = 'ok');
select t.is('hết ba lần: link thường bị từ chối', t.gan_hoa('lh1', 'https://d-n-m-i-tau.vercel.app/tin/abc') = 'CB015');
select t.is('hết ba lần: viết hoa bị từ chối', t.gan_hoa('lh1', 'https://D-N-M-I-TAU.VERCEL.APP/#/tin/abc') = 'CB015');
select t.is('hết ba lần: "?a#/" bị từ chối', t.gan_hoa('lh1', 'https://d-n-m-i-tau.vercel.app/?a#/tin/abc') = 'CB015');
select t.is('link ngoài và chữ thường vẫn gửi được', t.gan_hoa('lh1', 'https://www.gov.mo/?a#/tin/abc') = 'ok' and t.gan_hoa('lh1', 'còn phòng nhé') = 'ok');
select t.is('sang bài khác thì gắn tiếp được', t.gan_hoa('lh2', 'https://D-N-M-I-TAU.vercel.app/tin/abc') = 'ok');
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
