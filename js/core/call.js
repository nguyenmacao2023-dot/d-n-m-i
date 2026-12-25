// Gọi thoại: phần tính toán không đụng tới trang, để kiểm thử được.

/** Các loại đường kết nối có trong lời mời: h địa chỉ trong mạng nhà, s địa chỉ ngoài Internet, r máy chủ trung chuyển. Không chứa địa chỉ nào. */
export function pathsOf(sdp = '') {
  const kinds = new Set([...sdp.matchAll(/^a=candidate:.* typ (host|srflx|prflx|relay)/gm)].map((m) => m[1]));
  return (kinds.has('host') ? 'h' : '') + (kinds.has('srflx') || kinds.has('prflx') ? 's' : '') + (kinds.has('relay') ? 'r' : '');
}
export const hasRelay = (servers) => servers.some(({ urls }) => [urls].flat().some((url) => /^turns?:/.test(url)));

/**
 * Tìm đủ đường để gửi lời mời chưa. Lời mời chỉ gửi được một lần, nên đường nào tìm thấy sau đó coi như mất:
 * sau 2,5 giây chỉ gửi khi đã có đường cần nhất, chưa có thì ráng chờ tới 5 giây.
 */
export const isReadyToSend = ({ isComplete, waited, paths, wantsRelay }) => isComplete || waited >= 5000 || (waited >= 2500 && paths.includes(wantsRelay ? 'r' : 's'));

// Chrome trên Android không cho trang web chọn loa, nhưng đường tiếng đi theo micro được chọn: chọn micro "Speakerphone" thì tiếng ra loa ngoài.
// Tên do Chrome đặt cố định bằng tiếng Anh (media/base/android/.../CommunicationDeviceSelector.java). Tai nghe xếp theo thứ tự Chrome tự ưu tiên.
const LOUD = 'Speakerphone';
const HEADSETS = ['Wired headset', 'USB audio', 'Bluetooth headset'];
const QUIET = [...HEADSETS, 'Headset earpiece'];
/** { loud, quiet, isLoud }: hai đường tiếng để đổi qua lại và đường máy tự chọn lúc đầu. null: trình duyệt không cho đổi. */
export function speakerRoutes(devices) {
  const named = (label) => devices.find((d) => d.kind === 'audioinput' && d.label === label && d.deviceId);
  const loud = named(LOUD);
  const quiet = QUIET.map(named).find(Boolean);
  return loud && quiet ? { loud: loud.deviceId, quiet: quiet.deviceId, isLoud: !HEADSETS.includes(quiet.label), hasHeadset: HEADSETS.includes(quiet.label) } : null;
}
