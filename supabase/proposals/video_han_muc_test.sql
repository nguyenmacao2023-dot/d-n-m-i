-- Kiểm thử video_han_muc.sql (database đã có video.sql). HMA gửi lại nhiều lần, HMB gửi rồi bỏ dở.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; delete from public.videos;
insert into auth.users (id) select t.id(k) from unnest(array['HMA','HMB']) k on conflict do nothing;
create function t.hm_giu(ai text, co int) returns uuid language sql as $$ select id from public.video_reserve(t.id(ai), 'video/mp4', co, 30) $$;
create function t.hm_ma(ai text, co int) returns text language plpgsql as $$ begin perform t.hm_giu(ai, co); return 'ok'; exception when others then return sqlstate; end $$;
-- Gửi trọn một video (giữ chỗ rồi báo đã tải), để chỉ còn vướng lượt trong ngày, không vướng dung lượng.
create function t.hm_gui(ai text, co int) returns text language plpgsql as $$ begin perform public.video_ready(t.hm_giu(ai, co), t.id(ai)); return 'ok'; exception when others then return sqlstate; end $$;

select t.hm_giu('HMA', 20971520) as dau \gset
select t.is('gửi lại cùng tệp thì dùng lại chỗ đã giữ', t.hm_giu('HMA', 20971520) = :'dau' and (select count(*) = 1 from public.videos));
select t.is('thử lại mười lần vẫn chưa hết chỗ', (select bool_and(t.hm_ma('HMA', 20971520) = 'ok') from generate_series(1, 10)));
update public.videos set created_at = now() - interval '4 hours';
select t.hm_ma('HMA', 20971520);
select t.is('gửi lại thì chưa bị dọn trong lúc đường dẫn mới còn hạn', not exists (select 1 from public.video_sweep(50)));
delete from public.videos; delete from private.throttle;
select t.hm_giu('HMA', 20971520) as dau \gset
select t.is('tệp khác thì giữ chỗ khác', t.hm_giu('HMA', 1000) is distinct from :'dau'::uuid);
select t.is('người khác cùng cỡ tệp không dùng chung chỗ', t.hm_giu('HMB', 20971520) is distinct from :'dau'::uuid);
delete from public.videos; delete from private.throttle;
select public.video_ready(t.hm_giu('HMA', 500), t.id('HMA'));
select t.hm_giu('HMA', 500);
select t.is('video đã tải xong thì không bị dùng lại', (select count(*) = 2 from public.videos));

delete from public.videos; delete from private.throttle;
select t.is('hai mươi video một ngày vẫn gửi được', (select bool_and(t.hm_gui('HMB', g) = 'ok') from generate_series(1, 20) g));
update public.videos set created_at = now() - interval '4 hours';
select public.video_forget(id) from public.video_sweep(50);
select t.is('dọn hết dòng bỏ dở', not exists (select 1 from public.videos));
select t.is('dọn rồi vẫn hết lượt trong ngày', t.hm_gui('HMB', 21) = 'PT429');
select t.is('người khác không bị tính chung', t.hm_gui('HMA', 21) = 'ok');
update private.throttle set resets_at = now() - interval '1 second' where key = 'video-day:' || t.id('HMB');
select t.is('sang ngày thì gửi lại được', t.hm_gui('HMB', 22) = 'ok');
delete from public.videos; delete from private.throttle;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
