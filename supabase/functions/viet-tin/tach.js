// Một lần gửi có nhiều bài: chia kết quả AI thành từng tin. Dùng chung với bài thử (tests/viet-tin.test.mjs).

/** posts: mỗi bài một bản viết, kèm shots (số các ảnh màn hình chứa bài đó). Trả về { one } hoặc { parts }.
    Gửi không có ảnh màn hình thì không tách được (tin tách ra phải có ảnh màn hình của nó): giữ một tin và nhắc người duyệt. */
export function arrange(posts, shotCount) {
  const list = (posts ?? []).slice(0, 10).map(({ shots, ...draft }) => {
    const used = [...new Set(shots?.length ? shots : (draft.crops ?? []).map((c) => c.shot))].filter((i) => Number.isInteger(i) && i >= 0 && i < shotCount).sort((a, b) => a - b);
    return { shots: used, draft };
  });
  if (!list.length) return {};
  if (list.length === 1) return { one: list[0].draft };
  // AI hay quên ghi bài nằm ở ảnh nào: lấy các ảnh chưa bài nào nhận, không còn ảnh thừa thì kèm mọi ảnh. Thừa ảnh còn hơn mất bài.
  const taken = new Set(list.flatMap((p) => p.shots));
  const every = Array.from({ length: shotCount }, (_, i) => i);
  const spare = every.filter((i) => !taken.has(i));
  for (const p of list) if (!p.shots.length) p.shots = spare.length ? spare : every;
  if (list.some((p) => !p.shots.length)) {
    const [{ draft }] = list;
    return { one: { ...draft, warnings: [...(draft.warnings ?? []), `Lần gửi này có ${list.length} bài nhưng chưa tự tách được: hãy xem bài gốc.`] } };
  }
  return { parts: list.map(({ shots, draft }) => ({ shots, draft: { ...draft, crops: (draft.crops ?? []).filter((c) => shots.includes(c.shot)).map((c) => ({ ...c, shot: shots.indexOf(c.shot) })) } })) };
}
