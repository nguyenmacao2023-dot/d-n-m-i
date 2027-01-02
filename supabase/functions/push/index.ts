// Edge Function "push": nhận tín hiệu từ database, đọc nội dung, mã hóa và gửi tới máy đã bật thông báo.
// Nội dung được mã hóa riêng cho từng máy (RFC 8291), nên Google, Apple, Mozilla chỉ chuyển tiếp chứ không đọc được.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SECRET: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CONTACT = "https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app"; // dịch vụ đẩy đòi một địa chỉ của ứng dụng; đổi khi lên Production
const DAY = 86400;

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function rpc(name: string, args: unknown) {
  const headers: Record<string, string> = { apikey: SECRET, "Content-Type": "application/json" };
  if (!SECRET.startsWith("sb_")) headers.Authorization = `Bearer ${SECRET}`; // khóa kiểu cũ là JWT
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(args) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  return text ? JSON.parse(text) : null;
}

const utf8 = (text: string) => new TextEncoder().encode(text);
const to64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const from64 = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

/* Khóa ký của ứng dụng (VAPID). Tạo một lần ở lần chạy đầu rồi lưu trong database, không ai phải chép tay. */
const EC = { name: "ECDSA", namedCurve: "P-256" };
let vapid: Promise<{ publicKey: string; key: CryptoKey }> | null = null;
async function loadVapid() {
  let saved = await rpc("push_vapid", {});
  if (!saved) {
    const pair = await crypto.subtle.generateKey(EC, true, ["sign", "verify"]) as CryptoKeyPair;
    saved = await rpc("push_vapid", { p_new: JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey)) });
  }
  const { kty, crv, x, y, d } = JSON.parse(saved);
  return { publicKey: to64(join(new Uint8Array([4]), from64(x), from64(y))), key: await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, EC, false, ["sign"]) };
}
const getVapid = () => (vapid ??= loadVapid().catch((error) => { vapid = null; throw error; }));
async function signature(endpoint: string) {
  const { publicKey, key } = await getVapid();
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + DAY / 2, sub: CONTACT };
  const head = `${to64(utf8('{"typ":"JWT","alg":"ES256"}'))}.${to64(utf8(JSON.stringify(claims)))}`;
  return `vapid t=${head}.${to64(new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8(head))))}, k=${publicKey}`;
}

/* Mã hóa cho một máy: RFC 8291, kiểu aes128gcm. */
async function hkdf(salt: Uint8Array, secret: Uint8Array, info: Uint8Array, bytes: number) {
  const key = await crypto.subtle.importKey("raw", secret as BufferSource, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource }, key, bytes * 8));
}
async function encrypt(text: string, p256dh: string, auth: string) {
  const theirs = from64(p256dh);
  const theirKey = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const ours = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: theirKey }, pair.privateKey, 256));
  const secret = await hkdf(from64(auth), shared, join(utf8("WebPush: info\0"), theirs, ours), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", await hkdf(salt, secret, utf8("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(salt, secret, utf8("Content-Encoding: nonce\0"), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, join(utf8(text), new Uint8Array([2])))); // 2: đoạn cuối cùng
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, sealed); // 0 0 16 0 = 4096, độ dài mỗi đoạn
}

/* Chữ trên thông báo, theo ngôn ngữ đã chọn trên từng máy. Trùng với các mục notif.* trong js/i18n. */
type Job = { type: string; kind?: string; request?: boolean; name?: string; text?: string; ref?: string; quiet?: boolean; n?: Record<string, number>; note?: string | null; actor?: string; post?: string; listing?: string; devices: Device[] };
type Device = { endpoint: string; p256dh: string; auth: string; lang: string };
const WORDS: Record<string, Record<string, string>> = {
  vi: { member: "Thành viên", ring: "Đang gọi cho bạn. Mở để nghe.", call: "Cuộc gọi nhỡ", photo: "Đã gửi một ảnh", video: "Đã gửi một video", voice: "Đã gửi tin nhắn thoại", place: "Đã gửi một vị trí", request: "Muốn trò chuyện với bạn. Mở để xem và chấp nhận.", comment: "{name} bình luận bài viết của bạn", reply: "{name} trả lời bình luận của bạn", follow: "{name} đã theo dõi bạn", followBody: "Bấm để xem hồ sơ.", friend_request: "{name} muốn kết bạn với bạn", friend_requestBody: "Bấm để xem và chấp nhận.", friend_accepted: "{name} đã đồng ý kết bạn", friend_acceptedBody: "Bấm để xem hồ sơ hoặc nhắn tin.", merchant_request: "{name} xin làm thương gia", merchant_requestBody: "Bấm để đọc và duyệt đơn.", merchant_approved: "Bạn đã là thương gia", merchant_approvedBody: "Bấm để mở cửa hàng của bạn.", merchant_rejected: "Đơn xin làm thương gia chưa được duyệt", merchant_rejectedBody: "Bấm để xem lý do và gửi lại.", listing_expiring: "Tin của bạn sắp hết hạn", listing_expired: "Tin của bạn đã hết hạn", listing_new: "{name} vừa đăng tin mới", listing_offer: "{name} gợi ý cho tin bạn đang tìm", listing_match: "Có tin mới hợp với tìm kiếm của bạn", store_verified: "Cửa hàng của bạn đã được xác minh", store_verifiedBody: "Huy hiệu đã hiện cạnh tên cửa hàng.", quick_waiting: "Có {name} tin nhanh chờ duyệt", quick_waitingBody: "Bấm để xem và duyệt.", quick_ask: "Sen hỏi nhỏ về tin của bạn nha", quick_askBody: "Bấm để trả lời.", office_day: "Tổng kết chợ hôm nay", office_dayBody: "{posts} tin mới, {people} người mới. Còn {wait} việc chờ bạn.", office_down: "Web đang không mở được", office_downBody: "Trực máy thử hai lần đều hỏng. Bấm để xem.", office_guard: "Có tin đáng nghi", office_guardBody: "{suspects} tin cần bạn xem. Chưa có tin nào bị ẩn.", office_land: "Thổ địa cần bạn xem", office_landBody: "Có lời nhắn Quanh đây đang bị tạm ẩn. Bấm để quyết.", group_join_request: "{name} xin vào nhóm", group_join_requestBody: "Bấm để xem và duyệt yêu cầu.", group_approved: "Đã được duyệt vào nhóm", group_approvedBody: "Bấm để mở nhóm.", group_meetup_soon: "Kèo sắp bắt đầu trong 2 giờ", group_meetup_soonBody: "Bấm để xem địa điểm hẹn.", paper_due_soon: "{name} sắp tới hạn", paper_due_soonBody: "Bấm để xem mục Giấy tờ.", rate_target_hit: "Tỷ giá {name} đã chạm mốc", rate_target_hitBody: "Bấm để xem bảng Tỷ giá.", test: "Chợ Việt Macao", testBody: "Thông báo trên máy này đã hoạt động." },
  "zh-CN": { member: "会员", ring: "正在呼叫您，点击接听。", call: "未接来电", photo: "发送了一张图片", video: "发送了一段视频", voice: "发送了一条语音", place: "发送了一个位置", request: "想和你聊天，打开查看并决定是否接受。", comment: "{name} 评论了你的帖子", reply: "{name} 回复了您的评论", follow: "{name} 关注了你", followBody: "点击查看资料。", friend_request: "{name} 想加你为好友", friend_requestBody: "点击查看并决定是否接受。", friend_accepted: "{name} 已同意加你为好友", friend_acceptedBody: "点击查看资料或发消息。", merchant_request: "{name} 申请成为商家", merchant_requestBody: "点击查看并审核。", merchant_approved: "你已成为商家", merchant_approvedBody: "点击开设你的店铺。", merchant_rejected: "商家申请未通过", merchant_rejectedBody: "点击查看原因并重新提交。", listing_expiring: "你的信息即将到期", listing_expired: "你的信息已到期", listing_new: "{name} 发布了新信息", listing_offer: "{name} 为您的求购信息推荐了内容", listing_match: "有符合您搜索的新信息", store_verified: "你的店铺已通过认证", store_verifiedBody: "认证标志已显示在店铺名称旁。", quick_waiting: "有 {name} 条快速发布待审核", quick_waitingBody: "点击查看并审核。", quick_ask: "小莲想问一下你的信息", quick_askBody: "点击回答。", office_day: "今日市场小结", office_dayBody: "新信息 {posts} 条，新成员 {people} 位。还有 {wait} 件事等你处理。", office_down: "网站打不开", office_downBody: "连续两次检查都失败，点击查看。", office_guard: "有可疑信息", office_guardBody: "{suspects} 条需要你查看，尚未隐藏任何信息。", office_land: "土地猫请你看一下", office_landBody: "有一条“附近”留言已暂时隐藏，点击决定。", group_join_request: "{name} 申请加入小组", group_join_requestBody: "点击查看并审核申请。", group_approved: "入组申请已通过", group_approvedBody: "点击打开小组。", group_meetup_soon: "聚会将在2小时内开始", group_meetup_soonBody: "点击查看集合地点。", paper_due_soon: "{name} 即将到期", paper_due_soonBody: "点击查看证件提醒。", rate_target_hit: "{name} 汇率已达到目标", rate_target_hitBody: "点击查看汇率表。", test: "Chợ Việt Macao", testBody: "此设备已能收到通知。" },
  en: { member: "Member", ring: "Is calling you. Open to answer.", call: "Missed call", photo: "Sent a photo", video: "Sent a video", voice: "Sent a voice message", place: "Sent a location", request: "Wants to chat with you. Open to view and accept.", comment: "{name} commented on your post", reply: "{name} replied to your comment", follow: "{name} followed you", followBody: "Tap to see their profile.", friend_request: "{name} sent you a friend request", friend_requestBody: "Tap to view and accept.", friend_accepted: "{name} accepted your friend request", friend_acceptedBody: "Tap to view their profile or chat.", merchant_request: "{name} applied to become a merchant", merchant_requestBody: "Tap to read and review.", merchant_approved: "You are now a merchant", merchant_approvedBody: "Tap to open your shop.", merchant_rejected: "Your merchant application was not approved", merchant_rejectedBody: "Tap to see why and apply again.", listing_expiring: "Your listing is about to expire", listing_expired: "Your listing has expired", listing_new: "{name} posted a new listing", listing_offer: "{name} suggested something for your request", listing_match: "A new listing matches your search", store_verified: "Your shop is now verified", store_verifiedBody: "The badge now appears next to your shop's name.", quick_waiting: "Quick posts waiting for review: {name}", quick_waitingBody: "Tap to review.", quick_ask: "Sen has a question about your post", quick_askBody: "Tap to answer.", office_day: "Today at the market", office_dayBody: "New listings: {posts}. New people: {people}. Waiting for you: {wait}.", office_down: "The website is not opening", office_downBody: "Two checks in a row failed. Tap to see.", office_guard: "Suspicious listings", office_guardBody: "To check: {suspects}. Nothing has been hidden.", office_land: "The map cat needs you", office_landBody: "A nearby message is hidden for now. Tap to decide.", group_join_request: "{name} asked to join your group", group_join_requestBody: "Tap to review the request.", group_approved: "You were approved to join the group", group_approvedBody: "Tap to open the group.", group_meetup_soon: "Meetup starts within 2 hours", group_meetup_soonBody: "Tap to see the location.", paper_due_soon: "{name} is expiring soon", paper_due_soonBody: "Tap to open Documents.", rate_target_hit: "{name} rate hit your target", rate_target_hitBody: "Tap to open Exchange Rates.", test: "Chợ Việt Macao", testBody: "Notifications work on this device." },
  id: { member: "Anggota", ring: "Sedang meneleponmu. Buka untuk menjawab.", call: "Panggilan tak terjawab", photo: "Mengirim foto", video: "Mengirim video", voice: "Mengirim pesan suara", place: "Mengirim lokasi", request: "Ingin mengobrol denganmu. Buka untuk melihat dan menerima.", comment: "{name} mengomentari postinganmu", reply: "{name} membalas komentarmu", follow: "{name} mulai mengikutimu", followBody: "Tekan untuk melihat profil.", friend_request: "{name} ingin berteman denganmu", friend_requestBody: "Tekan untuk melihat dan menerima.", friend_accepted: "{name} menerima permintaan temanmu", friend_acceptedBody: "Tekan untuk melihat profil atau mengobrol.", merchant_request: "{name} mendaftar jadi pedagang", merchant_requestBody: "Tekan untuk membaca dan meninjau permohonan.", merchant_approved: "Kamu sekarang pedagang", merchant_approvedBody: "Tekan untuk membuka tokomu.", merchant_rejected: "Permohonan jadi pedagang belum disetujui", merchant_rejectedBody: "Tekan untuk melihat alasannya dan mengirim lagi.", listing_expiring: "Iklanmu hampir habis masa tayang", listing_expired: "Iklanmu sudah habis masa tayang", listing_new: "{name} baru memasang iklan", listing_offer: "{name} menawarkan sesuatu untuk yang kamu cari", listing_match: "Ada iklan baru yang cocok dengan pencarianmu", store_verified: "Tokomu sudah terverifikasi", store_verifiedBody: "Lencana kini tampil di samping nama toko.", quick_waiting: "Iklan cepat menunggu ditinjau: {name}", quick_waitingBody: "Tekan untuk meninjau.", quick_ask: "Sen punya pertanyaan tentang iklanmu", quick_askBody: "Tekan untuk menjawab.", office_day: "Hari ini di pasar", office_dayBody: "Iklan baru: {posts}. Orang baru: {people}. Menunggumu: {wait}.", office_down: "Situs tidak bisa dibuka", office_downBody: "Dua kali pemeriksaan berturut-turut gagal. Tekan untuk melihat.", office_guard: "Iklan mencurigakan", office_guardBody: "Perlu diperiksa: {suspects}. Belum ada yang disembunyikan.", office_land: "Kucing peta butuh kamu", office_landBody: "Satu pesan di sekitar sedang disembunyikan sementara. Tekan untuk memutuskan.", group_join_request: "{name} meminta bergabung ke grup", group_join_requestBody: "Tekan untuk meninjau permintaan.", group_approved: "Permintaan gabung grupmu disetujui", group_approvedBody: "Tekan untuk membuka grup.", group_meetup_soon: "Kumpul dimulai dalam 2 jam", group_meetup_soonBody: "Tekan untuk melihat lokasi.", paper_due_soon: "{name} segera kedaluwarsa", paper_due_soonBody: "Tekan untuk membuka Dokumen.", rate_target_hit: "Kurs {name} mencapai targetmu", rate_target_hitBody: "Tekan untuk membuka Kurs.", test: "Chợ Việt Macao", testBody: "Notifikasi berfungsi di perangkat ini." },
  tl: { member: "Miyembro", ring: "Tumatawag sa iyo. Buksan para sagutin.", call: "Missed call", photo: "Nagpadala ng photo", video: "Nagpadala ng video", voice: "Nagpadala ng voice message", place: "Nagpadala ng location", request: "Gustong makipag-chat sa iyo. Buksan para tingnan at tanggapin.", comment: "Nag-comment si {name} sa post mo", reply: "Nag-reply si {name} sa comment mo", follow: "Na-follow ka ni {name}", followBody: "I-tap para makita ang profile.", friend_request: "Nagpadala si {name} ng friend request", friend_requestBody: "I-tap para tingnan at tanggapin.", friend_accepted: "Tinanggap ni {name} ang friend request mo", friend_acceptedBody: "I-tap para makita ang profile o mag-chat.", merchant_request: "Nag-apply si {name} bilang merchant", merchant_requestBody: "I-tap para basahin at i-review.", merchant_approved: "Merchant ka na", merchant_approvedBody: "I-tap para magbukas ng shop.", merchant_rejected: "Hindi na-approve ang merchant application mo", merchant_rejectedBody: "I-tap para makita ang dahilan at mag-apply ulit.", listing_expiring: "Malapit nang mag-expire ang listing mo", listing_expired: "Expired na ang listing mo", listing_new: "Nag-post si {name} ng bagong listing", listing_offer: "May iminungkahi si {name} para sa request mo", listing_match: "May bagong listing na tugma sa search mo", store_verified: "Verified na ang shop mo", store_verifiedBody: "Lalabas na ang badge sa tabi ng pangalan ng shop mo.", quick_waiting: "Mga quick post na naghihintay ng review: {name}", quick_waitingBody: "I-tap para i-review.", quick_ask: "May tanong si Sen tungkol sa post mo", quick_askBody: "I-tap para sumagot.", office_day: "Ngayong araw sa market", office_dayBody: "Bagong post: {posts}. Bagong tao: {people}. Naghihintay sa iyo: {wait}.", office_down: "Hindi mabuksan ang website", office_downBody: "Dalawang sunod na check ang pumalya. I-tap para tingnan.", office_guard: "May kahina-hinalang post", office_guardBody: "Kailangang tingnan: {suspects}. Wala pang itinatago.", office_land: "Kailangan ka ng map cat", office_landBody: "May nearby message na pansamantalang nakatago. I-tap para magpasya.", group_join_request: "Humiling si {name} na sumali sa grupo", group_join_requestBody: "I-tap para i-review ang hiling.", group_approved: "Na-approve ka nang sumali sa grupo", group_approvedBody: "I-tap para buksan ang grupo.", group_meetup_soon: "Magsisimula ang meetup sa loob ng 2 oras", group_meetup_soonBody: "I-tap para makita ang lugar.", paper_due_soon: "Malapit nang mag-expire ang {name}", paper_due_soonBody: "I-tap para buksan ang Mga Dokumento.", rate_target_hit: "Naabot ng {name} ang target mo", rate_target_hitBody: "I-tap para buksan ang Palitan.", test: "Chợ Việt Macao", testBody: "Gumagana na ang notifications sa device na ito." },
};
const LINKS: Record<string, (j: Job) => string> = {
  message: (j) => `#/tro-chuyen/${j.ref}`, call: (j) => `#/tro-chuyen/${j.ref}`, follow: (j) => `#/nguoi-dung/${j.actor}`, friend_request: () => "#/ban-be?muc=loi-moi", friend_accepted: (j) => `#/nguoi-dung/${j.actor}`, merchant_request: () => "#/quan-tri?tab=don-xin", merchant_approved: () => "#/tai-khoan/cua-hang", merchant_rejected: () => "#/xin-lam-thuong-gia", listing_expiring: (j) => `#/tin/${j.listing}`, listing_expired: (j) => `#/tin/${j.listing}`, listing_new: (j) => `#/tin/${j.listing}`, listing_offer: (j) => `#/tin/${j.listing}`, listing_match: (j) => `#/tin/${j.listing}`, store_verified: () => "#/tai-khoan/cua-hang", quick_waiting: () => "#/duyet-tin", quick_ask: () => "#/dang-nhanh", office_day: () => "#/van-phong", office_down: () => "#/van-phong", office_guard: () => "#/van-phong", office_land: () => "#/van-phong", group_join_request: (j) => `#/nhom/${j.ref}`, group_approved: (j) => `#/nhom/${j.ref}`, group_meetup_soon: (j) => `#/nhom/${j.ref}?tab=hen-gap`, paper_due_soon: () => "#/giay-to", rate_target_hit: () => "#/ty-gia",
};
const PUSH_HOST = /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9-]+\.push\.services\.mozilla\.com)$/;
export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    if (u.protocol !== "https:" || u.port !== "" || u.username !== "" || u.password !== "") return false;
    return endpoint.length <= 1000 && PUSH_HOST.test(u.hostname);
  } catch { return false; }
}
function compose(job: Job, lang: string) {
  const words = WORDS[lang] ?? WORDS.vi;
  const name = job.name || words.member;
  const url = LINKS[job.type]?.(job) ?? (job.post ? `#/bai/${job.listing ? `tin-${job.listing}` : job.post}` : "#/thong-bao");
  if (job.type === "message") return { title: name, body: job.request ? words.request : job.text || words[job.kind ?? "photo"] || words.photo, url, tag: `chat-${job.ref}`, quiet: job.quiet, lang };
  if (job.type === "call") return { title: name, body: words.ring, url, tag: `chat-${job.ref}`, isCall: true, lang }; // cùng nhãn với tin nhắn: "Cuộc gọi nhỡ" đến sau thay chỗ
  const tpl = Object.hasOwn(words, job.type) ? words[job.type] : words.test;
  const bodyTpl = Object.hasOwn(words, `${job.type}Body`) ? words[`${job.type}Body`] : "";
  return { title: tpl.replace("{name}", () => name), body: job.text || bodyTpl.replace(/\{(\w+)\}/g, (_, k) => String(job.n?.[k] ?? 0)) + (job.note ? ` ${job.note}` : ""), url, tag: { test: "test", quick_waiting: "quick", quick_ask: "ask", office_day: "office-day", office_down: "office-down", office_guard: "office-guard", office_land: "office-land", group_join_request: `grp-join-${job.ref}`, group_approved: `grp-ok-${job.ref}`, group_meetup_soon: `grp-mt-${job.ref}`, paper_due_soon: `paper-${job.ref}`, rate_target_hit: `fx-${job.ref}` }[job.type] ?? `notif-${job.ref}`, quiet: job.quiet, lang };
}

/** Trả về true nếu máy này không còn nhận được nữa và cần gỡ. */
async function deliver(job: Job, device: Device) {
  if (!isAllowedPushEndpoint(device.endpoint)) return true;
  try {
    const text = JSON.stringify(compose(job, device.lang));
    let body;
    try { body = await encrypt(text, device.p256dh, device.auth); } catch { return true; } // khóa không phải của một máy thật
    const headers: Record<string, string> = { Authorization: await signature(device.endpoint), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(job.type === "call" ? 30 : job.type === "test" ? 300 : DAY), Urgency: job.type === "message" || job.type === "call" || job.type === "test" ? "high" : "normal" };
    if (job.type === "message" || job.type === "call") headers.Topic = job.ref!.replaceAll("-", ""); // máy đang tắt chỉ nhận tin mới nhất của mỗi cuộc trò chuyện
    const r = await fetch(device.endpoint, { method: "POST", headers, body, redirect: "error", signal: AbortSignal.timeout(8000) });
    await r.body?.cancel();
    if (!r.ok) console.warn("push", new URL(device.endpoint).host, r.status); // không ghi địa chỉ máy hay nội dung
    return r.status === 404 || r.status === 410;
  } catch (error) { console.error("push", new URL(device.endpoint).host, (error as Error).name); return false; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const raw = req.method === "POST" && Number(req.headers.get("content-length") ?? 0) <= 1024 ? await req.text() : "";
    let body = null;
    try { body = new TextEncoder().encode(raw).length <= 1024 ? JSON.parse(raw) : null; } catch { /* không phải JSON */ }
    if (body?.kind === "key") return json(200, { key: (await getVapid()).publicKey }); // phần công khai, trình duyệt cần để đăng ký
    if (typeof body?.kind !== "string" || !/^[0-9a-f-]{36}$/.test(body.id)) return json(400, { error_code: "bad_request" });
    const pushKey = req.headers.get("x-push-key")?.trim() ?? "";
    if (!pushKey) return json(403, { error_code: "denied" });
    const job: Job | null = await rpc("push_job", { p_key: pushKey, p_kind: body.kind, p_id: body.id });
    if (!job) return json(403, { error_code: "denied" });
    const dead = await Promise.all(job.devices.map((d) => deliver(job, d)));
    const gone = job.devices.filter((_, i) => dead[i]).map((d) => d.endpoint);
    if (gone.length) await rpc("push_drop", { p_endpoints: gone });
    return json(200, { devices: job.devices.length, gone: gone.length });
  } catch (error) {
    console.error("push", (error as Error).message);
    return json(500, { error_code: "server" });
  }
});
