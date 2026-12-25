-- Gỡ trọn Đăng nhanh (quick_posts, shots, source, draft, phone, split, limit). Tin đang chờ duyệt mất theo; tin đã duyệt là tin thường nên còn nguyên.
drop function public.submit_quick_post(text, text, text[], text[], text, text);
drop function public.admin_quick_posts();
drop function public.delete_quick_post(uuid);
drop function public.save_quick_draft(uuid, jsonb);
drop function public.split_quick_post(uuid, jsonb);
drop table public.quick_posts;
