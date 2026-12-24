// Xóa vị trí ẩn trong video MP4, MOV trước khi gửi. Điện thoại ghi tọa độ nơi quay vào phần mô tả của tệp (hộp moov), không phải vào hình.
// Chỉ ghi 0 đè lên đúng các chữ số đó, tệp không đổi độ dài nên hình và tiếng giữ nguyên, không phải nén lại.
const MAX_HEAD = 32 * 1024 * 1024; // phần mô tả lớn hơn mức này là tệp hỏng
const DIGIT = /\d/;
// ISO 6709: +22.2056+113.5479+005.000/ ; và thẻ GPS trong XMP.
const POINT = /[+-]\d{2,6}(?:\.\d+)?[+-]\d{3,7}(?:\.\d+)?(?:[+-]\d+(?:\.\d+)?)?/g;
const XMP = /GPS(?:Latitude|Longitude|Altitude|Position|Coordinates)[^<>]{0,8}[>"'][^<"']{1,60}/g;

/** Các hộp trong một đoạn: [loại, đầu nội dung, cuối]. Gặp độ dài vô lý thì dừng. */
function* boxesIn(view, from, to) {
  for (let at = from; at + 8 <= to;) {
    let size = view.getUint32(at);
    let head = 8;
    if (size === 1 && at + 16 <= to) { size = Number(view.getBigUint64(at + 8)); head = 16; } else if (size === 0) size = to - at;
    if (size < head || at + size > to) return;
    yield [String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + at + 4, 4)), at + head, at + size];
    at += size;
  }
}
/** Ghi 0 đè lên tọa độ trong một hộp mô tả; sửa thẳng vào bytes. Trả về true nếu có đổi. */
export function wipePlace(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let isChanged = false;
  const zero = (from, to, isText) => { for (let i = from; i < to; i += 1) if (!isText || DIGIT.test(String.fromCharCode(bytes[i]))) { const blank = isText ? 48 : 0; if (bytes[i] !== blank) { bytes[i] = blank; isChanged = true; } } };
  const wipeText = (from, to) => {
    let text = '';
    for (let i = from; i < to; i += 8192) text += String.fromCharCode(...bytes.subarray(i, Math.min(to, i + 8192)));
    for (const pattern of [POINT, XMP]) for (const m of text.matchAll(pattern)) zero(from + m.index, from + m.index + m[0].length, true);
  };
  const walk = (from, to) => {
    for (const [type, a, b] of boxesIn(view, from, to)) {
      if (type === 'loci') zero(a + 4, b, false); // 3GPP ghi tọa độ dạng số; bốn byte đầu là phiên bản
      else if (['moov', 'trak', 'udta', 'moof', 'traf'].includes(type)) walk(a, b);
      else if (['meta', '\u00a9xyz', 'uuid', 'XMP_'].includes(type)) wipeText(a, b);
    }
  };
  walk(0, bytes.length);
  return isChanged;
}

/** Trả về tệp không còn tọa độ. Tệp không có tọa độ, hoặc không phải MP4 và MOV, thì trả lại nguyên tệp. */
export async function withoutPlace(file) {
  if (!/^video\/(mp4|quicktime)$/.test(file.type)) return file;
  const read = async (from, to) => new Uint8Array(await file.slice(from, to).arrayBuffer());
  const parts = [];
  let kept = 0; // đã chép tới đâu
  for (let at = 0; at + 8 <= file.size;) {
    const head = await read(at, at + 16);
    const view = new DataView(head.buffer);
    let size = view.getUint32(0);
    if (size === 1 && head.length === 16) size = Number(view.getBigUint64(8)); else if (size === 0) size = file.size - at;
    if (size < 8 || at + size > file.size) break;
    const type = String.fromCharCode(...head.subarray(4, 8));
    if (['moov', 'moof', 'udta', 'meta', 'uuid'].includes(type) && size <= MAX_HEAD) {
      const box = await read(at, at + size);
      if (wipePlace(box)) { parts.push(file.slice(kept, at), box); kept = at + size; }
    }
    at += size;
  }
  return parts.length ? new Blob([...parts, file.slice(kept)], { type: file.type }) : file;
}
