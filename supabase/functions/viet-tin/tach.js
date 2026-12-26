// Một lần gửi có nhiều bài: chia kết quả AI thành từng tin. Dùng chung với bài thử (tests/viet-tin.test.mjs).

const squash = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/** posts: mỗi bài một bản viết, kèm shots (số các ảnh màn hình chứa bài đó) hoặc goc (đoạn chữ của bài đó khi gửi chỉ có chữ).
    Trả về { one } hoặc { parts, one }: one dùng khi database không tách được.
    Gửi chỉ có chữ mà bài nào không chép đúng đoạn chữ của mình thì không tách: giữ một tin và nhắc người duyệt. */
export function arrange(posts, shotCount, body = '') {
  const list = (posts ?? []).slice(0, 10).map(({ shots, goc, ...draft }) => {
    const used = [...new Set(shots?.length ? shots : (draft.crops ?? []).map((c) => c.shot))].filter((i) => Number.isInteger(i) && i >= 0 && i < shotCount).sort((a, b) => a - b);
    // Đoạn chữ phải đúng là nằm trong bài gửi, để AI không tự đặt ra "bài gốc".
    const text = shotCount === 0 && squash(goc).length >= 10 && squash(body).includes(squash(goc)) ? String(goc).trim().slice(0, 3000) : '';
    return { shots: used, text, draft };
  });
  if (!list.length) return {};
  // alone: cả lần gửi chỉ có một bài, nên ảnh nào dò được trong ảnh màn hình cũng là của bài này.
  if (list.length === 1) return { one: { ...list[0].draft, alone: !list[0].draft.more } };
  // AI hay quên ghi bài nằm ở ảnh nào: lấy các ảnh chưa bài nào nhận, không còn ảnh thừa thì kèm mọi ảnh. Thừa ảnh còn hơn mất bài.
  const taken = new Set(list.flatMap((p) => p.shots));
  const every = Array.from({ length: shotCount }, (_, i) => i);
  const spare = every.filter((i) => !taken.has(i));
  for (const p of list) if (!p.shots.length && !p.text) p.shots = spare.length ? spare : every;
  const [{ draft }] = list;
  const one = { ...draft, warnings: [...(draft.warnings ?? []), `Lần gửi này có ${list.length} bài nhưng chưa tự tách được: hãy xem bài gốc.`] };
  if (list.some((p) => !p.shots.length && !p.text)) return { one };
  return { one, parts: list.map(({ shots, text, draft }) => ({ shots, ...(text && { body: text }), draft: { ...draft, crops: (draft.crops ?? []).filter((c) => shots.includes(c.shot)).map((c) => ({ ...c, shot: shots.indexOf(c.shot) })) } })) };
}

/** Chọn bài học cho AI xem: mới nhất trước, mỗi danh mục tối đa 2, tất cả tối đa 8. Sửa nhiều tin bán đồ thì cách viết tin phòng vẫn còn. */
export function pickLessons(rows) {
  const used = {};
  return rows.filter(({ final }) => { const key = final?.category ?? ''; used[key] = (used[key] ?? 0) + 1; return used[key] <= 2; }).slice(0, 8);
}
