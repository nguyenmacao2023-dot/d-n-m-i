-- Kiểm thử listing_sort_indexes.sql. Chạy trên database chưa vá thì có mục hỏng: đó là bằng chứng.
-- Gieo 6.000 tin rồi hỏi kế hoạch chạy (explain) của đúng ba câu mà trang gửi: phải đi theo chỉ mục mới và không còn bước Sort.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) values (t.id('SX')) on conflict do nothing;
insert into public.listings (owner_id, category_id, title, description, price, currency, status, published_at, favorite_count, is_hidden)
  select t.id('SX'), 'thanh-ly', 'Tin gieo số ' || n, 'Để thử chỉ mục', case when n % 11 = 0 then null else (n * 37) % 5000 end,
    (array['MOP', 'VND', 'HKD', 'CNY'])[1 + n % 4]::public.currency_code, case when n % 13 = 0 then 'draft' else 'published' end::public.listing_status,
    now() - n * interval '1 minute', (n * 7) % 50, n % 17 = 0
  from generate_series(1, 6000) n;
analyze public.listings;

-- Kế hoạch của câu hỏi PostgREST gửi cho trang đầu (24 tin), gọn thành một dòng chữ.
create function t.ke_hoach(p_order text, p_where text default '') returns text language plpgsql as $$
declare v jsonb;
begin
  execute format('explain (format json) select * from public.listings where status = ''published'' and is_hidden = false %s order by %s limit 24', p_where, p_order) into v;
  return v::text;
end $$;
create function t.dung_thu_tu(p_order text) returns boolean language plpgsql as $$
declare a uuid[]; b uuid[];
begin
  execute format('select array_agg(id) from (select id from public.listings where status = ''published'' and is_hidden = false order by %s limit 200) x', p_order) into a;
  set local enable_indexscan = off; set local enable_bitmapscan = off;
  execute format('select array_agg(id) from (select id from public.listings where status = ''published'' and is_hidden = false order by %s limit 200) x', p_order) into b;
  reset enable_indexscan; reset enable_bitmapscan;
  return a = b;
end $$;

select t.is('giá tăng dần: đi theo chỉ mục, không xếp lại', t.ke_hoach('price_group asc, price asc, published_at desc, id asc') like '%listings_price_up_idx%' and t.ke_hoach('price_group asc, price asc, published_at desc, id asc') not like '%"Sort"%');
select t.is('giá giảm dần: đi theo chỉ mục, không xếp lại', t.ke_hoach('price_group asc, price desc, published_at desc, id asc') like '%listings_price_down_idx%' and t.ke_hoach('price_group asc, price desc, published_at desc, id asc') not like '%"Sort"%');
select t.is('nhiều lượt lưu: đi theo chỉ mục, không xếp lại', t.ke_hoach('favorite_count desc, published_at desc, id asc') like '%listings_saved_idx%' and t.ke_hoach('favorite_count desc, published_at desc, id asc') not like '%"Sort"%');
select t.is('lọc thêm theo khoảng giá và loại tiền vẫn dùng chỉ mục giá', t.ke_hoach('price_group asc, price asc, published_at desc, id asc', $$and currency = 'MOP' and price >= 100 and price <= 3000$$) like '%listings_price_%');
select t.is('khách (qua RLS) cũng đi theo chỉ mục', (select set_config('role', 'anon', false)) is not null and t.ke_hoach('favorite_count desc, published_at desc, id asc') like '%listings_saved_idx%');
reset role;
select t.is('thứ tự trả về giống hệt khi không dùng chỉ mục', t.dung_thu_tu('price_group asc, price asc, published_at desc, id asc') and t.dung_thu_tu('price_group asc, price desc, published_at desc, id asc') and t.dung_thu_tu('favorite_count desc, published_at desc, id asc'));
select t.is('tin nháp và tin bị ẩn không nằm trong chỉ mục', (select count(*) from pg_indexes where schemaname = 'public' and indexname in ('listings_price_up_idx', 'listings_price_down_idx', 'listings_saved_idx') and indexdef like '%WHERE%published%NOT is_hidden%') = 3);
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
