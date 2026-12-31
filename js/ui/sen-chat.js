// Ô trò chuyện với Sen. Câu trả lời do AI trên máy chủ viết (supabase/functions/sen); cuộc trò chuyện chỉ giữ trên trang đang mở, không lưu.
import { tongueOf, keepsTongue } from '../core/sen-tieng.js';
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { fold } from '../core/format.js';
import { isDemo, hasFeature } from '../core/config.js';
import { getUser } from '../services/session.js';
import { askSen, wakeSen } from '../services/supabase.js';
import { TOPICS, topicSteps } from '../data/guide.js';
import { quickTopic, sayAgain } from '../core/sen-nhanh.js';
import { readSounds, emptyPromise, withoutDenial } from '../core/sen-loi.js';
import { hideNumbers } from '../core/che-so.js';
import { TOURS } from '../data/tours.js';
import { speak, speakText, speakButton, canPhoneSpeak, setPace } from './speak.js';
import { wakeVoice } from './giong-sen.js';
import { wrongButton, mountWrong } from './sen-sai.js';

export const chatOn = () => !isDemo && hasFeature('sen');
let history = []; // { role, content, topic }
let owner = null; // cuộc trò chuyện của ai: đổi tài khoản thì xóa

// Việc nào có đường dẫn từng bước thì mời luôn (bấm vào do buddy.js xử lý).
const tour = (id) => TOURS[id] && html`<button type="button" class="btn btn-quiet sen-go" data-tour="${id}">👉 ${t('sen.tour.start')}</button>`;
const link = (id) => {
  const topic = TOPICS.find((x) => x.id === id && x.href?.startsWith('#/') && (!x.feature || hasFeature(x.feature)));
  return topic && html`<a class="btn btn-primary sen-go" href="${topic.href}">${t(`guide.${topic.id}.go`)}</a>`;
};
export const errorKey = (error) => (error.status === 429 ? 'sen.limit' : [404, 503].includes(error.status) ? 'sen.notReady' : 'sen.error');
/** Lời báo lỗi khi đang nói chuyện: không nhắc tới nút bấm. */
export const voiceError = (error) => t(error.status === 429 ? 'sen.voiceLimit' : 'sen.voiceError');
function forUser() {
  if (owner !== (getUser()?.id ?? null)) { history = []; owner = getUser()?.id ?? null; }
}
// Câu quen: lấy đúng các bước hướng dẫn của ứng dụng, đáp ngay (chỉ tiếng Việt).
const quickAnswer = (text) => (lang === 'vi' ? topicSteps(quickTopic(text)) : null);
// Lời dẫn của AI đứng trước kết quả tra được; bỏ chữ "Dạ" thứ hai cho khỏi lặp.
function withLead(reply, found) {
  if (!found.content) return { ...found, content: reply };
  if (!reply) return found;
  const join = (text) => { const rest = text.replace(/^Dạ,? /, ''); return `${reply}\n${rest[0].toUpperCase()}${rest.slice(1)}`; };
  return { ...found, content: join(found.content), ...(found.say && { say: join(found.say) }) };
}
const READ_WAIT = 7000; // AI đọc kết quả vừa tra: im chừng này thì hiện danh sách như cũ
const TELL_WAIT = 18000; // AI kể lại kết quả bằng tiếng của người hỏi: phải dịch cả đoạn nên chờ lâu hơn, hết giờ thì hiện nguyên kết quả
const CHAT_WAIT = 4000; // tán gẫu mà AI im chừng này thì dùng câu soạn sẵn, đừng để người ta chờ
const soon = (promise) => Promise.race([promise, new Promise((done) => { setTimeout(() => done(null), 2500); })]); // mạng chậm: khỏi chờ dữ liệu, hỏi AI luôn
// AI thỉnh thoảng trả lời hỏng: hỏi lại đúng một lần, trừ khi lần đầu đã chờ lâu.
async function askAgain(body, options) {
  const began = Date.now();
  try { return await askSen(body, options); } catch (error) {
    if (error.status !== 502 || Date.now() - began > 8000) throw error;
    return askSen(body, options);
  }
}
/** AI nhờ tra rồi thì đưa kết quả cho AI đọc, để nó chọn và so sánh thay vì chỉ hiện danh sách. Trả về ô trả lời, hoặc null thì hiện danh sách.
    Câu dẫn đã hiện (có khi đã đọc thành tiếng) được giữ nguyên ở đầu. */
async function readFound(lead, rows, body, heard, onText) {
  try {
    const { facts: docs, sources } = await import('../services/sen-tra.js').then((m) => m.documents(heard, '', rows));
    const ai = await askSen({ ...body, docs }, { firstBy: READ_WAIT, onText: onText && ((part) => onText(`${lead} ${readSounds(part)}`)) });
    const used = (ai.use ?? []).map((n) => sources[n - 1]?.row).filter(Boolean);
    // Câu trả lời sau khi đọc tin đã đủ ý: trên màn hình bỏ câu dẫn "để Sen xem" của lượt đầu; giọng nói thì đã đọc câu dẫn rồi nên đọc nối.
    return used.length ? { ...fromRows(readSounds(ai.reply).trim(), used, rows), ...(lead && { say: `${lead} ${readSounds(ai.reply)}`.trim() }) } : null;
  } catch { return null; } // hết lượt, chậm hay lỗi: vẫn còn danh sách
}
/** Người hỏi viết tiếng khác: kết quả tra bằng tiếng Việt thì AI kể lại bằng tiếng của họ, giữ nguyên các nút. Hỏng thì null, hiện nguyên kết quả. */
async function retell(found, body, onText) {
  try {
    const docs = `LƯỢT KỂ LẠI. KẾT QUẢ TRA TRONG ỨNG DỤNG: ứng dụng đã tra xong và KHÔNG hiện gì thêm dưới reply. reply phải kể đủ nội dung mục [1] bằng tiếng của người hỏi: đủ từng bước, từng dòng, từng con số; mục [1] nói chưa có, không có thì nói rõ là chưa có. Không viết "xem bên dưới". look để rỗng.\n[1] Kết quả tra (dữ liệu thật trong ứng dụng)\n${found.content.replace(/^Dạ,? ?/, '').slice(0, 2200)}`;
    const ai = await askSen({ ...body, docs }, { firstBy: TELL_WAIT, onText: onText && ((part) => onText(readSounds(part))) });
    const content = readSounds(ai.reply).trim();
    return content ? { ...found, content, say: '' } : null;
  } catch { return null; }
}
/** Câu trả lời dựa vào mục đã đọc: nút mở đúng các mục đó; mục còn lại giữ kèm để hỏi nối. */
function fromRows(content, used, rows) {
  const items = [...used, ...rows.items.filter((x) => !used.includes(x))];
  return { content, topic: '', cards: [...used.map(({ href, title }) => ({ href, title })), rows.more], rows: { ...rows, items } };
}
/** Mở bảng trò chuyện: tải dữ liệu và đánh thức máy chủ trước, câu đầu khỏi chờ. */
export function warmUp() {
  if (!chatOn() || !getUser()) return;
  import('../services/sen-du-lieu.js').catch(() => {});
  if (!isDemo) wakeSen();
  wakeVoice();
}
const TONGUES = ['zh', 'tl', 'id', 'en'];
let spoke = null; // tiếng nước ngoài người hỏi đang viết, giữ cho câu nối ngắn
/** Hỏi Sen một câu, kèm vài lượt trước. Trả về câu trả lời { content, topic }. `spoken`: câu này máy nghe từ giọng nói, kèm các cách nghe khác. `onWait` được gọi khi phải chờ AI; `onText` nhận chữ AI đang viết dở. */
export async function askQuestion(text, options) {
  const answer = await reply(text, options);
  answer.asked ??= text; // để nút "Sen nói sai rồi" biết đang nói câu nào
  return answer;
}
async function reply(text, { onWait, onText, spoken } = {}) {
  forUser();
  // "Nói lại", "nói chậm": đọc lại đúng câu trước, không tìm hay hỏi gì thêm.
  // Người hỏi viết tiếng Trung, Tagalog, Indonesia, Anh: câu tra trên máy chỉ hiểu tiếng Việt, nên để AI hiểu ý rồi ứng dụng tra theo lời AI ghi.
  spoke = [tongueOf(text) ?? (spoke && keepsTongue(text) ? spoke : null)].find((id) => id && id !== 'vi') ?? null;
  let foreign = lang !== 'vi' || Boolean(spoke);
  const asked = !foreign ? sayAgain(text) : null;
  if (asked) setPace(asked === 'slow');
  const before = asked && history.findLast((m) => m.role === 'assistant');
  if (before) {
    history.push({ role: 'user', content: text }, before);
    return before;
  }
  // Dữ liệu thật (thời tiết, lễ, quán, trọ, việc) đứng trước, rồi tới hướng dẫn quen, cuối cùng mới tới AI.
  const facts = await import('../services/sen-du-lieu.js').catch(() => null);
  let local = foreign ? null : facts; // phần hiểu câu tiếng Việt ngay trên máy
  const heard = local ? await local.hear(text) : text; // chữ tắt, chữ gõ sai, lời chào dài: tra theo câu đã gọn; AI vẫn đọc đúng câu người ta gõ
  const chatty = Boolean(local?.smallTalk(text, heard));
  if (chatty) local.forgetOffer();
  const how = Boolean(local?.aboutApp(heard));
  // "Bà con nói gì về …": phải đọc bài Cộng đồng, nên để AI đọc kết quả tra chứ không lấy bài hướng dẫn có sẵn.
  const quick = !local || chatty || local.postsAsked(heard) || local.newsAbout(heard) ? null : (await local.dataAnswer(heard)) ?? (how ? null : quickAnswer(heard));
  if (quick) {
    history.push({ role: 'user', content: text }, { role: 'assistant', ...quick });
    return history.at(-1);
  }
  // Câu có hạn giấy tờ của người dùng ở lại trên máy: AI chỉ thấy là đã trả lời. Số điện thoại, số tài khoản lỡ gõ ra (kể cả đọc bằng chữ) cũng được che trước khi gửi.
  const sent = [...history, { role: 'user', content: text }].slice(-13).map((m) => ({ role: m.role, content: m.private ? t('sen.private') : hideNumbers(m.content) }));
  onWait?.();
  // Bài pháp luật, thủ tục, địa điểm… đúng chuyện đang hỏi thì gửi kèm, để AI trả lời theo đó.
  const lately = history.findLast((m) => m.role === 'user')?.content;
  // Hỏi phòng, việc, đồ bán, quán, chuyện bà con nói: tra trước rồi gửi kết quả cho AI đọc. Hỏi nối về danh sách vừa hiện thì gửi lại danh sách đó.
  const rows = local && !chatty && !how ? await soon(local.rowsFor(heard)) ?? (local.aboutList(heard) ? history.at(-1)?.rows : null) : !local && history.at(-1)?.rows?.items.length ? history.at(-1).rows : null; // tiếng khác: không đoán được câu nối, cứ gửi lại danh sách vừa hiện
  const { facts: docs = '', sources: all = [] } = ((local || rows) && !chatty && await import('../services/sen-tra.js').then((m) => m.documents(heard, lately, rows)).catch(() => null)) || {};
  const sources = all.filter((s) => !s.row);
  const body = { messages: sent, lang, now: facts?.todayFacts(local ? heard : '', spoke ?? (TONGUES.includes(lang) ? lang : null)), ...(spoke && { tongue: spoke }), ...(spoken && { spoken }) };
  let ai;
  try { ai = await askAgain({ ...body, ...(docs && { docs }) }, { onText: onText && ((part) => onText(readSounds(part))), ...(chatty && { firstBy: CHAT_WAIT }) }); } catch (error) {
    // AI bận hay hết lượt: tán gẫu thì có câu soạn sẵn, câu hỏi thì đưa bài hay dữ liệu gần đúng nhất đang có trong ứng dụng.
    const spare = sources.length && !how && !local?.factAsked(heard, true) ? { content: t('sen.data.docs'), topic: '', cards: sources.slice(0, 3) } : await local?.dataAnswer(heard, { loose: true });
    if (!spare) throw error;
    history.push({ role: 'user', content: text }, { role: 'assistant', ...spare });
    return history.at(-1);
  }
  // Ứng dụng không đoán ra mà AI nhận ra người hỏi viết tiếng khác: từ đây làm như với người nói tiếng đó, các câu sau cũng vậy.
  if (TONGUES.includes(ai.lang) && ai.lang !== spoke && !tongueOf(text) && (foreign || !quickTopic(heard))) {
    spoke = ai.lang; foreign = true; local = null; body.tongue = spoke;
  }
  const { topic, offer, use = [] } = ai;
  const said = readSounds(ai.reply);
  const picked = use.map((n) => all[n - 1]).filter(Boolean);
  const used = picked.map((s) => s.row).filter(Boolean);
  if (used.length) {
    const answer = fromRows(said, used, rows);
    facts.remember(answer.rows.items, rows.more);
    history.push({ role: 'user', content: text }, { role: 'assistant', ...answer, cards: [...answer.cards.slice(0, -1), ...picked.filter((s) => !s.row), rows.more] });
    return history.at(-1);
  }
  const cards = picked.length || !rows || rows.items.length || ai.look ? picked : [rows.more]; // tra rồi mà không có gì: vẫn đưa nút mở trang để tự xem
  const look = picked.length && /^(cách|bài):/.test(ai.look) ? '' : ai.look; // đã trả lời theo mục đó rồi thì khỏi hiện lại cả bài
  const talk = history.slice(-2).map((m) => m.content).join(' ');
  let found = look && facts ? await facts.lookUp(look, local ? heard : look, local ? talk : '') : null;
  // Đã tra trước, đã báo AI là không có, AI cũng đã nói vậy: tra lại vẫn không có gì thì đừng nói "chưa có" lần nữa.
  if (found && rows && /\b(chua (co|thay|ai)|khong (co|thay)|chang (co|thay))\b/.test(fold(said)) && !found.private && !found.rows?.items.length && (found.cards?.length ?? 0) <= 1 && !/^(cách|bài):/.test(look)) {
    history.push({ role: 'user', content: text }, { role: 'assistant', content: said, topic: '', cards: found.cards?.length ? found.cards : [rows.more] });
    return history.at(-1);
  }
  // "Để Sen tìm cho nha" mà không ghi tìm gì: tra luôn theo lời người hỏi, đừng để người ta chờ suông.
  const promised = !look && !cards.length && !topic && !offer && local && emptyPromise(said);
  if (promised) found = await facts.dataAnswer(heard, { loose: true });
  // Đang hỏi về danh sách vừa hiện: AI đã trả lời, không hiện lại y nguyên danh sách đó.
  const again = found && history.findLast((m) => m.role === 'assistant')?.content.endsWith(found.content.split('\n').slice(1).join('\n') || found.content);
  if (found?.rows?.items.length && !again && found.rows.items.some((x) => !rows?.items.some((y) => y.href === x.href))) {
    const answer = await readFound(/^bài:/.test(ai.look) ? said : withoutDenial(said), found.rows, body, heard, onText);
    if (answer) {
      facts.remember(answer.rows.items, found.rows.more);
      history.push({ role: 'user', content: text }, { role: 'assistant', ...answer });
      return history.at(-1);
    }
  }
  // Kết quả tra là chữ tiếng Việt (các bước, bài luật, giờ xe…): nhờ AI kể lại bằng tiếng của người hỏi. Chuyện riêng trên máy thì không gửi đi.
  const told = foreign && found?.content && !found.private && !again ? await retell(found, body, onText) : null;
  if (told) {
    if (told.rows) facts.remember(told.rows.items, told.rows.more);
    history.push({ role: 'user', content: text }, { role: 'assistant', ...told });
    return history.at(-1);
  }
  if (again) found = { ...found, content: found.note ?? '', say: '' }; // `note`: "chưa có tin tuyển …" thì vẫn phải nói
  history.push({ role: 'user', content: text }, { role: 'assistant', ...(found ? withLead(found.content && !/^bài:/.test(ai.look) ? withoutDenial(said) : said, found) : { content: promised || (look && facts && !cards.length) ? `${said}\n${t('sen.data.lookFail')}` : said, topic, cards, ...(!look && offer && local ? { next: local.propose(offer) } : {}) }) });
  return history.at(-1);
}
// Trang chính thức bên ngoài thì mở thẻ mới, kẻo mất cuộc trò chuyện.
const cardLinks = (cards) => cards?.map((c) => (c.href.startsWith('https:') ? html`<a class="btn btn-quiet sen-go" href="${c.href}" target="_blank" rel="noopener">${c.title}</a>` : html`<a class="btn btn-quiet sen-go" href="${c.href}">${c.title}</a>`));
const cantonese = (zh) => zh && canPhoneSpeak() && html`<button type="button" class="btn btn-quiet sen-go" data-yue="${zh}">🔊 ${t('sen.data.hearYue')}</button>`;
// Việc Sen soạn sẵn: bấm nút mới làm. Làm xong thì ghi lại vào chính câu trả lời, mở lại bảng trò chuyện không còn nút để bấm lần nữa.
const pending = new Map();
let actCount = 0;
const actButtons = (acts) => acts?.map((a) => {
  if (a.done) return html`<p class="sen-done">✓ ${a.done}</p>`;
  a.key ??= String(actCount += 1);
  pending.set(a.key, a);
  return html`<button type="button" class="btn btn-primary sen-go" data-do="${a.key}">${a.label}</button>`;
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-do]');
  const act = b && pending.get(b.dataset.do);
  if (!act || b.disabled) return;
  b.disabled = true;
  b.parentElement.querySelector('.sen-fail')?.remove();
  const note = document.createElement('p');
  try {
    const { runAct } = await import('../services/sen-lam.js');
    act.done = await runAct(act);
    pending.delete(act.key);
    note.className = 'sen-done';
    note.setAttribute('role', 'status');
    note.textContent = `✓ ${act.done}`;
    b.replaceWith(note);
  } catch (error) {
    b.disabled = false;
    note.className = 'sen-fail error';
    note.setAttribute('role', 'alert');
    note.textContent = error?.message || t('error.generic');
    b.after(note);
  }
});
export const openLink = (answer) => [cantonese(answer.yue), actButtons(answer.acts), cardLinks(answer.cards), link(answer.topic), tour(answer.topic)];
/** Chữ để đọc của một ô trả lời. */
export const spokenText = (bubble) => { const p = bubble.querySelector('[data-said]'); return p.dataset.say || p.textContent; };
/** Câu có hạn giấy tờ hay vị trí của người dùng: đọc bằng giọng của máy, không gửi đi tạo tiếng. */
export const staysHere = (m) => Boolean(m.private);
export const bubbleStays = (bubble) => bubble.querySelector('[data-said]').hasAttribute('data-stay');
const bubble = (m) => (m.role === 'user' ? html`<div class="sen-me">${m.content}</div>` : html`<div class="sen-bot"><p data-said ${staysHere(m) && html`data-stay`} data-say="${m.say ?? ''}">${m.content}</p>${openLink(m)}${speakButton()}${!staysHere(m) && wrongButton(m.asked)}</div>`);

// Nút gợi ý: người mới không biết Sen hỏi được gì. Nút rủ tiếp theo câu trả lời thì chỉ có khi trò chuyện tiếng Việt.
const STARTERS = ['brief', 'weather', 'room', 'money', 'papers', 'sos', 'who'];
function suggestions() {
  const answered = history.findLast((m) => m.role === 'assistant');
  const next = answered?.next?.length ? answered.next : STARTERS.map((name) => t(`sen.chip.${name}`));
  return next.map((q) => html`<button type="button" class="chip" data-try="${q}">${q}</button>`);
}

export function chatBox() {
  if (!chatOn()) return false;
  forUser();
  if (!getUser()) return html`<div class="sen-chat"><p>${t('sen.signIn')}</p><button type="button" class="btn btn-primary btn-block" data-action="quick-login">${t('fast.button')}</button></div>`;
  return html`<div class="sen-chat"><div class="sen-log" role="log" aria-live="polite">${history.map(bubble)}</div>
    <div class="chips chips-wrap sen-try">${suggestions()}</div>
    <form class="sen-form" novalidate><input name="q" maxlength="500" autocomplete="off" enterkeyhint="send" aria-label="${t('sen.ask')}" placeholder="${t('sen.ask')}"><button class="btn btn-primary">${t('sen.send')}</button></form>
    <p class="muted small">${t('sen.note')}</p></div>`;
}

/** `spoken()`: các cách nghe khác nếu câu vừa gửi là câu nói; `onState` báo 'thinking' | 'idle'; `onWait` khi phải chờ AI; `onText` nhận chữ AI đang viết dở; `onReply` nhận ô câu trả lời mới; `onFail` nhận lời báo lỗi. */
export function mountChat(root, { onState, onWait, onText, onReply, onFail, spoken } = {}) {
  const form = root.querySelector('.sen-form');
  if (!form) return;
  const log = root.querySelector('.sen-log');
  const add = (content) => { log.insertAdjacentHTML('beforeend', String(content)); log.lastElementChild.scrollIntoView({ block: 'nearest' }); return log.lastElementChild; };
  log.addEventListener('click', (e) => {
    const b = e.target.closest('[data-speak]');
    if (b) speak(b, spokenText(b.parentElement), { onDevice: bubbleStays(b.parentElement) });
    const yue = e.target.closest('[data-yue]');
    if (yue) speakText(yue.dataset.yue, { code: 'zh-HK' });
  });
  mountWrong(log);
  let busy = false;
  const tries = root.querySelector('.sen-try');
  tries.addEventListener('click', (e) => {
    const b = e.target.closest('[data-try]');
    if (!b || busy) return;
    form.elements.q.value = b.dataset.try;
    form.requestSubmit();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = form.elements.q;
    const text = input.value.trim();
    if (!text || busy) return;
    busy = true;
    input.value = '';
    add(bubble({ role: 'user', content: text }));
    const wait = add(html`<div class="sen-bot" role="status">${t('sen.thinking')}</div>`);
    onState?.('thinking');
    try {
      const answer = await askQuestion(text, { onWait, spoken: spoken?.(), onText: (part) => {
        wait.setAttribute('aria-live', 'off'); // máy đọc màn hình chỉ đọc câu trọn, không đọc từng mẩu
        wait.classList.add('is-typing');
        wait.textContent = part;
        wait.scrollIntoView({ block: 'nearest' });
        onText?.(part);
      } });
      wait.remove();
      onReply?.(add(bubble(answer)));
      tries.innerHTML = String(html`${suggestions()}`);
      // Kéo cho thấy nút gợi ý, nhưng câu trả lời dài thì vẫn ưu tiên câu trả lời.
      tries.scrollIntoView({ block: 'nearest' });
      log.lastElementChild.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      wait.textContent = t(errorKey(error));
      onFail?.(voiceError(error));
      if (!input.value) input.value = text; // giữ câu hỏi để gửi lại
    } finally {
      busy = false;
      onState?.('idle');
    }
  });
}
