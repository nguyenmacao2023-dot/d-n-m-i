-- "Quán của bạn tuần này" (#/quan-cua-toi/tuan), phần "Khách đọc bằng tiếng gì": ghi thêm NGÔN NGỮ GIAO DIỆN của người xem vào số liệu theo ngày của cửa hàng.
-- Trang báo cáo tuần chạy được ngay bằng store_stats sẵn có (merchant_pages.sql); tệp này chỉ thêm phần ngôn ngữ, bật bằng ngonNguKhach trong js/core/config.js.
--   1. Chỉ là con số gộp theo ngày và theo thứ tiếng, ví dụ {"vi": 12, "id": 3}. Không lưu ai xem, không lưu giờ xem, không lưu địa chỉ mạng.
--   2. Một người (hay một mạng) một lần mỗi ngày, dùng lại đúng dấu băm của log_store_hit (private.store_hits, tự xóa sau hai ngày). Chủ xem quán mình không đếm.
--   3. Chỉ nhận năm thứ tiếng của giao diện; chữ khác thì bỏ qua.
--   4. KHÔNG sửa log_store_hit: web bản cũ vẫn đếm lượt xem như trước; web bản mới gọi thêm log_store_lang.
-- Chủ cửa hàng và quản trị viên đọc cột mới qua đúng quyền đọc store_stats sẵn có; không ai tự ghi được.
-- Chạy sau merchant_pages.sql. Chưa áp dụng ở đâu. Hoàn tác: bao_cao_quan_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh.
begin;

alter table public.store_stats add column langs jsonb not null default '{}' check (jsonb_typeof(langs) = 'object');

create function public.log_store_lang(p_store uuid, p_lang text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Macau')::date; v_who text;
begin
  if p_lang is null or p_lang not in ('vi', 'zh-CN', 'en', 'id', 'tl') then return; end if;
  if not exists (select 1 from public.stores where id = p_store and not is_hidden and owner_id is distinct from auth.uid()) then return; end if;
  v_who := md5(coalesce(auth.uid()::text, trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), '') || v_day::text || p_store::text);
  insert into private.store_hits values (p_store, 'lang', v_day, v_who) on conflict do nothing;
  if not found then return; end if;
  insert into public.store_stats as t (store_id, day, langs) values (p_store, v_day, jsonb_build_object(p_lang, 1))
    on conflict (store_id, day) do update set langs = t.langs || jsonb_build_object(p_lang, coalesce((t.langs ->> p_lang)::int, 0) + 1);
end $$;

revoke execute on function public.log_store_lang(uuid, text) from public, anon, authenticated;
grant execute on function public.log_store_lang(uuid, text) to anon, authenticated;
commit;
