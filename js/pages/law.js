// Pháp luật & Xuất nhập cảnh (#/phap-luat, #/phap-luat/:id): bài tóm tắt có nguồn và tin mới đọc từ gov.mo.
import { t, lang } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { formatDate } from '../core/format.js';
import { topBar, notFound } from '../ui/components.js';
import { buildHash, parseHash } from '../core/router.js';
import { todayInMacao, isoOf } from '../core/lunar.js';
import { listArticles, getArticle, articleOfNews } from '../data/law.js';
import { agencyName, newsBox, mountNews, sources } from '../ui/discover.js';

const TOPICS = ['work', 'entry', 'papers', 'scam'];
const today = () => isoOf(todayInMacao());
const status = (a) => html`<span class="law-status is-${a.status}">${t(`law.status.${a.status}`)}</span>`;
const nextDate = (a) => a.from.find(([day]) => day > today()) ?? a.from.at(-1);
const card = (a) => { const at = nextDate(a); return html`<a class="card law-card" href="#/phap-luat/${a.id}"><span class="law-top"><span class="nw-tag is-${a.topic}">${t(`news.tag.${a.topic}`)}</span>${status(a)}</span><b>${a.title}</b>
  <small>${agencyName(a.agency)}${a.issued && ` · ${t('law.issuedShort', { date: formatDate(a.issued) })}`}${at && ` · ${t('law.fromShort', { date: formatDate(at[0]) })}`}</small></a>`; };
const lawSources = () => sources([['CPSP', 'https://www.gov.mo/zh-hant/entity-page/entity-424/', agencyName('CPSP')], ['DSAL', 'https://www.dsal.gov.mo/', agencyName('DSAL')], ['gov.mo', 'https://www.gov.mo/', t('law.src.gov')]]);
const disclaimer = () => html`<p class="notice">${icon('info')}<span>${t('law.disclaimer')}</span></p>`;

export async function lawPage() {
  const { loai } = parseHash().query;
  const topic = TOPICS.includes(loai) ? loai : '';
  const list = listArticles(today()).filter((a) => !topic || a.topic === topic);
  return {
    title: t('dc.law.title'), nav: 'home',
    body: html`${topBar({ title: t('dc.law.title'), back: '#/kham-pha-macao' })}<div class="dp">${disclaimer()}
      <nav class="chips" aria-label="${t('law.topics')}">${['', ...TOPICS].map((k) => html`<a class="chip" data-replace href="${buildHash('/phap-luat', { loai: k })}" ${k === topic ? raw('aria-current="true"') : ''}>${k ? t(`news.tag.${k}`) : t('filter.all')}</a>`)}</nav>
      ${newsBox('law', { limit: 4, title: t('law.news'), none: t('law.noNews') })}
      <section class="law-list"><div class="block-head"><h2>${t('law.guides')}</h2></div><p class="bus-hint">${t('law.guidesHint')}</p>${list.map(card)}</section>
      ${lawSources()}</div>`,
    mount(root) { mountNews(root, { pick: (n) => !topic || n.tag === topic, extra: (n) => { const a = articleOfNews(n.id, today()); return a && html`<a class="nw-sum" href="#/phap-luat/${a.id}">${icon('file-text')}${t('law.readSummary')}</a>`; } }); },
  };
}

export async function lawArticlePage({ id }) {
  const a = getArticle(id, today());
  if (!a) return { title: t('dc.law.title'), nav: 'home', body: html`${topBar({ title: t('dc.law.title'), back: '#/phap-luat' })}${notFound(t('law.none'), t('law.noneText'))}` };
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const part = (title, content) => html`<section><h3>${title}</h3>${content}</section>`;
  return {
    title: a.title, nav: 'home',
    body: html`${topBar({ title: t(`news.tag.${a.topic}`), back: '#/phap-luat', actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<article class="dp law-page">
      <p class="law-top">${status(a)}</p><h2 class="law-title">${a.title}</h2>
      <div class="card law-body">${part(t('law.change'), html`<p>${a.change}</p>`)}${part(t('law.who'), html`<p>${a.who}</p>`)}${part(t('law.todo'), html`<ul>${a.todo.map((x) => html`<li>${x}</li>`)}</ul>`)}</div>
      <dl class="facts card law-facts">${fact(t('law.place'), 'Macao')}${fact(t('law.agency'), agencyName(a.agency))}${fact(t('law.number'), a.law)}${fact(t('law.issued'), a.issued ? formatDate(a.issued) : t('law.noIssued'))}
        ${a.from.map(([day, note]) => fact(t('law.from', { date: formatDate(day) }), note))}${fact(t('law.checked'), formatDate(a.checked))}</dl>
      <div class="law-src"><h3>${t('law.original')}</h3>${a.sources.map((url) => html`<a href="${url}" target="_blank" rel="noopener">${url.replace('https://', '')} <small>(${t(/\/zh[-_]/.test(url) ? 'law.inChinese' : 'law.inEnglish')})</small>${icon('external-link')}</a>`)}</div>
      <p class="notice">${icon('info')}<span>${lang === 'vi' ? t('law.translated') : ''} ${t('law.disclaimer')}</span></p></article>`,
  };
}
