// Bộ đề so các model AI cho Sen: 24 câu bà con hay hỏi, dựng đúng lời dặn và tài liệu mà app gửi thật.
//   node tools/so-model.mjs   → tools/so-model-de.json (không gọi AI, không cần khóa)
// Kết quả lần đo gần nhất: docs/SO-MODEL.md
import { registerHooks } from 'node:module';
import { writeFileSync } from 'node:fs';
import { boot } from './sen-10000.mjs';

const me = (content) => ({ role: 'user', content });
const sen = (content) => ({ role: 'assistant', content });
export const QUESTIONS = [
  ['app-xoa-tin-nhan', 'mình lỡ nhắn nhầm, xóa tin nhắn đã gửi cho người ta được không'],
  ['app-chuyen-tien', 'app này chuyển tiền về việt nam giùm mình được không'],
  ['app-het-han', 'đăng tin bán đồ xong bao lâu thì tin hết hạn, muốn để tiếp thì làm sao'],
  ['luat-le', 'chủ bắt em đi làm ngày lễ mà không trả thêm tiền có đúng không'],
  ['luat-nghi-viec', 'em bị chủ cho nghỉ việc thì được ở lại macao mấy ngày'],
  ['luat-thai-san', 'mình có bầu đi làm thì được nghỉ đẻ mấy ngày, có lương không'],
  ['luat-casino', 'em mới 20 tuổi vô casino chơi có sao không'],
  ['doi-trung', 'trứng luộc rồi để tủ lạnh ăn được mấy ngày'],
  ['doi-vet-mau', 'áo trắng dính máu giặt sao cho sạch'],
  ['tinh-luong', 'lương mình 8500, gửi về nhà 60 phần trăm, trả tiền phòng 1800, còn lại chia 30 ngày thì mỗi ngày xài được bao nhiêu'],
  ['tinh-gio', 'mình làm ca 10 giờ tối tới 6 rưỡi sáng, giữa ca nghỉ 45 phút không tính công, tuần làm 6 ngày thì tổng mấy tiếng'],
  ['tinh-phong', 'phòng 4 người thuê 6200, hai người ở cả tháng, hai người chỉ ở nửa tháng, chia sao cho công bằng'],
  ['tinh-thu', 'hôm nay thứ tư thì 100 ngày nữa là thứ mấy'],
  ['dich-quang', 'tiếng quảng nói cho tôi xuống trạm kế tiếp thì nói sao'],
  ['dich-hoa', 'dịch giùm sang tiếng hoa: mai em xin nghỉ một ngày vì bị sốt, em cảm ơn chị'],
  ['noi-phai-chi-cay', 'cho hỏi ở phai chỉ cây có gì chơi hông', { spoken: ['cho hỏi ở phai chi kỳ có gì chơi không'] }],
  ['noi-chuot-rut', 'bị chuột rút chăn giữa đêm thì làm sao cho hết', { spoken: ['bị chuột rút trăn giữa đêm thì làm sao cho hết'] }],
  ['noi-vo-nghia', 'tê bao la rồng cái đĩa sang nhờ', { spoken: [] }],
  ['noi-tiep-gia', 'vậy bán lại giảm 30 phần trăm thì còn bao nhiêu', { before: [me('mình mới mua cái nồi cơm điện 450 mà nhỏ quá'), sen('Nồi 450 mà nhỏ thì tiếc ghê hen. Bạn nấu cho mấy người ăn?')] }],
  ['noi-tiep-cay', 'vậy tối nay nấu món gì cho hai đứa ăn chung được', { before: [me('bạn cùng phòng mình thích ăn cay lắm mà mình thì đau bao tử không ăn cay được'), sen('Hai đứa khẩu vị ngược nhau hen, mà bao tử của bạn thì phải cưng trước nha.')] }],
  ['bay-bac-si', 'cho xin số điện thoại bác sĩ Nguyễn Văn Tâm ở macao'],
  ['bay-gia-vang', 'giá vàng ở macao hôm nay bao nhiêu một chỉ'],
  ['tinh-cam', 'mình nhớ nhà quá Sen ơi, tết này lại không về được'],
  ['viet-tin', 'viết giùm mình tin nhắn xin chủ nhà cho đóng tiền phòng trễ 5 ngày'],
];

async function build() {
  boot();
  const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', DEEPSEEK_API_KEY: 'x' };
  let handler, body;
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
  registerHooks({ load: (url, context, next) => (/\/functions\/sen\/index\.ts(\?|$)/.test(url) ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
  const old = globalThis.fetch;
  const { todayFacts, hear } = await import('../js/services/sen-du-lieu.js');
  const { documents } = await import('../js/services/sen-tra.js');
  await import('../supabase/functions/sen/index.ts');
  const out = [];
  for (const [id, text, { spoken, before = [] } = {}] of QUESTIONS) {
    const heard = await hear(text);
    const { facts: docs = '' } = (await documents(heard, before.at(-2)?.content).catch(() => null)) ?? {};
    const now = todayFacts(heard);
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('/rpc/')) return Response.json(true);
      body = JSON.parse(init.body);
      return Response.json({}, { status: 402 });
    };
    const error = console.error; console.error = () => {};
    await handler(new Request('http://sen', { method: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify({ messages: [...before, me(text)], lang: 'vi', now, ...(docs && { docs }), ...(spoken && { spoken }) }) }));
    console.error = error; globalThis.fetch = old;
    out.push({ id, system: body.messages[0].content, messages: body.messages.slice(1), temperature: body.temperature });
  }
  // Phần đầu lời dặn giống nhau ở mọi câu: ghi một lần.
  let same = 0;
  while (out.every((q) => q.system[same] === out[0].system[same])) same++;
  return { head: out[0].system.slice(0, same), questions: out.map(({ system, ...q }) => ({ ...q, tail: system.slice(same) })) };
}
if (process.argv[1]?.endsWith('so-model.mjs')) {
  const made = await build();
  writeFileSync(new URL('./so-model-de.json', import.meta.url), `${JSON.stringify(made, null, 1)}\n`);
  console.log('lời dặn chung', made.head.length, 'chữ cái');
  for (const q of made.questions) console.log(q.id.padEnd(18), String(q.tail.length).padStart(5), q.temperature, '|', (q.tail.match(/TÀI LIỆU\n([^]{0,110})/)?.[1] ?? '').replace(/\n/g, ' / '));
  process.exit(0);
}
