---
name: de-xuat-sql
description: Viết thay đổi database Supabase cho Chợ Việt Macao theo bộ ba đề xuất, hoàn tác, bài thử trong supabase/proposals. Dùng khi cần thêm hoặc sửa bảng, cột, hàm, RLS, trigger, hoặc vá lỗi quyền.
---

# Đề xuất thay đổi database

Mọi thay đổi database đi qua `supabase/proposals/` trước. **Không tự chạy lên staging hay Production**; chỉ chạy khi chủ dự án đồng ý rõ ràng trong cuộc trò chuyện, staging trước, Production sau.

## Ba tệp cho mỗi thay đổi

| Tệp | Nội dung |
|---|---|
| `supabase/proposals/<ten>.sql` | Thay đổi. Dòng đầu là chú thích: làm gì, chạy sau tệp nào, cần cài Edge Function nào trước. Bọc trong `begin; ... commit;` |
| `supabase/proposals/<ten>_rollback.sql` | Gỡ sạch: sau khi chạy, cấu trúc và quyền phải **y như trước** (bộ thử so bằng `pg_dump`) |
| `supabase/proposals/<ten>_test.sql` | In `LỖI: ...` cho từng điều sai, in dòng có chữ `đạt` khi đúng. Chưa vá phải có ít nhất một `LỖI:`, vá rồi không còn dòng nào |

Xem mẫu gần nhất trước khi viết: `soat_loi_1230.sql` cùng `_rollback` và `_test` (bản vá), hoặc `doi_meo*` (thêm bảng và hàm).

## Quy tắc viết SQL

- Hàm `security definer` luôn có `set search_path = ''` và gọi tên đầy đủ (`public.`, `private.`).
- Bảng chỉ máy chủ dùng đặt trong schema `private` và `revoke all ... from public, anon, authenticated`.
- Bảng trong `public` phải bật RLS và có policy; quyền quản trị kiểm bằng `private.is_admin()`.
- Từ chối thì `raise exception '<câu tiếng Việt>' using errcode = '42501'` (không có quyền) hoặc `'22023'` (dữ liệu sai).
- Không sửa tệp trong `supabase/migrations/` hay đề xuất đã áp dụng; viết tệp mới.
- Không đưa khóa bí mật vào SQL.

## Nối vào bộ thử

Thêm tên đề xuất vào cuối `supabase/tests/run_local.sh` bằng `try_one`, đặt `goc` là bản database đã có những đề xuất mà tệp mới phụ thuộc (đọc các dòng cuối tệp để xem cách các đề xuất trước nối nhau). Chạy:

```bash
bash supabase/tests/run_local.sh
```

Cần PostgreSQL 15+ và không chạy bằng root. Không chạy được trên máy này thì nói rõ là chưa chạy; GitHub Actions (`Kiểm thử`) sẽ chạy khi đẩy mã.

## Phần giao diện đi kèm

- Ứng dụng dùng cột hoặc hàm mới: thêm vào `tests/trinh-duyet/may-chu-gia.mjs` theo đúng SQL, rồi chạy bài trình duyệt liên quan.
- Mã giao diện phải chạy được cả khi database **chưa** có thay đổi (đề xuất có thể được áp dụng sau khi mã đã lên).

## Ghi lại

- Tiêu đề commit bắt đầu bằng `Đề xuất (chưa áp dụng): ...` khi SQL chưa chạy lên đâu.
- Sau khi được áp dụng: ghi ngày, tên migration và thứ tự hoàn tác vào `docs/HANDOVER.md`, và dòng `supabase/proposals` trong `README.md`.
