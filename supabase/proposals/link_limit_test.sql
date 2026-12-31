-- Kiểm thử link_limit.sql: mỗi người gắn mục vào bình luận tối đa ba lần trong một bài. BA, BB: thành viên.
reset role; truncate t.log; delete from private.throttle;
select exists (select 1 from pg_trigger where tgname = 'c_limit_links') as da_va \gset
\if :da_va
\else
  select 'LỖI: một người gắn được bao nhiêu lần cũng được';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['BA','BB']) k on conflict do nothing;
create or replace function t.gan_link(p text, k text, chu text, ma uuid default null) returns text language sql as $$
  select t.code(format('insert into public.post_comments (post_id, author_id, content, client_id) values (%L, %L, %L, %L)', t.id(p), t.id(k), chu, coalesce(ma, gen_random_uuid()))) $$;
grant execute on function t.gan_link to authenticated;
select t.login('BA');
select t.code($$select public.save_post(t.id('g1'), 'question', 'Cần phòng', 'public', '{}')$$);
select t.code($$select public.save_post(t.id('g2'), 'question', 'Cần việc', 'public', '{}')$$);
select t.login('BB');
select t.is('gắn lần một (link chia sẻ)', t.gan_link('g1', 'BB', 'xem https://d-n-m-i-tau.vercel.app/tin/abc') = 'ok');
select t.is('gắn lần hai (link bản thử)', t.gan_link('g1', 'BB', 'https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app/#/cua-hang/abc') = 'ok');
select t.is('gắn lần ba', t.gan_link('g1', 'BB', E'phòng đây\nhttp://127.0.0.1:4173/#/dia-diem/senado', t.id('m3')) = 'ok');
select t.is('gửi lại đúng câu thứ ba thì vẫn là câu cũ, không bị báo quá số', t.gan_link('g1', 'BB', E'phòng đây\nhttp://127.0.0.1:4173/#/dia-diem/senado', t.id('m3')) = '23505');
select t.is('lần thứ tư bị từ chối', t.gan_link('g1', 'BB', 'https://d-n-m-i-tau.vercel.app/xe-buyt/tuyen/25') = 'CB015');
select t.is('bình luận chữ thường vẫn gửi được', t.gan_link('g1', 'BB', 'còn phòng nhé') = 'ok');
select t.is('link ngoài không tính là gắn mục', t.gan_link('g1', 'BB', 'https://www.gov.mo/zh-hant/news/1/') = 'ok');
select t.is('sang bài khác thì gắn tiếp được', t.gan_link('g2', 'BB', 'https://d-n-m-i-tau.vercel.app/tin/abc') = 'ok');
select t.login('BA');
select t.is('người khác trong cùng bài vẫn gắn được', t.gan_link('g1', 'BA', 'https://d-n-m-i-tau.vercel.app/tin/abc') = 'ok');
select t.login('BB');
select t.code(format('select public.delete_comment(%L)', (select id from public.post_comments where client_id = t.id('m3'))));
select t.is('xóa một câu đã gắn thì gắn lại được', t.gan_link('g1', 'BB', 'https://d-n-m-i-tau.vercel.app/tin/abc') = 'ok');
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
