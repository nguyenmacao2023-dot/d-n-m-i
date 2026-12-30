// Sen đọc tin thật trong ứng dụng rồi mới trả lời: gửi đúng dữ liệu cho AI, nút mở đúng tin, hỏng thì vẫn có danh sách.
import { WHO, TIN, id } from '../may-chu-gia.mjs';

const talk = async (x) => {
  const page = await x.open('#/', { user: WHO.minh });
  await page.click('.sen-pet');
  await page.click('.sen-menu [data-sen=talk]');
  await page.locator('.sen-form').waitFor();
  return page;
};
const ask = async (page, q) => {
  const n = await page.locator('.sen-bot [data-said]').count();
  await page.fill('.sen-form [name=q]', q);
  await page.click('.sen-form button');
  await page.waitForFunction((k) => document.querySelectorAll('.sen-bot [data-said]').length > k, n);
  const bot = page.locator('.sen-bot').last();
  return { text: await bot.locator('[data-said]').innerText(), links: await bot.locator('a.sen-go').evaluateAll((a) => a.map((e) => e.getAttribute('href'))) };
};
const addRooms = (x) => {
  const room = (n, title, price, data, more = {}) => x.s.addListing({ id: id(n), owner_id: WHO.lan, category_id: 'tim-tro', title, price, area: 'taipa', category_data: { roomType: 'Phòng riêng', payPer: 'tháng', ...data }, ...more });
  room(701, 'Phòng có bếp ở Taipa', 2800, { people: 2, amenities: ['Bếp', 'Wifi'] }, { description: 'Nhà sạch. Gọi 6655 4433 gặp chủ.' });
  room(702, 'Phòng nhỏ Taipa', 2500, { people: 1 });
  room(703, 'Mình cần thuê phòng Taipa', 2000, { roomKind: 'Cần thuê' });
};

export default [
  ['hỏi phòng kèm điều kiện: AI được đọc tin thật ngay lượt đầu, nút mở đúng tin, hỏi nối vẫn còn tin', async (x) => {
    addRooms(x);
    x.s.state.sen = { reply: 'Phòng có bếp ở Taipa hợp nhất, 2.800 MOP một tháng.', topic: '', use: [1] };
    const page = await talk(x);
    const a = await ask(page, 'hai vợ chồng mình tìm phòng ở taipa có bếp nấu ăn, dưới 3000');
    const { docs } = x.s.state.senAsked;
    x.ok(docs.startsWith('KẾT QUẢ TRA TRONG ỨNG DỤNG: 2 tin phòng trọ') && docs.length <= 4000, `Kết quả tra: ${docs?.slice(0, 300)}`);
    x.ok(/^\[1\] Phòng có bếp ở Taipa/m.test(docs), `Tin có bếp phải đứng đầu: ${docs}`);
    x.ok(!docs.includes('cần thuê') && !/6655|4433|Nguyễn Thị Lan/.test(docs), `Lộ thứ không được gửi: ${docs}`);
    x.same([a.text, a.links], ['Phòng có bếp ở Taipa hợp nhất, 2.800 MOP một tháng.', [`#/tin/${id(701)}`, '#/danh-muc/tim-tro']]);
    x.s.state.sen = { reply: 'Phòng nhỏ Taipa rẻ hơn 300 MOP.', topic: '', use: [2] };
    const b = await ask(page, 'vậy so cái đó với phòng kia thì cái nào đỡ tốn hơn');
    x.ok(x.s.state.senAsked.docs.includes('Phòng nhỏ Taipa'), 'Hỏi nối phải gửi lại các tin vừa nói');
    x.same(b.links[0], `#/tin/${id(702)}`);
    x.same(page.errors ?? [], [], 'Lỗi trên trang');
  }],
  ['không có tin đúng điều hỏi: AI được báo là không có, kèm tin gần giống', async (x) => {
    addRooms(x);
    x.s.state.sen = { reply: 'Chưa có phòng nào ở Coloane nha.', topic: '' };
    const page = await talk(x);
    await ask(page, 'có phòng nào ở coloane cho hai mẹ con yên tĩnh không');
    x.ok(/^KẾT QUẢ TRA TRONG ỨNG DỤNG: KHÔNG có tin phòng trọ ở Coloane/.test(x.s.state.senAsked.docs), x.s.state.senAsked.docs?.slice(0, 200));
  }],
  ['AI nhờ tra: đọc kết quả rồi chọn; AI không chọn được thì hiện danh sách như cũ', async (x) => {
    const page = await talk(x);
    x.s.state.sen = { reply: 'Để Sen coi nha.', topic: '', look: 'việc làm phụ bếp', use: [1] };
    const a = await ask(page, 'mình rành bếp núc, giới thiệu giúp chỗ nào nhận người');
    x.ok(x.s.state.senAsked.docs.includes('[1] Cần người phụ bếp buổi tối'), 'Lượt hai phải kèm tin vừa tra');
    x.same(a.links[0], `#/tin/${TIN.viec}`);
    x.s.state.sen = { reply: 'Để Sen coi nha.', topic: '', look: 'có ai bán xe đạp' };
    const b = await ask(page, 'đi bộ hoài mỏi chân ghê muốn sắm gì chạy cho lẹ');
    x.ok(b.links.includes(`#/tin/${TIN.xe}`) && b.text.includes('1. '), `Vẫn phải có danh sách: ${b.text}`);
  }],
  ['hỏi bà con nói gì: chỉ đọc bài công khai', async (x) => {
    x.s.addPost({ id: id(860), author_id: WHO.minh, visibility: 'private', content: 'Máy lọc không khí nhật ký riêng của Minh' });
    x.s.addPost({ id: id(861), author_id: WHO.lan, content: 'Máy lọc không khí hiệu nào xài bền vậy bà con? Gọi mình 6677 8899' });
    x.s.state.sen = { reply: 'Có một bạn cũng đang hỏi chuyện này.', topic: '', use: [1] };
    const page = await talk(x);
    const a = await ask(page, 'bà con ở đây nói gì về máy lọc không khí vậy sen');
    const { docs } = x.s.state.senAsked;
    x.ok(docs.includes('hiệu nào xài bền') && !docs.includes('nhật ký riêng') && !/6677|8899|Nguyễn Thị Lan/.test(docs), `Bài gửi đi: ${docs}`);
    x.same(a.links[0], `#/bai/${id(861)}`);
  }],
  ['hỏi về tin của mình, tin đã lưu: đáp trên máy, không gọi AI; dặn nhớ thì ghi trên máy và AI được biết', async (x) => {
    x.s.addListing({ id: id(710), owner_id: WHO.minh, category_id: 'thanh-ly', title: 'Nồi cơm của Minh', price: 90, category_data: { condition: 'Như mới' }, expires_at: new Date(Date.now() + 2 * 86400000).toISOString() });
    x.s.db.favorites.push({ user_id: WHO.minh, listing_id: TIN.xe, created_at: new Date().toISOString() });
    const page = await talk(x);
    const mine = await ask(page, 'tin của mình sao rồi');
    x.ok(mine.text.includes('1 tin đang hiện') && mine.text.includes('Nồi cơm của Minh · còn 2 ngày') && mine.links.includes(`#/tin/${id(710)}`) && mine.links.includes('#/tai-khoan/bai-dang'), mine.text);
    const kept = await ask(page, 'tin mình đã lưu');
    x.ok(kept.text.includes('Xe đạp gấp còn tốt') && kept.links.includes('#/tai-khoan/da-luu'), kept.text);
    const note = await ask(page, 'nhớ giùm mình là mình ở Taipa');
    x.ok(note.text.includes('“mình ở Taipa”'), note.text);
    x.same(x.s.state.senAsked, undefined, 'Chuyện riêng mà vẫn gọi máy chủ');
    x.same(await page.locator('.sen-bot [data-wrong]').count(), 0, 'Câu riêng tư không có nút gửi đi');
    x.s.state.sen = { reply: 'Ở Taipa thì gần lắm nha.', topic: '' };
    await ask(page, 'kể mình nghe chỗ nào đi dạo buổi tối cho mát đi');
    const sent = x.s.state.senAsked;
    x.ok(sent.now.includes('NGƯỜI HỎI ĐÃ DẶN SEN NHỚ: mình ở Taipa'), `AI phải biết điều đã dặn: ${sent.now}`);
    x.ok(!JSON.stringify(sent.messages).includes('Nồi cơm') && !JSON.stringify(sent.messages).includes('Xe đạp'), 'Tin riêng không được gửi cho AI');
    const gone = await ask(page, 'quên hết đi');
    x.ok(gone.text.includes('xóa hết'), gone.text);
    await ask(page, 'vậy còn chỗ nào ngồi hóng gió nữa không ta');
    x.ok(!x.s.state.senAsked.now.includes('DẶN SEN NHỚ'), 'Đã quên thì không gửi nữa');
    x.same(page.errors ?? [], [], 'Lỗi trên trang');
  }],
  ['đã báo AI là không có: AI vẫn ghi look thì không nói "chưa có" lần hai; "bà con nói gì về gửi đồ" phải tra Cộng đồng chứ không lấy bài có sẵn', async (x) => {
    x.s.state.sen = { reply: 'Sen coi rồi, chưa có phòng nào ở Taipa dưới 1.000 MOP hết.', topic: '', look: 'phòng trọ ở Taipa dưới 1000' };
    const page = await talk(x);
    const a = await ask(page, 'hai vợ chồng mình tìm phòng ở taipa có bếp nấu ăn, dưới 1000');
    x.ok(x.s.state.senAsked.docs.startsWith('KẾT QUẢ TRA TRONG ỨNG DỤNG: KHÔNG có tin phòng trọ'), x.s.state.senAsked.docs.slice(0, 120));
    x.same([a.text, a.links], ['Sen coi rồi, chưa có phòng nào ở Taipa dưới 1.000 MOP hết.', ['#/danh-muc/tim-tro']]);
    x.s.state.sen = { reply: 'Chưa thấy bà con nào nhắc chuyện đó.', topic: '' };
    const b = await ask(page, 'bà con nói gì về gửi đồ về việt nam');
    x.ok(/^KẾT QUẢ TRA TRONG ỨNG DỤNG: (không có )?bài Cộng đồng/.test(x.s.state.senAsked.docs), `Phải tra Cộng đồng: ${x.s.state.senAsked.docs.slice(0, 120)}`);
    x.same(b.text, 'Chưa thấy bà con nào nhắc chuyện đó.');
    x.same(page.errors ?? [], [], 'Lỗi trên trang');
  }],
  ['người hỏi gõ tiếng Tagalog: AI hiểu ý, ứng dụng tra bằng tiếng Việt, AI đọc tin thật rồi trả lời đúng tiếng đó', async (x) => {
    addRooms(x);
    x.s.state.senNext = [{ reply: 'Sige, titingnan ni Sen.', topic: '', look: 'phòng trọ ở Taipa', use: [] }, { reply: 'May kwarto na may kusina sa Taipa, 2,800 MOP kada buwan.', topic: '', use: [3] }]; // [1] là tin của người đang cần thuê, đã ghi rõ cho AI
    const page = await talk(x);
    const a = await ask(page, 'May kwarto ba na paupahan sa Taipa?');
    const [first, second] = x.s.state.senAll;
    x.same([first.tongue, first.docs ?? '', second.tongue], ['tl', '', 'tl']);
    x.ok(second.docs.startsWith('KẾT QUẢ TRA TRONG ỨNG DỤNG') && second.docs.includes('Phòng có bếp ở Taipa'), `Lượt hai phải có tin thật: ${second.docs?.slice(0, 200)}`);
    x.same([a.text, a.links[0]], ['May kwarto na may kusina sa Taipa, 2,800 MOP kada buwan.', `#/tin/${id(701)}`]);
    // Hỏi cách dùng: các bước soạn sẵn bằng tiếng Việt được gửi cho AI kể lại, không hiện nguyên chữ Việt.
    x.s.state.senAll = [];
    x.s.state.senNext = [{ reply: 'Madali lang.', topic: '', look: 'cách: chu-to', use: [] }, { reply: 'Pumunta sa “Tôi” → “Cài đặt”, piliin ang “To”.', topic: '', use: [1] }];
    const b = await ask(page, 'Paano palakihin ang sulat?');
    const again = x.s.state.senAll.at(-1);
    x.ok(again.docs.startsWith('LƯỢT KỂ LẠI') && again.docs.includes('“Cỡ chữ”') && again.tongue === 'tl', `Lượt kể lại: ${again.docs?.slice(0, 200)}`);
    x.same([b.text, b.links], ['Pumunta sa “Tôi” → “Cài đặt”, piliin ang “To”.', ['#/tai-khoan/cai-dat']]);
    // Câu ứng dụng không đoán ra tiếng gì nhưng AI báo là tiếng Indonesia: kết quả tra vẫn được kể lại bằng tiếng đó.
    x.s.state.senAll = [];
    x.s.state.senNext = [{ reply: 'Oke.', topic: '', look: 'cách: chu-to', use: [], lang: 'id' }, { reply: 'Buka “Tôi” → “Cài đặt”, pilih “To”.', topic: '', use: [1] }];
    const c = await ask(page, 'Perbesar huruf dong');
    x.same([c.text, x.s.state.senAll.length, x.s.state.senAll.at(-1).tongue], ['Buka “Tôi” → “Cài đặt”, pilih “To”.', 2, 'id']);
    // Gõ lại tiếng Việt: trở về cách đáp ngay trên máy, không gửi "tongue".
    x.s.state.senAll = [];
    x.s.state.sen = { reply: 'Dạ.', topic: '', use: [] };
    await ask(page, 'cảm ơn Sen, mai trời có mưa không ta');
    x.ok(x.s.state.senAll.every((c) => !c.tongue), 'Câu tiếng Việt không được coi là tiếng khác');
  }],
];
