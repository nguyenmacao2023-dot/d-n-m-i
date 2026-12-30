// Cách viết ngày dương, ngày âm và tên năm can chi theo ngôn ngữ đang dùng.
import { t, lang } from '../core/i18n.js';
import { yearCycle, dayNumber, fromDay } from '../core/lunar.js';

const LOCALE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-GB', id: 'id-ID', tl: 'fil-PH' }[lang];
export const say = (day, options) => { const s = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...options }).format(new Date(day * 86400000)); return s[0].toUpperCase() + s.slice(1); };
/** short: thứ viết tắt trong tiếng Anh, cho thẻ hẹp trên trang chủ. */
export const solarText = (day, short = false) => { const { y, m, d } = fromDay(day); const two = (n) => String(n).padStart(2, '0'); return lang === 'zh-CN' ? `${y}/${m}/${d} ${say(day, { weekday: 'long' })}` : `${say(day, { weekday: short && lang === 'en' ? 'short' : 'long' })}, ${two(d)}/${two(m)}/${y}`; };
export const monthText = (y, m) => say(dayNumber(y, m, 1), { month: 'long', year: 'numeric' });
export const yearName = (year) => { const { stem, branch } = yearCycle(year); return t('lunar.yearName', { stem: t('lunar.stems').split(' ')[stem], branch: t('lunar.branches').split(' ')[branch] }); };
export const lunarText = (l) => t(l.isLeap ? 'lunar.dateLeap' : 'lunar.date', { d: l.day, m: l.month });
export const untilText = (day, today) => (day === today ? t('cal.today') : day === today + 1 ? t('cal.tomorrow') : t('cal.inDays', { n: day - today }));
