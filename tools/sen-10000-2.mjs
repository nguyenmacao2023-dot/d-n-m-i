#!/usr/bin/env node
// Lượt 2: hỏi Sen thêm hơn 10.000 câu theo kiểu người ta gõ và nói thật. Lấy câu Sen đã đáp đúng ở lượt 1 (tools/sen-10000.mjs) rồi viết lại: viết tắt, sai chính tả, giọng miền Nam,
// chào hỏi dài dòng, dính chữ; hỏi nối tiếp ("chỗ đó mấy giờ mở cửa"); và chuyện thường ngày có nhắc tên nơi, tên việc mà không hỏi gì.
//   node tools/sen-10000-2.mjs                          chấm hết, in bảng
//   node tools/sen-10000-2.mjs --xem "viết tắt" khác 20 in 20 câu của loại "viết tắt" bị đáp khác câu gốc
// giống: đáp như câu gốc · AI: để AI trả lời · khác: máy đáp sang chuyện khác (sai).
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { boot, make } from './sen-10000.mjs';

const FILE = fileURLToPath(import.meta.url);
const KEEP = `${tmpdir()}/sen-10000-2.json`;
const W = (list) => list.map(([a, ...b]) => [new RegExp(`(?<![\\p{L}\\p{N}])${a}(?![\\p{L}\\p{N}])`, 'giu'), b]);
const SHORT = W([['không', 'ko', 'k', 'hông', 'hok', 'hk', 'khum'], ['được', 'dc', 'đc', 'đượt'], ['bao nhiêu', 'bn', 'bao nhiu', 'bnhiu', 'nhiêu'], ['gì', 'j', 'gì z', 'zì'], ['vậy', 'z', 'zậy', 'dzậy', 'dậy'], ['số điện thoại', 'sđt', 'sdt', 'số đt', 'số phone'],
  ['mấy giờ', 'mấy h', 'mấy giờ'], ['chủ nhật', 'cn', 'chủ nhựt'], ['thứ bảy', 't7', 'thứ 7'], ['xe buýt', 'xe bus', 'bus', 'xe buyt', 'xe bít'], ['muốn', 'mún', 'mún'], ['biết', 'bít', 'bik'], ['việt nam', 'vn', 'viet nam'], ['tiếng quảng đông', 'tiếng quảng', 'tiếng qđ'],
  ['nói', 'nói', 'nóa'], ['thế nào', 'ntn', 'sao', 'thế lào'], ['làm sao', 'lm sao', 'làm seo'], ['mình', 'mk', 'mik', 'mìn'], ['ở đâu', 'ở đâu z', 'chỗ nào', 'đâu', 'ở đau'], ['người', 'ng', 'ngừi'], ['với', 'vs', 'zới'], ['rồi', 'r', 'rùi'], ['tiền', 'tiền', 'xiền'], ['đi', 'đi', 'đy'], ['cần', 'cần', 'cầng'],
  ['tháng', 'thág', 'th'], ['ngày', 'ngày', 'ngàyy'], ['bằng', 'bằng', 'bằg'], ['tìm', 'tìm', 'kiếm', 'tìmm']]);
const HI = ['mọi người ơi cho em hỏi xíu ', 'ad ơi ', 'sen ơi giúp chị với, ', 'dạ em chào sen, cho em hỏi ', 'trời ơi ', 'cho anh hỏi cái này chút nha, ', 'nè sen ', 'bé sen ơi cho cô hỏi ', 'em muốn biết ', 'làm ơn chỉ giùm ', 'alo alo ', 'hello sen, ', 'này, ', 'có ai biết ', 'xin hỏi ', 'sen cho mình hỏi chút '];
const BYE = [' với ạ', ' á sen', ' hông biết nữa', ' vậy ta', ' giúp em với', ' nhaaa', ' dị', ' hén', ' đó sen', ' cảm ơn sen nha', ' chỉ mình với', ' z sen', ' đi sen', ' 🙏', ' ???', ' ạ em cảm ơn', ' gấp gấp', ' nè', ' hả bé', ' vậy cà'];
const TELEX = { ở: 'owr', đâu: 'ddaau', mấy: 'maays', giờ: 'giowf', nào: 'naof', đi: 'ddi', được: 'dduwowcj', không: 'khoong', tiếng: 'tieengs', số: 'soos', thẻ: 'ther', việc: 'vieecj' };

/** Câu kể có nhắc tên nơi, tên việc, tiền, xe… mà không hỏi gì: máy không được đáp như đang hỏi. */
const TALK = ['hôm qua em đi X về mệt quá', 'bạn em làm ở X nói chủ khó lắm', 'nãy đi ngang X thấy đông ghê', 'em mới chia tay người yêu ở X', 'hồi xưa em ở gần X vui lắm', 'em bị lạc ở X hết nửa tiếng', 'tối qua X đông nghẹt người', 'chồng em không thích X', 'em với bạn cãi nhau ở X', 'X chán òm', 'em nhớ X quá', 'mai em hẹn bạn ở X rồi'];
const LIFE = `hôm nay em được nghỉ nên ngủ tới trưa
em vừa nấu nồi phở to đùng
chủ em hôm nay vui tính ghê
em mới mua đôi giày mới mà đi đau chân
mưa hoài phơi đồ không khô
em làm mất chìa khóa phòng rồi
bạn cùng phòng ngáy to quá em không ngủ được
em lỡ tay làm bể tô của chủ
hôm nay đứng cả ngày mỏi chân muốn xỉu
con em ở quê mới biết đi
mẹ em gọi điện khóc hoài
em ăn cay quá đau bụng
chồng em nhậu suốt
em thích con mèo nhà hàng xóm
em đang giảm cân mà thèm ăn
hôm qua xem phim khóc sưng mắt
em mới học được mấy câu chào
xe đông quá em phải đứng suốt đường
em sợ nói chuyện với người lạ
em ngại hỏi lương người ta
tháng này xài hết tiền rồi
em cho bạn mượn tiền mà nó không trả
em gửi tiền về cho mẹ rồi
em tính tết về quê mà vé mắc quá
em nghỉ việc rồi buồn quá
em mới đổi việc nên còn lạ
bà chủ mới dễ thương lắm
em bị cảm mấy hôm nay
trời lạnh không muốn ra khỏi giường
em mới cắt tóc ngắn
em mơ thấy bà ngoại
nhà bên cạnh sửa nhà ồn quá
em không biết nấu ăn
em nói tiếng quảng dở lắm
ông chủ nói gì em không hiểu nên cười trừ
em quên mang thẻ nên bị la
em đăng bài rồi mà ngại quá
em lướt app cả buổi tối
phòng em nhỏ xíu mà mắc
em ở chung với năm người
em đi làm về là ngủ luôn
hôm nay được bo hai trăm vui quá
em làm hai công việc một lúc
em thấy người ta cãi nhau ngoài chợ
em bị muỗi cắn đầy chân
em nhớ mùi phở của mẹ
em mới biết đi xe buýt
em lỡ chuyến xe cuối phải đi bộ về
thôi em đi ngủ đây
em mới xin được việc rồi
em không thích ăn dim sum
con gái em học lớp ba rồi
em trúng số hai chục đô
em bị lừa một lần rồi nên sợ
em giận bạn em mà không biết nói sao
tối nay em nấu canh chua
em nghe nói năm sau tăng lương
em mới gội đầu xong
em đang ngồi ngoài công viên
em đứng chờ xe lâu quá trời
sếp bắt làm thêm hoài
em làm ca đêm nên ngủ ngày
em với chồng mới cưới
em sắp có em bé
người ta nói em giống người thái
em hết sữa cho con rồi
em đi khám bác sĩ nói không sao
em gói bánh tét mà bị bung
em thèm trà sữa mà sợ mập
em mới đọc tin tức buồn quá`.split('\n');

export async function make2() {
  const all = await make(); const { fold } = await import('../js/core/format.js');
  const { knownPlaces, loadSpots } = await import('../js/services/sen-cho-nao.js'); await loadSpots();
  let seed = 41; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  const out = []; const add = (loai, q, goc, truoc) => out.push({ loai, q, goc, ...(truoc && { truoc }) });
  // Câu gốc: bỏ chào hỏi lượt 1 thêm vào; mỗi loại lấy rải đều.
  const kinds = Map.groupBy(all.filter((x) => !/luật|điểm tham quan|thủ tục/.test(x.loai) && x.q !== x.q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')), (x) => x.loai);
  const base = []; for (const list of kinds.values()) { const want = Math.min(list.length, 130); for (let i = 0; i < want; i++) base.push(list[Math.floor(i * list.length / want)].q); }
  for (const x of all.filter((y) => /luật$|điểm tham quan|thủ tục/.test(y.loai)).filter((_, i) => i % 7 === 0)) base.push(x.q);
  const some = (list) => list[rnd(list.length)];
  for (const q of base) {
    let s = q; let hit = 0; for (const [re, to] of SHORT) s = s.replace(re, () => { hit++; return some(to); }); if (hit) add('viết tắt', s, q);
    add('chào hỏi dài', `${some(HI)}${q.replace(/^(sen ơi|cho mình hỏi|dạ cho em hỏi|ê|chị ơi cho hỏi) /i, '')}${some(BYE)}`, q);
    const words = q.split(' '); const long = words.map((w, i) => [w, i]).filter(([w]) => w.length > 3 && !/\d/.test(w)); // một chữ gõ sai
    if (long.length) { const [w, i] = some(long); const at = 1 + rnd(w.length - 1); const bad = [w.slice(0, at) + w.slice(at + 1), w.slice(0, at) + w[at] + w.slice(at), at < w.length - 1 ? w.slice(0, at) + w[at + 1] + w[at] + w.slice(at + 2) : w + w.at(-1)][rnd(3)]; add('gõ sai một chữ', words.with(i, bad).join(' '), q); }
    const tl = q.split(' ').map((w) => TELEX[w.toLowerCase()] ?? w).join(' '); if (tl !== q) add('quên bật bộ gõ', tl, q);
    add('viết hoa, dính dấu', some([`${q.toUpperCase()}???`, `${q} !!!`, `...${q}...`, q.replace(/ (ở|đâu|không|gì|nào)$/i, '$1'), `"${q}"`, q.replace(/ /g, '  ')]), q);
    const p = q.split(' '); if (p.length > 4) add('nói vấp', [...p.slice(0, 2), some(['ờ', 'à', 'ừm', p[1], 'cái', 'là']), ...p.slice(2)].join(' '), q);
  }
  // Hỏi nối tiếp: đáp như khi hỏi thẳng tên.
  const spots = knownPlaces().filter((p) => p.lat && !['dong', 'demo'].includes(p.status)).map((p) => p.name.replace(/\s*\(.*?\)/g, '').trim());
  const NEXT = [['số điện thoại X', ['số điện thoại chỗ đó', 'cho xin số', 'sđt là gì', 'có số điện thoại không']], ['X mở cửa mấy giờ', ['chỗ đó mở cửa mấy giờ', 'mấy giờ mở cửa', 'mấy giờ đóng cửa vậy', 'còn giờ mở cửa thì sao']], ['đi X bằng xe gì', ['đi xe gì tới đó', 'tới đó bằng xe gì', 'xe nào ra đó', 'đi bằng xe buýt số mấy']], ['X ở đâu', ['nó nằm ở đâu', 'chỗ đó ở đâu', 'địa chỉ chỗ đó']]];
  for (const n of spots.filter((_, i) => i % 2 === 0)) { const first = some(['X ở đâu', 'X là chỗ gì', 'X có gì']).replace('X', n); for (const [full, ways] of NEXT) add('hỏi nối tiếp', some(ways), full.replace('X', n), first); }
  for (const n of spots.filter((_, i) => i % 3 === 0)) for (let k = 0; k < 3; k++) add('kể chuyện có tên nơi', some(TALK).replace('X', n), null);
  for (const s of LIFE) for (const f of ['X', 'sen ơi X', 'X á', 'nay X', 'X hic', 'X luôn']) add('chuyện đời thường', f.replace('X', s), null);
  const seen = new Set(); return out.filter((x) => { const key = fold(`${x.truoc ?? ''}|${x.q}`) + x.q; return !seen.has(key) && seen.add(key); });
}

export async function grade2(all, pick) {
  const { dataAnswer } = await import('../js/services/sen-du-lieu.js'); const { isSmallTalk } = await import('../js/core/sen-nhanh.js'); const { aboutApp } = await import('../js/core/sen-app.js');
  const { hear, forgetPlace } = await import('../js/services/sen-du-lieu.js');
  // Đi đúng đường của khung trò chuyện (js/ui/sen-chat.js): gọn câu, tán gẫu, rồi tra trên máy.
  const ask = async (q) => { const heard = await hear(q); return isSmallTalk(q) || isSmallTalk(heard) ? { content: 'TÁN GẪU', cards: [] } : dataAnswer(heard).catch((e) => ({ content: `LỖI ${e.message}` })); };
  const key = (a) => (a ? `${(a.cards ?? []).map((c) => c.href).join(' ')}|${(a.content ?? a.topic ?? '').slice(0, 60)}` : 'AI');
  const show = (a) => (a ? `${(a.content ?? a.topic ?? '').replace(/\n/g, ' / ').slice(0, 130)} | ${(a.cards ?? []).map((c) => c.href).join(' ').slice(0, 60)}` : 'AI');
  const memo = new Map(); const res = [];
  for (const [k, x] of all.entries()) {
    if (!pick(k)) continue;
    let want = null; forgetPlace();
    if (x.goc) { if (!memo.has(x.goc)) { const a = await ask(x.goc); memo.set(x.goc, [key(a), show(a), aboutApp(await hear(x.goc))?.id ?? '']); } want = memo.get(x.goc); }
    forgetPlace(); if (x.truoc) await ask(x.truoc);
    const a = await ask(x.q); const how = aboutApp(await hear(x.q))?.id ?? '';
    const kq = !x.goc ? (a && a.content !== 'TÁN GẪU' ? 'khác' : 'giống') : key(a) === want[0] && (a || how === want[2]) ? 'giống' : a ? 'khác' : 'AI';
    res.push({ k, ...x, kq, a: show(a), how, want: want?.[1] ?? '', whow: want?.[2] ?? '' });
  }
  return res;
}

if (process.argv[1] === FILE) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === '--phan') {
    boot(); console.warn = () => {};
    const [i, n] = rest[0].split('/').map(Number);
    writeFileSync(`${KEEP}.${i}`, JSON.stringify(await grade2(await make2(), (k) => k % n === i)));
    process.exit(0);
  } else if (mode === '--xem') {
    const [loai, kq = 'khác', n = 12] = rest;
    const rows = JSON.parse(readFileSync(KEEP)).filter((r) => (loai === '*' || r.loai === loai) && (kq === '*' || r.kq === kq));
    console.log(`${loai} · ${kq}: ${rows.length} câu`);
    const step = Math.max(1, Math.floor(rows.length / n));
    for (let i = 0; i < rows.length && i < n * step; i += step) { const r = rows[i]; console.log(`${r.truoc ? `[${r.truoc}] ` : ''}${r.q} ¦ gốc: ${r.goc ?? '-'} ¦ RA ${r.a} ${r.how} ¦ ĐÚNG ${r.want.slice(0, 90)} ${r.whow}`); }
  } else {
    const n = Math.min(4, availableParallelism());
    await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => spawn(process.execPath, [FILE, '--phan', `${i}/${n}`], { stdio: 'inherit' }).on('exit', (code) => (code ? fail(new Error(`phần ${i} hỏng`)) : done())))));
    const all = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(`${KEEP}.${i}`))).flat().sort((a, b) => a.k - b.k);
    writeFileSync(KEEP, JSON.stringify(all));
    const line = (name, rows) => console.log(name.padEnd(24), ...['giống', 'AI', 'khác'].map((kq) => `${kq} ${rows.filter((r) => r.kq === kq).length}`.padEnd(12)));
    for (const loai of new Set(all.map((r) => r.loai))) line(loai, all.filter((r) => r.loai === loai));
    line(`TỔNG ${all.length}`, all);
  }
}
