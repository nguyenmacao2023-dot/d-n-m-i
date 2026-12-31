#!/usr/bin/env node
// Hỏi Sen hơn 10.000 câu tự sinh từ mọi dữ liệu trong ứng dụng (địa điểm, cơ quan, xe buýt, lễ tết, giấy tờ, luật, câu tiếng Quảng, cách dùng, tin rao) rồi chấm phần trả lời ngay trên máy và phần tài liệu đưa cho AI.
// Không gọi AI, không gọi mạng. Cùng dữ liệu thì luôn ra cùng bộ câu.
//   node tools/sen-10000.mjs                      chấm hết, in bảng theo loại câu (4 tiến trình, hơn một phút)
//   node tools/sen-10000.mjs --xem "nghề" sai 20  in 20 câu bị chấm "sai" của loại "nghề" (lần chấm trước)
// may: máy đáp đúng ngay · ai+tl: AI trả lời, có đúng tài liệu · ai-: AI trả lời, không có tài liệu · sai: đáp sai điều được hỏi.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(import.meta.url);
const KEEP = `${tmpdir()}/sen-10000.json`;
/** Đủ để mã trang web chạy trong Node, đọc dữ liệu từ thư mục assets. */
export function boot() {
  globalThis.window ??= globalThis;
  globalThis.addEventListener ??= () => {};
  globalThis.document ??= { addEventListener() {}, documentElement: {} };
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.location ??= { hostname: 'localhost', hash: '', search: '', pathname: '/' };
  globalThis.fetch = async (url) => { const file = String(url).match(/assets\/.*?\.json/)?.[0]; return file ? new Response(readFileSync(new URL(`../${file}`, import.meta.url))) : Response.json([]); };
}

/** Mọi câu hỏi: { q, loai, want }. `want` nói câu trả lời phải có gì. */
export async function make() {
  const { fold } = await import('../js/core/format.js');
  const { allPlaces } = await import('../js/services/vn-map.js'); const { loadDirectory } = await import('../js/services/noi.js');
  const { ZONES } = await import('../js/data/khu-vuc.js'); const { LANDMARKS } = await import('../js/data/moc-macao.js');
  const { PLACES } = await import('../js/data/places.js'); const { OFFICES } = await import('../js/data/gov-places.js'); const { TASKS } = await import('../js/data/gov-tasks.js');
  const { ALL } = await import('../js/data/law.js'); const { PHRASES } = await import('../js/data/phrases.js'); const { HOW_TO } = await import('../js/data/cach-dung.js');
  const { loadBus } = await import('../js/services/bus.js'); const { eventsFrom } = await import('../js/data/holidays.js'); const { todayInMacao } = await import('../js/core/lunar.js');
  await loadDirectory(); const bus = await loadBus();
  const out = []; let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const bare = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const HEAD = ['', '', '', 'sen ơi ', 'cho mình hỏi ', 'dạ cho em hỏi ', 'ê ', 'chị ơi cho hỏi '], TAIL = ['', '', '', ' vậy', ' vậy sen', ' nhỉ', ' ta', ' ạ'];
  const add = (loai, q, want) => { const all = `${HEAD[rnd(HEAD.length)]}${q}${/\?$/.test(q) ? '' : TAIL[rnd(TAIL.length)]}`; const n = out.length; out.push({ q: n % 3 === 1 ? bare(all) : n % 3 === 2 ? all.toLowerCase() : all, loai, want }); };
  const put = (f, n) => f.replace('X', () => n);
  const short = (s) => s.replace(/\s*\(.*?\)/g, '').trim();
  // Nơi trên bản đồ
  // Có nhánh chỉ cho hiện nơi đã có ảnh (isShown): nơi đang ẩn thì Sen không dẫn tới, nên cũng không hỏi.
  const { isShown = () => true } = await import('../js/services/noi.js');
  const places = allPlaces([], []).filter((p) => !['dong', 'demo'].includes(p.status) && isShown(p)); const same = new Map();
  for (const p of places) { const k = fold(short(p.name)); (same.get(k) ?? same.set(k, []).get(k)).push(p.id); }
  for (const p of places) {
    const n = short(p.name); const want = { t: 'cho', ids: same.get(fold(n)), name: p.name };
    for (const f of ['X ở đâu', 'đường tới X', 'X nằm ở khu nào', 'địa chỉ X']) add('chỗ: ở đâu', put(f, n), want);
    add('chỗ: là gì', put(['X là chỗ gì', 'X bán gì', 'X có gì', 'giới thiệu X đi'][rnd(4)], n), { t: 'gi', ids: want.ids, name: p.name, type: short(p.type ?? '') });
    add('chỗ: số điện thoại', put(['số điện thoại X', 'cho xin sđt X'][rnd(2)], n), { t: 'phone', ids: want.ids, name: p.name });
    if (p.lat) add('xe tới chỗ', ['đi X bằng xe gì', 'xe nào tới X', 'muốn ra X đi xe số mấy'][rnd(3)].replace('X', n), { t: 'xetoi', name: p.name, ids: want.ids });
    add('chỗ: giờ mở cửa', put(['X mở cửa mấy giờ', 'X mấy giờ đóng cửa', 'giờ này X còn mở không'][rnd(3)], n), { t: 'mo', ids: want.ids, name: p.name });
  }
  for (const p of PLACES) { const want = { t: 'tl', ids: [p.id] }; const n = short(p.names.vi); for (const f of ['X có gì hay', 'vé vào X bao nhiêu tiền', 'lịch sử X', 'đi X cần lưu ý gì', 'X có đáng đi không']) add('điểm tham quan', f.replace('X', n), want); }
  for (const o of OFFICES.filter((x) => x.names)) { const n = short(o.names[0]); for (const [f, t] of [['số điện thoại X', 'phone'], ['X làm việc mấy giờ', 'mo'], ['X làm gì', 'lam'], ['thứ bảy X có mở cửa không', 'mo'], ['X ở chỗ nào', 'cho']]) add('cơ quan', put(f, n), { t, ids: same.get(fold(n)) ?? [o.id], name: o.name, tel: o.tel?.[0]?.[0], does: o.does?.[0], hours: o.hours }); }
  // Khu và mốc quen
  const zones = ZONES.filter((z) => z.id !== 'khu-a');
  for (const z of zones) { const want = { t: 'cho', ids: [z.id], name: z.vi }; for (const f of ['X ở đâu', 'khu X là khu nào', 'X nằm chỗ nào', 'đường ra X']) add('khu', f.replace('X', z.vi), want);
    for (const [cat, fs] of [['tim-tro', ['phòng trọ ở X', 'thuê phòng khu X', 'có phòng nào ở X không', 'tìm phòng gần X']], ['viec-lam', ['việc làm ở X', 'có ai tuyển người ở X không', 'tìm việc gần X']]]) for (const f of fs) add('phòng, việc theo khu', f.replace('X', z.vi), { t: 'tin', cat });
    for (const f of ['quán ăn ở X', 'ăn gì gần X', 'đói bụng đang ở X']) add('ăn uống theo khu', f.replace('X', z.vi), { t: 'an' });
    for (const [kind, words] of KINDS) add('loại nơi theo khu', [`${words[rnd(words.length)]} gần ${z.vi}`, `ở ${z.vi} có ${words[rnd(words.length)]} nào không`, `tìm ${words[rnd(words.length)]} ở ${z.vi}`][rnd(3)], { t: 'loai', kind }); }
  for (const [name, ways] of LANDMARKS) for (const w of [short(name), ...ways]) for (const f of ['X ở đâu', 'đường tới X']) add('mốc quen', f.replace('X', w), { t: 'cho', ids: [ways[0].replace(/ /g, '-')], name });
  for (const [kind, words] of KINDS) for (const w of words) for (const f of ['tìm X gần đây', 'X ở đâu', 'ở macao có X không', 'chỉ mình X nào ngon ngon đi']) if (!/ngon/.test(f) || ['viet', 'cafe', 'bar'].includes(kind)) add('loại nơi', f.replace('X', w), { t: 'loai', kind });
  // Xe buýt
  for (const r of bus.routes) { for (const f of ['xe N đi đâu', 'xe buýt số N chạy tuyến nào', 'tuyến N']) add('tuyến xe', f.replace('N', r.id), { t: 'bus', id: r.id }); for (const f of ['xe N mấy giờ hết xe', 'chuyến cuối xe N mấy giờ', 'xe N chạy từ mấy giờ', 'giờ chạy xe N']) add('giờ xe', f.replace('N', r.id), { t: 'gio', id: r.id }); }
  const stops = [...new Set(bus.stops.map((s) => s.name.split(' · ')[0].replace(/ – .*$/, '').replace(/\s*\(.*?\)/g, '').trim()).filter(Boolean))];
  // Tên trạm cũng là tên một khu ("Cheoc Van") thì đáp theo khu cũng đúng.
  const sameZone = (s) => zones.filter((z) => fold([z.vi, z.find, z.khac, z.pt].flat().join(' ')).includes(fold(s))).map((z) => z.vi);
  for (const s of stops) { add('trạm xe', `xe nào tới ${s}`, { t: 'tram', name: s, same: sameZone(s) }); add('trạm xe', `trạm ${s} có xe gì`, { t: 'tram', name: s, same: sameZone(s) }); }
  const ends = [...zones.map((z) => [z.vi, z.id]), ...LANDMARKS.map(([n, w]) => [short(n), w[0]]), ...PLACES.filter((p) => p.lat).map((p) => [short(p.names.vi), p.id])];
  for (const [i, a] of ends.entries()) for (let k = 0; k < 9; k++) { const b = ends[(i + 1 + rnd(ends.length - 1)) % ends.length]; if (fold(a[0]) === fold(b[0])) continue; add('đường đi xe', ['từ A tới B đi xe gì', 'từ A qua B bằng xe nào', 'đi từ A tới B', 'xe nào từ A đi B', 'từ A ra B đi xe số mấy'][rnd(5)].replace(/\b[AB]\b/g, (x) => (x === 'A' ? a[0] : b[0])), { t: 'chuyen', from: a[0], to: b[0] }); }
  // Giấy tờ, luật
  const low = (s) => s[0].toLowerCase() + s.slice(1);
  for (const x of TASKS) { const n = low(short(x.title).split(':')[0]); for (const f of ['X cần giấy tờ gì', 'X làm ở đâu', 'X tốn bao nhiêu tiền', 'thủ tục X', 'cách X', 'X mất bao lâu', 'hướng dẫn X']) add('thủ tục', f.replace('X', n), { t: 'tl', ids: [`viec:${x.id}`, ...(x.law ?? [])] }); }
  const lawIds = (a) => [a.id, ...TASKS.filter((x) => x.law?.includes(a.id)).map((x) => `viec:${x.id}`)];
  for (const a of ALL) { const v = a.text.vi; const n = low(short(v.title).split(/:|\?/)[0]); for (const f of ['X', 'X là sao', 'quy định X', 'luật về X', 'X thì sao']) add('luật', f.replace('X', n), { t: 'tl', ids: lawIds(a) }); for (const s of [v.change, v.who, ...v.todo].filter(Boolean).map((x) => x.split(/[.;:]/)[0]).filter((x) => x.split(' ').length > 4)) add('luật (câu trong bài)', low(s), { t: 'tl', ids: lawIds(a) }); }
  // Câu tiếng Quảng
  const sameVi = new Map(); for (const [zh, , vi] of PHRASES.flatMap((g) => g.list)) (sameVi.get(fold(vi)) ?? sameVi.set(fold(vi), []).get(fold(vi))).push(zh);
  for (const [zh, , vi] of PHRASES.flatMap((g) => g.list)) { const n = low(short(vi).split(/, (?=\D)/)[0]); for (const f of ['X tiếng quảng nói sao', 'tiếng quảng "X" nói thế nào', 'X trong tiếng quảng đông là gì', 'dạy mình câu X bằng tiếng quảng', 'nói X với người bản xứ sao']) add('câu tiếng Quảng', f.replace('X', n), { t: 'cau', zh: sameVi.get(fold(vi)), vi }); }
  // Cách dùng ứng dụng
  for (const d of HOW_TO) { const parts = d.title.split(':')[0].split(/[,;]/).map((x) => low(x.trim())).filter((x, i) => !i || x.split(' ').length > 2); for (const p of parts) for (const f of ['X', 'làm sao để X', 'cách X', 'X ở chỗ nào trong app', 'mình muốn X']) add('cách dùng app', f.replace('X', p), { t: 'how', id: d.id, title: d.title }); }
  // Lịch
  const today = todayInMacao(); const names = [...new Set(eventsFrom(today).map((e) => e.name))].filter((n) => !/Nghỉ bu|nghỉ bù/i.test(n));
  for (const n0 of names) { const n = short(n0).replace(/ \d+\/\d+$/, ''); for (const f of ['X là ngày mấy', 'còn bao nhiêu ngày nữa tới X', 'X rơi vào thứ mấy', 'bao giờ tới X', 'X có được nghỉ không']) add('ngày lễ', f.replace('X', n), { t: 'le', name: n0 }); }
  for (let m = 1; m <= 12; m++) for (const [d, w] of [[15, 'rằm'], [1, 'mùng 1']]) for (const f of ['D tháng M là ngày mấy dương', 'D tháng M âm lịch là hôm nào']) add('âm lịch', f.replace('D', w).replace('M', m), { t: 'am', d, m });
  // Tiền
  for (const [c, w] of [['MOP', ['mop', 'pataca', 'đồng macao']], ['HKD', ['hkd', 'đô hồng kông']], ['CNY', ['tệ', 'cny']], ['USD', ['usd', 'đô la mỹ']]]) for (const n of ['100', '500', '1000', '2.500', '7280', '15000', '3 ngàn', '5k']) for (const x of w) add('đổi tiền', [`${n} ${x} bằng bao nhiêu tiền việt`, `đổi ${n} ${x} ra tiền việt`][rnd(2)], { t: 'tien', c });
  for (const n of ['1 triệu', '5 triệu', '500 ngàn', '20 triệu', '100 triệu']) for (const x of ['mop', 'tiền macao']) add('đổi tiền', `${n} tiền việt bằng bao nhiêu ${x}`, { t: 'tien', c: 'VND' });
  // Mua bán
  for (const w of GOODS) for (const f of ['ai bán X không', 'mình muốn mua X', 'có X cũ không', 'tìm mua X']) add('mua đồ', f.replace('X', w), { t: 'mua', w });
  for (const w of JOBS) for (const f of ['tìm việc X', 'có ai tuyển X không', 'mình muốn xin làm X']) add('nghề', f.replace('X', w), { t: 'tin', cat: 'viec-lam' });
  const seen = new Set(); return out.filter((x) => !seen.has(x.q.toLowerCase()) && seen.add(x.q.toLowerCase()));
}
const KINDS = [['viet', ['quán phở', 'quán việt', 'quán bún bò', 'quán ăn việt nam']], ['cafe', ['quán cà phê', 'quán trà sữa']], ['temple', ['chùa', 'miếu']], ['church', ['nhà thờ']], ['museum', ['bảo tàng']], ['library', ['thư viện']], ['market', ['chợ', 'trung tâm thương mại']], ['hospital', ['bệnh viện', 'trạm y tế', 'phòng khám']], ['park', ['công viên']], ['cinema', ['rạp chiếu phim']], ['view', ['chỗ ngắm cảnh', 'chỗ chụp hình đẹp']], ['family', ['chỗ chơi cho con nít', 'khu vui chơi trẻ em']], ['hotel', ['khách sạn']], ['casino', ['casino', 'sòng bài']], ['bar', ['quán bar', 'quán nhậu']], ['lrt', ['ga lrt', 'ga tàu điện']], ['beauty', ['tiệm làm móng', 'tiệm hớt tóc']], ['sewing', ['tiệm sửa đồ']], ['ship', ['chỗ gửi hàng về việt nam']], ['sim', ['chỗ bán sim']], ['remit', ['chỗ gửi tiền về việt nam']]];
const GOODS = 'nồi cơm điện,xe đạp,điện thoại iphone,tủ lạnh,máy giặt,quạt,giường,nệm,bàn ghế,laptop,xe máy điện,áo khoác,nồi chiên không dầu,máy sấy tóc,lò vi sóng,tivi,vali,nước mắm,mắm tôm,rau muống,gạo việt nam,cà phê việt,bánh tráng,hột vịt lộn,xoài,sầu riêng,xe đẩy em bé,tã em bé,đồ chơi,sách tiếng việt'.split(',');
const JOBS = 'phụ bếp,rửa chén,bồi bàn,phục vụ,bảo vệ,dọn phòng khách sạn,giúp việc nhà,chăm người già,giữ trẻ,xây dựng,thợ điện,thợ hàn,lái xe,giao hàng,bán hàng,làm móng,spa,lễ tân,tạp vụ,đầu bếp,công nhân,phiên dịch,kế toán,làm bánh,pha chế'.split(',');

/** Chấm các câu thứ k ≡ i (mod n), hoặc đúng những câu `pick(k)` chọn. */
export async function grade(all, pick) {
  const { fold } = await import('../js/core/format.js');
  const { dataAnswer, todayFacts, forgetPlace } = await import('../js/services/sen-du-lieu.js');
  const { aboutApp } = await import('../js/core/sen-app.js');
  const { isSmallTalk } = await import('../js/core/sen-nhanh.js');
  const { searchDocs, DOCS } = await import('../js/services/sen-tra.js');
  await (await import('../js/services/sen-cho-nao.js')).loadSpots();
  const hrefOf = new Map(DOCS.map((d) => [d.id, d.href]));
  const has = (a, s) => fold(a.content).includes(fold(s));
  const links = (a) => (a.cards ?? []).map((c) => c.href).join(' ');
  const byDoc = (a, ids) => ids.some((id) => links(a).includes(hrefOf.get(id) ?? `/${id}`) || links(a).includes(id));
  const here = (a, w) => byDoc(a, w.ids) || has(a, w.name) || has(a, w.name.replace(/\s*\(.*/, ''));
  const good = { // câu trả lời ngay trên máy có đúng điều được hỏi không
    cho: here, xetoi: here, nhac: here, tl: (a, w) => byDoc(a, w.ids) || (w.ids.includes('viec:cap-cuu') && has(a, 'Đi cấp cứu nè')),
    gi: (a, w) => here(a, w) && (!w.type || has(a, w.type.split(' · ')[0]) || a.content.length > w.name.length + 90 || /lo mấy việc/.test(a.content)),
    phone: (a, w) => here(a, w) && (w.tel ? a.content.includes(w.tel) : /\d{4} ?\d{4}|chưa có số/.test(a.content)),
    mo: (a, w) => here(a, w) && /\d:\d\d|24 giờ|24h|\d ?(am|pm)|chưa có giờ|hôm nay .* nghỉ|giờ mở cửa của/i.test(a.content),
    lam: (a, w) => here(a, w) && (!w.does || has(a, w.does)),
    tin: (a, w) => links(a).includes(`danh-muc/${w.cat}`), an: (a) => /ve-dem|dia-diem|am-thuc|tin\//.test(links(a)), loai: (a, w) => (w.kind === 'lrt' && /^Dạ (?:ga tàu điện gần .* nhất nè|Sen chưa lấy được vị trí)/.test(a.content)) || (w.kind === 'remit' ? /so-gui-tien/ : /ban-do|dia-diem|ve-dem|tin\/|am-thuc|co-quan/).test(links(a)),
    bus: (a, w) => links(a).includes(`tuyen/${w.id}`), gio: (a, w) => links(a).includes(`tuyen/${w.id}`) && /\d:\d\d/.test(a.content), tram: (a, w) => /xe-buyt/.test(links(a)) && (has(a, w.name.split(/\s*[/(]/)[0]) || w.same.some((name) => has(a, name)) || (/sân bay/i.test(w.name) && has(a, 'Sân bay'))),
    chuyen: (a, w) => (/xe-buyt/.test(links(a)) || /đi bộ từ/.test(a.content)) && (/không có trạm/.test(a.content) ? [w.to] : [w.from, w.to]).every((x) => has(a, x.split(/\s*\/\s*/)[0]) || (/sân bay/i.test(x) && has(a, 'Sân bay'))), cau: (a, w) => w.zh.some((zh) => a.content.includes(zh)), le: (a, w) => has(a, w.name),
    am: (a) => /\d/.test(a.content) && /lich/.test(links(a)), tien: (a) => /ty-gia/.test(links(a)), mua: (a) => /kham-pha\?q=|danh-muc/.test(links(a)),
  };
  const res = [];
  for (const [k, { q, loai, want: w }] of all.entries()) {
    if (!pick(k)) continue;
    forgetPlace(); // mỗi câu là một người khác hỏi
    const a = isSmallTalk(q) ? { content: 'tán gẫu', cards: [] } : await dataAnswer(q).catch((e) => ({ content: `LỖI ${e.message}` }));
    const how = aboutApp(q)?.id ?? null;
    const docs = searchDocs(q).map((d) => d.id);
    const near = docs.slice(0, 3);
    let kq = 'ai-';
    if (w.t === 'how') {
      const ids = [w.id, w.id.replace(/^chua-/, '')];
      const right = ids.includes(how ?? docs.find((d) => d.startsWith('dung:'))?.slice(5)) || near.some((d) => ids.includes(d.slice(5)));
      kq = right ? (a ? 'may' : 'ai+tl') : a || how ? 'sai' : 'ai-';
    } else if (a) kq = good[w.t](a, w) ? 'may' : 'sai';
    else if (near.some((d) => w.ids?.includes(d)) || (w.name && fold(todayFacts(q)).includes(fold(w.name)))) kq = 'ai+tl';
    res.push({ k, q, loai, kq, a: a ? `${a.content.replace(/\n/g, ' / ').slice(0, 170)} | ${links(a).slice(0, 80)}` : '', how, docs: near.join(), w: String(w.name ?? w.id ?? w.ids?.join() ?? w.kind ?? w.zh ?? w.cat ?? '') });
  }
  return res;
}

if (process.argv[1] === FILE) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === '--phan') {
    boot();
    console.warn = () => {}; // không có mạng nên tỷ giá báo lỗi mỗi câu đổi tiền
    const [i, n] = rest[0].split('/').map(Number);
    writeFileSync(`${KEEP}.${i}`, JSON.stringify(await grade(await make(), (k) => k % n === i)));
    process.exit(0);
  } else if (mode === '--xem') {
    const [loai, kq = 'sai', n = 12] = rest;
    const rows = JSON.parse(readFileSync(KEEP)).filter((r) => (loai === '*' || r.loai === loai) && (kq === '*' || r.kq === kq));
    console.log(`${loai} · ${kq}: ${rows.length} câu`);
    const step = Math.max(1, Math.floor(rows.length / n));
    for (let i = 0; i < rows.length && i < n * step; i += step) { const r = rows[i]; console.log(`${r.q} ¦ ${r.w.slice(0, 50)} ¦ ${r.a || 'AI'} ¦ ${r.how ?? ''} ${r.docs}`); }
  } else {
    const n = Math.min(4, availableParallelism());
    await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => spawn(process.execPath, [FILE, '--phan', `${i}/${n}`], { stdio: 'inherit' }).on('exit', (code) => (code ? fail(new Error(`phần ${i} hỏng`)) : done())))));
    const all = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(`${KEEP}.${i}`))).flat().sort((a, b) => a.k - b.k);
    writeFileSync(KEEP, JSON.stringify(all));
    const KQ = ['may', 'ai+tl', 'ai-', 'sai'];
    const line = (name, rows) => console.log(name.padEnd(22), ...KQ.map((kq) => `${kq} ${rows.filter((r) => r.kq === kq).length}`.padEnd(12)));
    for (const loai of new Set(all.map((r) => r.loai))) line(loai, all.filter((r) => r.loai === loai));
    line(`TỔNG ${all.length}`, all);
  }
}
