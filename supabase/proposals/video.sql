-- Video cho tin đăng và bài viết. Tệp nằm ở kho riêng "videos" của Supabase (hoặc Cloudflare R2), database giữ thẻ ghi và canh hạn mức.
-- Đường dẫn tải lên và xem do Edge Function "video" ký. Hoàn tác: video_rollback.sql. Kiểm thử: video_test.sql.
begin;
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  listing_id uuid references public.listings(id) on delete set null,
  post_id uuid references public.posts(id) on delete set null,
  key text not null unique,
  mime text not null check (mime in ('video/mp4', 'video/webm', 'video/quicktime')),
  size int not null check (size between 1 and 20971520),
  seconds int not null check (seconds between 1 and 60),
  ready boolean not null default false,
  store text not null default 'sb' check (store in ('sb', 'r2')), -- 'sb': kho Supabase; 'r2': Cloudflare R2
  created_at timestamptz not null default now(),
  check (num_nonnulls(listing_id, post_id) <= 1));
create unique index videos_listing_idx on public.videos (listing_id) where listing_id is not null;
create unique index videos_post_idx on public.videos (post_id) where post_id is not null;
create index videos_owner_idx on public.videos (owner_id);

-- Kho riêng tư, không có quyền cho người dùng: chỉ hàm "video" đọc ghi bằng đường dẫn ký sẵn.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 20971520, array['video/mp4', 'video/webm', 'video/quicktime']) on conflict (id) do nothing;

alter table public.videos enable row level security;
revoke all on public.videos from anon, authenticated;
-- Không cho đọc owner_id và key: người xem chỉ cần biết tin nào có video.
grant select (id, listing_id, post_id, seconds) on public.videos to anon, authenticated;
grant all on public.videos to service_role;
-- Thấy tin hay bài thì thấy video của nó: hai câu hỏi con chạy theo đúng quyền của người đang xem.
create policy "videos follow their listing or post" on public.videos for select using (
  exists (select 1 from public.listings l where l.id = listing_id) or exists (select 1 from public.posts p where p.id = post_id));

-- Giữ chỗ trước khi cấp đường dẫn tải lên: cả kho 9 GB (R2 miễn phí 10 GB), mỗi người 200 MB và 20 video một ngày.
create function public.video_reserve(p_owner uuid, p_mime text, p_size int, p_seconds int, p_store text default 'sb') returns table (id uuid, key text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_id uuid := gen_random_uuid(); v_key text;
begin
  if p_owner is null or p_mime is null or p_mime not in ('video/mp4', 'video/webm', 'video/quicktime')
    or p_size is null or p_size not between 1 and 20971520 or p_seconds is null or p_seconds not between 1 and 60
    or p_store is null or p_store not in ('sb', 'r2') then
    raise exception 'Video không hợp lệ' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('video:reserve', 0));
  -- Kho Supabase gói miễn phí có khoảng 1 GB cho cả ảnh và chat: video được 600 MB, mỗi người 100 MB.
  -- Đường dẫn tải của Supabase không khóa dung lượng, nên tệp chưa xác nhận tính đủ 20 MB.
  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size else 20971520 end), 0) from public.videos v where v.store = p_store)
    + p_size > (case p_store when 'r2' then 9663676416 else 629145600 end) then raise exception 'Kho video đã đầy' using errcode = 'VD001'; end if;
  if (select count(*) from public.videos v where v.owner_id = p_owner and v.created_at > now() - interval '1 day') >= 20 then raise exception 'Gửi quá nhiều' using errcode = 'PT429'; end if;
  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size else 20971520 end), 0) from public.videos v where v.owner_id = p_owner and v.store = p_store)
    + p_size > (case p_store when 'r2' then 209715200 else 104857600 end) then raise exception 'Hết chỗ video của bạn' using errcode = 'VD002'; end if;
  v_key := v_id || case p_mime when 'video/mp4' then '.mp4' when 'video/webm' then '.webm' else '.mov' end;
  insert into public.videos (id, owner_id, key, mime, size, seconds, store) values (v_id, p_owner, v_key, p_mime, p_size, p_seconds, p_store);
  return query select v_id, v_key;
end $$;

create function public.video_ready(p_video uuid, p_owner uuid) returns void language sql security definer set search_path = '' as $$
  update public.videos set ready = true where id = p_video and owner_id = p_owner $$;

/* Gắn và gỡ: người dùng gọi thẳng. Mỗi tin, mỗi bài một video. */
create function public.video_detach(p_listing uuid, p_post uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null or num_nonnulls(p_listing, p_post) <> 1 then raise exception 'Không hợp lệ' using errcode = '42501'; end if;
  if not exists (select 1 from public.listings l where l.id = p_listing and l.owner_id = v_me)
    and not exists (select 1 from public.posts p where p.id = p_post and p.author_id = v_me and p.post_type = 'community') then
    raise exception 'Chỉ sửa được tin và bài của mình' using errcode = '42501';
  end if;
  update public.videos set listing_id = null, post_id = null where listing_id = p_listing or post_id = p_post;
end $$;

create function public.video_attach(p_video uuid, p_listing uuid, p_post uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.videos v where v.id = p_video and v.owner_id = auth.uid() and v.ready
    and v.listing_id is null and v.post_id is null) then raise exception 'Không dùng được video này' using errcode = '42501'; end if;
  perform public.video_detach(p_listing, p_post); -- kiểm quyền với tin, bài và bỏ video cũ
  update public.videos set listing_id = p_listing, post_id = p_post where id = p_video;
end $$;

/* Dọn: video không còn gắn vào đâu (đăng dở, đã gỡ, đã xóa tin hay tài khoản). */
-- Chờ 3 giờ: đường dẫn tải của Supabase còn dùng được 2 giờ, xóa dòng sớm thì tệp tải muộn sẽ nằm lại mãi.
create function public.video_sweep(p_limit int) returns table (id uuid, key text, store text)
language sql stable security definer set search_path = '' as $$
  select v.id, v.key, v.store from public.videos v where v.listing_id is null and v.post_id is null and v.created_at < now() - interval '3 hours' order by v.created_at limit p_limit $$;
create function public.video_forget(p_video uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.videos where id = p_video and listing_id is null and post_id is null $$;

revoke all on function public.video_reserve(uuid, text, int, int, text), public.video_ready(uuid, uuid), public.video_sweep(int), public.video_forget(uuid) from public, anon, authenticated;
grant execute on function public.video_reserve(uuid, text, int, int, text), public.video_ready(uuid, uuid), public.video_sweep(int), public.video_forget(uuid) to service_role;
revoke all on function public.video_attach(uuid, uuid, uuid), public.video_detach(uuid, uuid) from public, anon;
grant execute on function public.video_attach(uuid, uuid, uuid), public.video_detach(uuid, uuid) to authenticated;
commit;
