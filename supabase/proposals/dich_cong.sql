-- Kho bản dịch dùng chung cho hàm dich-cong (tự dịch tin rao, bài viết, bình luận công khai).
-- Đã chạy trên staging ngày 30/12/2026; CHƯA chạy trên Production. Không có bảng này hàm vẫn dịch được, chỉ là mỗi máy phải gọi AI một lần cho mỗi nội dung.
-- Có bảng thì một nội dung chỉ dịch một lần cho mỗi ngôn ngữ, người sau đọc lại bản đã có: nhanh hơn và đỡ tốn tiền AI.
-- Chỉ khóa máy chủ (service role) đọc ghi; người dùng không chạm được vì bật RLS mà không có chính sách nào.
-- Chỉ chứa bản dịch của nội dung ĐANG công khai. Sửa nội dung thì source_hash đổi, bản cũ bị ghi đè ở lần dịch sau.
-- Hoàn tác: supabase/proposals/dich_cong_rollback.sql
create table if not exists public.public_translations (
  kind text not null check (kind in ('listing', 'post', 'comment', 'store')),
  ref uuid not null,
  lang text not null check (lang in ('vi', 'zh-CN', 'en', 'id', 'tl')),
  source_hash text not null,
  title text,
  body text not null default '',
  from_lang text,
  created_at timestamptz not null default now(),
  primary key (kind, ref, lang)
);
-- Bảng tạo từ bản đầu (chưa có 'store'): nới ràng buộc loại.
alter table public.public_translations drop constraint if exists public_translations_kind_check;
alter table public.public_translations add constraint public_translations_kind_check check (kind in ('listing', 'post', 'comment', 'store'));
alter table public.public_translations enable row level security;
revoke all on public.public_translations from anon, authenticated;
comment on table public.public_translations is 'Bản dịch máy của nội dung công khai, do Edge Function dich-cong ghi. Xóa cả bảng không mất gì ngoài tiền dịch lại.';
