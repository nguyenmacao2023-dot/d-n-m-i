// Đưa ứng dụng ra màn hình chính. Chrome trên Android và máy tính cho trang tự hỏi; iPhone chỉ làm được bằng tay trong nút Chia sẻ của Safari.
let offer = null;
globalThis.addEventListener?.('beforeinstallprompt', (e) => { offer = e; }); // không chặn lời mời sẵn có của trình duyệt
globalThis.addEventListener?.('appinstalled', () => { offer = null; });

/** 'done': đang mở từ màn hình chính. 'ready': hỏi được ngay. 'ios': làm bằng tay trong Safari. 'manual': làm bằng tay trong menu của trình duyệt. */
export function installState() {
  if (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) return 'done';
  if (offer) return 'ready';
  return navigator.standalone === false ? 'ios' : 'manual'; // chỉ Safari trên iPhone, iPad có thuộc tính này
}
/** @returns {Promise<boolean|null>} người dùng có đồng ý không; null khi trình duyệt không chịu hỏi. Mỗi lời mời của trình duyệt chỉ hỏi được một lần. */
export async function install() {
  const e = offer;
  offer = null;
  try { await e.prompt(); } catch (error) { console.warn(error); return null; }
  return (await e.userChoice).outcome === 'accepted';
}
