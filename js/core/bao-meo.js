// Bài của mèo Phóng viên lưu trong database chỉ là chữ. Tệp này đọc chữ đó ra thành tựa, thân bài, câu đố và nút đi tiếp.
// Dạng mới (functions/van-phong): dòng đầu là tựa, dòng trống, thân bài, [chữ Hán (cách đọc)\nĐáp án: nghĩa], [→ #/đường-dẫn].
// Bài cũ chỉ có một đoạn, không tựa: vẫn đọc được.
import { PRESS_ID } from './config.js';

const KIND = [[/^#\/dia-diem\//, 'dep'], [/^#\/tin\//, 'tin'], [/^#\/ban-do/, 'quan'], [/^#\/phap-luat\//, 'luat'], [/^#\/co-quan\//, 'noi'], [/^#\/co-quan$/, 'giay'], [/^#\/su-kien/, 'le']];
/** Mỗi loại chuyện một hình và một màu nền, để liếc là biết chuyện gì. */
export const LOOK = { dep: ['🌿', '#dff3e7'], tin: ['🛒', '#e6f4f8'], quan: ['📍', '#ffe9dc'], luat: ['⚖️', '#e0ebff'], noi: ['🏛️', '#e0ebff'], giay: ['📄', '#e0ebff'], le: ['🎉', '#ffe3ea'], quang: ['🗣️', '#fff0d2'], mach: ['💡', '#fdf0cf'], meo: ['😹', '#fdf0cf'] };

export function readPress({ author_id, content, topic }) {
  if (author_id !== PRESS_ID) return { content, isCat: false };
  let rest = (content ?? '').trim();
  const out = { isCat: true, title: '', link: null, quiz: null };
  const link = rest.match(/\n→ (#\/[\w\-/]+)$/);
  if (link) { out.link = link[1]; rest = rest.slice(0, link.index).trim(); }
  const quiz = rest.match(/\n(.+) \((.+)\)\nĐáp án: (.+)$/);
  if (quiz) { out.quiz = { han: quiz[1], read: quiz[2], means: quiz[3] }; rest = rest.slice(0, quiz.index).trim(); }
  const cut = rest.indexOf('\n');
  if (cut > 0 && cut <= 90) { out.title = rest.slice(0, cut).trim(); rest = rest.slice(cut).trim(); }
  out.kind = quiz ? 'quang' : KIND.find(([re]) => re.test(out.link ?? ''))?.[1] ?? (topic === 'experience' ? 'mach' : 'meo');
  return { ...out, content: rest };
}

/** Chen bài của mèo vào dòng tin của bà con: một bài ở đầu, sau đó cứ ba bài người mới thêm một. Mèo viết cả ngày nên chỉ lấy ba tới năm bài, phần còn lại ở mục Báo Mèo. */
export function mixCats(people, cats) {
  const picked = cats.slice(0, Math.min(5, Math.max(3, Math.floor(people.length / 3) + 1)));
  const out = [];
  people.forEach((p, i) => { if (i % 3 === 0 && picked.length) out.push(picked.shift()); out.push(p); });
  return [...out, ...picked];
}
