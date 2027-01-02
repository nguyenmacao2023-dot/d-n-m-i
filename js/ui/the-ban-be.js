// Bảng xuất ảnh "Thẻ kết bạn QR" (nạp động khi bấm nút để không làm nặng lần mở trang đầu).
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet } from './overlay.js';
import { CARD_W, CARD_H, CARD_FILE, buildFriendCardModel, renderFriendCardBlob } from '../core/the-ban-be.js';

let lastUrl = '';

/** Mở bảng xem trước, lưu ảnh JPG hoặc chia sẻ thẻ QR kết bạn. */
export async function openFriendCardSheet({ code, url, displayName, subtitle = '', cover = '' } = {}) {
  const title = t('friends.cardTitle');
  const sheet = openSheet(title, html`<div class="friend-card-sheet" data-fc-box><p class="muted" role="status">${t('flyer.making')}</p></div>`);
  const box = sheet.querySelector('[data-fc-box]');
  try {
    const model = buildFriendCardModel({
      displayName,
      subtitle,
      code,
      url,
      cover,
      title: 'Chợ Việt Macao',
      scanHint: t('friends.cardScan'),
      footer: t('friends.cardFooter'),
    });
    const blob = await renderFriendCardBlob(model);
    if (!box.isConnected) return;
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    lastUrl = URL.createObjectURL(blob);
    const file = new File([blob], CARD_FILE, { type: 'image/jpeg' });
    const canShare = Boolean(navigator.canShare?.({ files: [file] }));
    box.innerHTML = String(html`
      <img class="friend-card-preview" src="${lastUrl}" width="${CARD_W}" height="${CARD_H}" alt="${title}">
      <div class="btn-row">
        <a class="btn btn-primary" href="${lastUrl}" download="${CARD_FILE}">${icon('download')}${t('flyer.save')}</a>
        ${canShare && html`<button type="button" class="btn btn-quiet" data-fc-share>${icon('share-2')}${t('flyer.send')}</button>`}
      </div>
      <p class="muted small">${icon('lock')} ${t('friends.cardOnlyHere')}</p>
    `);
    box.querySelector('[data-fc-share]')?.addEventListener('click', () => {
      navigator.share({ files: [file], text: url }).catch(() => {});
    });
  } catch (error) {
    console.error(error);
    if (box.isConnected) box.innerHTML = String(html`<p class="error" role="alert">${t('friends.cardFailed')}</p>`);
  }
}
