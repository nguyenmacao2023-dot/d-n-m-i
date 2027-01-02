// Sen trả lời câu hỏi mặt bằng giá phòng trọ và lương việc làm từ dữ liệu thật của chợ.
import { t } from '../core/i18n.js';
import { areaName, hasFeature } from '../core/config.js';
import { formatPrice } from '../core/format.js';
import { getRoomMarket, getJobMarket } from './gia-thi-truong.js';

const money = (n, code = 'MOP') => `${formatPrice(n)} ${code}`;

/** Trả lời câu hỏi mặt bằng giá/lương (`asked` từ marketAsked). */
export async function marketAnswer(asked) {
  if (!asked) return null;
  if (asked.kind === 'room') {
    const band = await getRoomMarket({ area: asked.area, roomType: asked.roomType });
    const cards = [{ href: `#/danh-muc/tim-tro${asked.area ? `?area=${asked.area}` : ''}`, title: t('sen.mkt.openRooms') }];
    if (!band.enough) return { content: t('sen.mkt.notEnough'), topic: '', cards };
    const scope = [band.roomType, band.area ? areaName(band.area) : 'Macao'].filter(Boolean).join(' · ');
    const lines = [
      t('sen.mkt.room', { scope, mid: money(band.mid, band.currency), count: band.count }),
      t('sen.mkt.range', { low: money(band.low, band.currency), high: money(band.high, band.currency) }),
      band.fallback && t('sen.mkt.fallback'),
    ];
    return { content: lines.filter(Boolean).join('\n'), topic: '', cards };
  }
  if (asked.kind === 'job') {
    const band = await getJobMarket({ area: asked.area, job: asked.job, keyword: asked.keyword });
    const cards = [
      { href: `#/danh-muc/viec-lam${asked.area ? `?area=${asked.area}` : ''}`, title: t('sen.mkt.openJobs') },
      ...(hasFeature('luongNghe') ? [{ href: '#/luong-nghe', title: t('sen.mkt.openPay') }] : []),
    ];
    if (!band.enough) return { content: t('sen.mkt.notEnough'), topic: '', cards };
    const scope = [band.keyword || asked.keyword, band.area ? areaName(band.area) : 'Macao'].filter(Boolean).join(' · ');
    const lines = [
      t('sen.mkt.job', { scope, mid: money(band.mid, band.currency), count: band.count }),
      t('sen.mkt.range', { low: money(band.low, band.currency), high: money(band.high, band.currency) }),
      band.fallback && t('sen.mkt.fallback'),
    ];
    return { content: lines.filter(Boolean).join('\n'), topic: '', cards };
  }
  return null;
}
