// Đăng nhanh không cần tài khoản (supabase/proposals/quick_posts.sql).
import { PLACE_MARKS } from '../data/moc-macao.js';
import { readStore, writeStore } from '../core/storage.js';
import { t } from '../core/i18n.js';
import { hasFeature } from '../core/config.js';
import * as api from './supabase.js';
import { guessTyped, approvedText } from './quick-rules.js';
import { findPhotos, matchCrops, matchRows, keepFirst } from './photo-split.js';
import { findPhone, hidePhones } from '../core/che-so.js';
import { CATEGORIES } from '../data/categories.js';

export const sendQuick = async ({ body, phone, images, shots, seller, source, place = null }) => {
  const post = { p_body: body, p_phone: phone, p_images: images, p_shots: shots, p_seller: seller, p_source: source };
  if (place && hasFeature('viTriNhanh')) await api.rpc('submit_quick_post_at', { ...post, p_place: place }, { timeout: 60000 }); else await api.rpc('submit_quick_post', post, { timeout: 60000 });
  writeStore('cho-bot', true);
};
// Danh sách chỉ lấy chữ: mỗi ảnh chụp vài trăm KB, tải kèm thì ba mươi tin trên mạng chậm là quá giờ, trang không mở được.
export const listQuick = async () => (hasFeature('dangNhanh') ? api.rpc(`admin_quick_posts?select=id,body,phone,created_at,seller,source,draft,user_id${hasFeature('viTriNhanh') ? ',place' : ''}`, {}) : []);
const photos = new Map();
/** Ảnh của một tin chờ. Ảnh tin chờ không đổi nên nhớ lại: đăng xong một tin rồi quay về danh sách thì không tải lại. */
export async function quickPhotos(id) {
  if (!photos.has(id)) {
    const [row] = await api.rpc(`admin_quick_posts?select=images,shots&id=eq.${id}`, {}, { timeout: 60000 });
    if (photos.size >= 40) photos.delete(photos.keys().next().value);
    photos.set(id, { images: row?.images ?? [], shots: row?.shots ?? [] });
  }
  return photos.get(id);
}
// Chỉ lấy mã tin để đếm, không tải ảnh. Lỗi thì coi như 0 để trang vẫn mở.
export const countQuick = async () => (hasFeature('dangNhanh') ? api.rpc('admin_quick_posts?select=id', {}).then((rows) => rows.length, () => 0) : 0);
/** Cho tin vừa đăng đứng tên người gửi tin chờ. Trả về false nếu không chuyển. */
export const handOver = (listing, quick) => api.rpc('hand_over_listing', { p_listing: listing, p_quick: quick });
export const deleteQuick = async (id) => { await api.rpc('delete_quick_post', { p_id: id }); photos.delete(id); };

/** Tin chờ của chính mình, và câu trả lời cho điều bot hỏi. */
export const myQuick = async () => (hasFeature('botHoi') ? api.rpc('my_quick_posts', {}) : []);
/** Tin của mình mà bot đang chờ trả lời. Máy này chưa gửi tin chờ nào thì không hỏi máy chủ. */
export async function askedQuick() {
  if (!readStore('cho-bot', false)) return [];
  const rows = await myQuick();
  if (!rows.length) writeStore('cho-bot', false);
  return rows.filter((r) => r.draft && r.answers < 3 && readQuickDraft(r.draft).askMessage);
}
export const skipQuick = (id) => api.rpc('skip_quick_question', { p_id: id });
export const answerQuick = (id, answer) => api.rpc('answer_quick_post', { p_id: id, p_text: answer });

const VERDICTS = ['ready', 'ask', 'not_listing', 'reject'];
const text = (v) => String(v ?? '');

const money = (i, currency) => `${Number(i.price).toLocaleString('vi-VN')} ${currency}${i.unit && `/${i.unit}`}`;

/** Lọc một bản viết (AI trả về hoặc lưu sẵn) theo đúng danh mục và lựa chọn của form. */
export function readQuickDraft(ai) {
  const category = CATEGORIES.find((c) => c.slug === ai.category);
  const attributes = {};
  for (const { key, value } of ai.attributes ?? []) {
    const f = category?.fields.find((x) => x.key === key);
    if (!f || !value) continue;
    if (f.type === 'checks') attributes[key] = text(value).split(',').map((v) => v.trim()).filter((v) => f.options.includes(v));
    else if (f.type !== 'select' || f.options.includes(value)) attributes[key] = value;
  }
  const skipped = ai.skipped === true;
  const told = VERDICTS.includes(ai.verdict) ? ai.verdict : 'ask';
  // Người gửi nói không có gì thêm, AI cũng không nhắc gì: hết việc phải hỏi. Ô bắt buộc còn trống thì form vẫn đòi.
  const verdict = skipped && told === 'ask' && !ai.warnings?.length ? 'ready' : told;
  const currency = ['MOP', 'HKD', 'CNY', 'USD', 'VND'].includes(ai.currency) ? ai.currency : 'MOP';
  const items = (ai.items ?? []).map((i) => ({ name: text(i.name).trim().slice(0, 80), price: text(i.price).replace(/\D/g, ''), unit: text(i.unit).trim().slice(0, 12), photo: Number(i.photo) || 0 })).filter((i) => i.name).slice(0, 20);
  // Bảng giá do web tự xếp, mỗi món một dòng. Nhiều món thì không chọn một giá chung.
  const table = items.length > 1 ? `\n\nBẢNG GIÁ\n${items.map((i) => `• ${i.name}: ${i.price ? money(i, currency) : 'hỏi giá'}`).join('\n')}` : '';
  // Ghi giờ bài gốc ngay trong tin, để người xem biết tin còn mới hay đã cũ.
  const posted = text(ai.posted_at).trim();
  const when = posted ? `\n\n🕒 Bài gốc đăng: ${posted}` : '';
  // Không phải tin rao thì không chọn sẵn danh mục, để không lỡ tay đăng vào chợ.
  const values = { category: verdict === 'not_listing' ? '' : category?.slug ?? '', title: text(ai.title).slice(0, 120), description: (text(ai.description) + table).trim().slice(0, 3000 - when.length) + when,
    price: items.length > 1 ? '' : text(ai.price).replace(/\D/g, ''), currency, area: text(ai.area), attributes };
  return { verdict, skipped, askMessage: text(ai.ask_message), values, warnings: (ai.warnings ?? []).map(text), items, seller: text(ai.seller).replace(/\s+/g, ' ').trim().slice(0, 60), phone: text(ai.phone).replace(/[^\d+]/g, '').slice(0, 20), crops: ai.crops ?? [], alone: ai.alone === true, postedAt: text(ai.posted_at) };
}

/** Bản viết của một tin chờ: chữ người đăng đã xem trước khi gửi thì giữ đúng từng chữ, phần còn lại theo bot. */
export function draftOf(row, ai = readQuickDraft(row.draft)) {
  const seen = approvedText(row.body);
  return seen ? { ...ai, values: { ...ai.values, ...seen } } : ai;
}

const categoryList = () => CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, fields: c.fields.map(({ key, label, type, options }) => ({ key, label, type, options })) }));
/** Số điện thoại người gửi đã ghi trong bài, để hỏi lại cho chắc; không có thì ''. */
export const phoneIn = (typed) => findPhone(typed);

/** Viết hộ người đăng từ câu trả lời, chữ gõ vội và ảnh. Máy chủ chưa bật AI thì đoán vài ô bằng quy tắc có sẵn, không viết lại câu chữ.
    facts: [{ label, value }]. style: short | full | warm khi xin viết lại bản previous.
    screens: seen là ảnh chụp bài của người đăng, AI đọc chữ trong đó và có thể trả cả số điện thoại. */
export async function helpWrite({ typed = '', category = '', facts = [], photos: seen = [], style = '', previous = null, screens = false }) {
  const phone = findPhone(typed).replace(/[^\d+]/g, '');
  try {
    if (!hasFeature('vietGiup')) throw new api.ApiError('', { status: 404 });
    // Số điện thoại web tự điền vào ô riêng, không gửi cho AI: chữ gõ, câu trả lời và bản viết trước đều che.
    const hide = (v) => hidePhones(v).trim();
    const body = hide(typed);
    const told = facts.map((f) => ({ ...f, value: hide(f.value) })).filter((f) => f.value);
    if (body.length < 5 && !told.length && !seen.length) throw new api.ApiError(t('help.empty'));
    const ai = await api.writeHelp({ text: body, category, facts: told, photos: seen, style, ...(screens && { screens }), ...(previous && { previous: { title: hide(previous.title), description: hide(previous.description) } }), categories: categoryList() });
    const { values, warnings } = readQuickDraft({ ...ai, verdict: 'ready' });
    return { ai: true, values, warnings: warnings.slice(0, 3), phone: phone || (screens ? ai.phone ?? '' : '') };
  } catch (error) {
    if (error.status === 429) throw new api.ApiError(t('help.limit'), error);
    if (error.status === 422) throw new api.ApiError(t('help.notListing'), error);
    if (error.status === 502) throw new api.ApiError(t('help.failed'), error);
    if (![404, 503].includes(error.status)) throw error;
    const values = guessTyped(typed);
    return { ai: false, values: { category: values.category, title: values.title, price: values.price, currency: values.currency, area: values.area, attributes: values.attributes }, warnings: [], phone };
  }
}

const judged = new Map();
/** Nhờ AI nhìn lại ảnh đã cắt: bỏ ảnh hỏng, gọt mép, chọn ảnh bìa. Trả về { images, items } đã xếp lại, hoặc y như cũ khi AI không trả lời. */
export async function polishPhotos(id, images, items, title) {
  if (!images.length || !hasFeature('vietTin')) return { images, items };
  const key = `${id}:${images.map((src) => src.length).join()}`;
  const kept = readStore('soat-anh', {});
  if (!judged.has(key)) judged.set(key, kept[key] ? Promise.resolve(kept[key]) : api.checkPhotos({ id, photos: images.slice(0, 8), title, categories: categoryList() }).then((check) => {
    // Giữ lại trên máy: mở lại danh sách chờ thì không hỏi AI lần nữa.
    if (check?.photos) writeStore('soat-anh', Object.fromEntries([...Object.entries(readStore('soat-anh', {})).slice(-39), [key, check]]));
    return check;
  }).catch((error) => { console.warn(error); judged.delete(key); return null; }));
  const check = await judged.get(key);
  if (check?.photos?.length !== Math.min(images.length, 8)) return { images, items };
  const order = images.map((_, i) => i).filter((i) => check.photos[i]?.keep !== false);
  if (order.includes(check.cover)) order.sort((a, b) => (b === check.cover) - (a === check.cover));
  const trimmed = await Promise.all(order.map((i) => (check.photos[i] ? trimPhoto(images[i], check.photos[i].trim) : images[i])));
  return { images: trimmed, items: items.map((item) => ({ ...item, photo: item.photo ? order.indexOf(item.photo - 1) + 1 : 0 })) };
}
async function trimPhoto(src, { x1, y1, x2, y2 }) {
  if (x1 <= 1 && y1 <= 1 && x2 >= 99 && y2 >= 99) return src;
  const img = new Image();
  img.src = src;
  await img.decode();
  const box = [img.width * x1, img.height * y1, img.width * (x2 - x1), img.height * (y2 - y1)].map((n) => Math.round(n / 100));
  if (box[2] < 80 || box[3] < 80) return src;
  const canvas = Object.assign(document.createElement('canvas'), { width: box[2], height: box[3] });
  canvas.getContext('2d').drawImage(img, ...box, 0, 0, box[2], box[3]);
  return canvas.toDataURL('image/jpeg', 0.88);
}

/** Vừa gửi xong thì nhờ AI viết luôn (máy chủ viết ngầm). Không được thì thôi: quản trị viên mở tin là viết. */
export const writeMine = async () => { if (hasFeature('vietTin')) await api.writePost({ mine: true, categories: categoryList() }).catch(() => {}); };

/** Mỗi ảnh chụp thành một tin chờ. Gửi lần lượt và nhờ AI viết ngay sau từng tin: máy chủ chỉ viết hai tin mỗi lần gọi. */
export async function sendShots(shots, onSent) {
  for (const shot of shots) {
    await sendQuick({ body: '', phone: '', images: [], shots: [shot], seller: '', source: '' });
    await writeMine();
    onSent();
  }
}
/** Mã các tin đang chờ mà AI chưa viết: chỉ lấy chữ, không tải ảnh. */
export const unwrittenQuick = async () => (await api.rpc('admin_quick_posts?select=id,draft', {})).filter((r) => !r.draft).map((r) => r.id);

/** Nhờ AI viết ngay (cần khóa API trên máy chủ). Trả về bản viết, { split } khi đã tách thành nhiều tin, hoặc { writing } khi máy chủ còn đang viết. */
export async function draftQuick(id) {
  if (!hasFeature('vietTin')) throw new api.ApiError('', { status: 404 });
  // wait: máy chủ đang viết ngầm đúng tin này thì trả { writing }, không viết lần hai.
  const done = await api.writePost({ id, wait: true, categories: categoryList() });
  if (done.writing) return { writing: true };
  return done.split ? { split: done.split } : readQuickDraft(done);
}

/** Cắt phần ảnh chụp đồ, phòng ra khỏi ảnh màn hình theo khung (điểm ảnh) AI chỉ. Khung quá nhỏ hoặc sai thì bỏ. */
export async function cropShots(shots, crops) {
  const out = [];
  for (const { shot, x1, y1, x2, y2 } of crops) {
    if (!shots[shot]) continue;
    const img = new Image();
    img.src = shots[shot];
    await img.decode();
    const [left, top] = [Math.max(0, x1), Math.max(0, y1)];
    const [w, h] = [Math.min(img.width, x2) - left, Math.min(img.height, y2) - top];
    if (w < 80 || h < 80) continue;
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    canvas.getContext('2d').drawImage(img, left, top, w, h, 0, 0, w, h);
    out.push(canvas.toDataURL('image/jpeg', 0.82));
  }
  return out;
}

/** Chụp hai lần một bài hay dính cùng một ảnh: bỏ ảnh lặp, đánh lại số ảnh của từng món. Trả về { images, items }. */
export async function dropTwins(images, items = []) {
  const prints = await Promise.all(images.map(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 16, 16);
    return { ratio: img.width / img.height, dots: ctx.getImageData(0, 0, 16, 16).data };
  }));
  const { keep, place } = keepFirst(prints);
  return { images: keep.map((i) => images[i]), items: items.map((item) => ({ ...item, photo: item.photo ? (place[item.photo - 1] ?? -1) + 1 : 0 })) };
}

/** Khi chưa có AI: tìm khung các ảnh trong ảnh màn hình, cùng dạng với crops của AI. Dò trên bản thu nhỏ cho nhanh. */
export async function findCrops(shots, loose = false) {
  const out = [];
  for (const [shot, src] of shots.entries()) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const k = Math.min(1, 360 / img.width);
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const b of findPhotos(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, loose)) {
      out.push({ shot, x1: Math.round(b.x1 / k), y1: Math.round(b.y1 / k), x2: Math.round(b.x2 / k), y2: Math.round(b.y2 / k) });
    }
  }
  return out;
}

/** Vùng này có trên 80% là đúng một màu không. */
function mostlyPlain(img, { x1, y1, x2, y2 }) {
  const ctx = Object.assign(document.createElement('canvas'), { width: 80, height: 80 }).getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, x1, y1, x2 - x1, y2 - y1, 0, 0, 80, 80);
  const { data } = ctx.getImageData(0, 0, 80, 80);
  const seen = new Map();
  for (let i = 0; i < data.length; i += 4) { const key = (data[i] >> 3) * 1024 + (data[i + 1] >> 3) * 32 + (data[i + 2] >> 3); seen.set(key, (seen.get(key) ?? 0) + 1); }
  return Math.max(...seen.values()) / 6400 > 0.8;
}

/** Khung này phần lớn là nền trang (trắng, xám rất nhạt) hay một màu: chữ và khoảng trống chứ không phải ảnh chụp đồ. */
function mostlyPage(img, box) {
  if (mostlyPlain(img, box)) return true;
  const { x1, y1, x2, y2 } = box;
  const ctx = Object.assign(document.createElement('canvas'), { width: 80, height: 80 }).getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, x1, y1, x2 - x1, y2 - y1, 0, 0, 80, 80);
  const { data } = ctx.getImageData(0, 0, 80, 80);
  let pale = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] > 232 && data[i + 1] > 232 && data[i + 2] > 232) pale++;
  return pale / 6400 > 0.55;
}

/** Chỉnh khung AI chỉ về đúng mép ảnh thật trong ảnh màn hình. Dò không ra thì giữ khung của AI. */
export async function snapCrops(shots, crops, alone = false) {
  if (!crops?.length) return crops ?? [];
  const [found, flat] = await Promise.all([findCrops(shots), findCrops(shots, true)]);
  const out = crops.map((c) => [c]);
  for (const [shot, src] of shots.entries()) {
    const said = crops.filter((c) => c.shot === shot);
    if (!said.length) continue;
    const img = new Image();
    img.src = src;
    await img.decode();
    const match = (list) => matchCrops(said, list.filter((f) => f.shot === shot), img.width, img.height);
    let right = match(found);
    // Một khung cho cả hàng ảnh ghép thì trả về từng ảnh (grid): số ảnh của từng món khi đó không còn đúng.
    const rows = right === said && matchRows(said, found.filter((f) => f.shot === shot), img.width, img.height);
    if (rows) { said.forEach((c, n) => { out[crops.indexOf(c)] = n ? [] : rows.map((r) => ({ ...r, shot, grid: true })); }); continue; }
    if (right === said) right = match(flat);
    // Không khớp ảnh nào mà chỗ AI chỉ toàn nền với chữ thì AI chỉ nhầm chỗ: bỏ khung đó.
    const wrong = right === said ? said.filter((c) => mostlyPage(img, c)) : [];
    // Cả lần gửi chỉ có một bài: ảnh dò được trong ảnh màn hình này đáng tin hơn khung AI chỉ sai. Số ảnh của từng món khi đó không còn đúng.
    const here = found.filter((f) => f.shot === shot);
    if (wrong.length && alone && here.length) { said.forEach((c, n) => { out[crops.indexOf(c)] = n ? [] : here.map((f) => ({ ...f, grid: true })); }); continue; }
    said.forEach((c, n) => { out[crops.indexOf(c)] = wrong.includes(c) ? [] : [{ ...right[n], shot }]; });
  }
  const all = out.flat();
  // Cả lần gửi chỉ có một bài: ảnh dò được mà AI bỏ sót cũng là của bài này, xếp vào cuối để số ảnh của từng món không đổi.
  const same = (a, b) => a.shot === b.shot && Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 0.3 * (b.x2 - b.x1) && Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > 0.3 * (b.y2 - b.y1);
  return alone && all.length ? [...all, ...found.filter((f) => !all.some((c) => same(c, f)))] : all;
}

/** Ghi tên món và giá lên đúng ảnh mà bản viết chỉ (photo: số thứ tự ảnh, từ 1). Ảnh không rõ món nào thì để nguyên. */
export async function labelPhotos(photos, items, currency) {
  return Promise.all(photos.map(async (src, n) => {
    const lines = items.filter((i) => i.photo === n + 1 && i.price).slice(0, 3);
    if (!lines.length) return src;
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    // Trang tin cắt bớt trên dưới, che phần đáy bằng thẻ tên tin và bên phải bằng ảnh nhỏ: đặt nhãn gọn ngay dưới giữa ảnh.
    const room = img.width * 0.72;
    let size = Math.round(img.width / 20);
    const texts = lines.map((i) => `${i.name} · ${money(i, currency)}`);
    ctx.font = `bold ${size}px sans-serif`;
    const widest = Math.max(...texts.map((x) => ctx.measureText(x).width));
    if (widest > room) size = Math.floor(size * room / widest);
    ctx.font = `bold ${size}px sans-serif`;
    const width = Math.max(...texts.map((x) => ctx.measureText(x).width)) + size;
    const band = size * 1.4 * texts.length + size * 0.4;
    const center = img.width * 0.43;
    const bottom = Math.min(img.height, img.height / 2 + img.width * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,.68)';
    ctx.fillRect(center - width / 2, bottom - band, width, band);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    texts.forEach((x, k) => ctx.fillText(x, center, bottom - band + size * 1.4 * (k + 1) - size * 0.15));
    return canvas.toDataURL('image/jpeg', 0.85);
  }));
}

const plain = (v) => ` ${v.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;

/** Mốc đầu tiên được nhắc trong tin: tên, khu vực, tọa độ; không nhắc mốc nào thì null. */
export function findPlace(text) {
  const hay = plain(text);
  const found = PLACE_MARKS.find(([, names]) => names.some((n) => (/\p{Script=Han}/u.test(n) ? text.includes(n) : hay.includes(plain(n)))));
  return found ? { name: found[0], area: found[2], lat: found[3][0], lng: found[3][1] } : null;
}

/** Tin không có ảnh: vẽ một ảnh tượng trưng theo danh mục, ghi rõ là ảnh minh họa. Không lấy ảnh ngoài nên không vướng bản quyền, không lộ mặt ai. */
export function illustration({ symbol, heading, lines }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 960, height: 720 });
  const ctx = canvas.getContext('2d');
  const fill = ctx.createLinearGradient(0, 0, 960, 720);
  fill.addColorStop(0, '#fdf3e1');
  fill.addColorStop(1, '#dcefe4');
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 960, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const write = (value, y, size, color, weight = 700) => { ctx.font = `${weight} ${size}px system-ui, sans-serif`; ctx.fillStyle = color; ctx.fillText(value, 480, y, 860); };
  write(symbol, 270, 150, '#000');
  write(heading, 415, 66, '#0b6b45');
  lines.filter(Boolean).slice(0, 2).forEach((line, i) => write(line, 495 + i * 62, 44, '#20303f', 500));
  // Trang tin che phần đáy ảnh, nên ghi chú đặt ở trên.
  write('Ảnh minh họa', 145, 30, '#667085', 500);
  return canvas.toDataURL('image/jpeg', 0.85);
}

