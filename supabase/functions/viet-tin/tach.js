// Một lần gửi có nhiều bài: chia kết quả AI thành từng tin. Dùng chung với bài thử (tests/viet-tin.test.mjs).

/** posts: mỗi bài một bản viết, kèm shots (số các ảnh màn hình chứa bài đó). Trả về { one } hoặc { parts }.
    Bài nào không chỉ ra ảnh thì không tách được (tin tách ra phải có ảnh màn hình của nó): giữ một tin và nhắc người duyệt. */
export function arrange(posts, shotCount) {
  const list = (posts ?? []).slice(0, 10).map(({ shots, ...draft }) => {
    const used = [...new Set(shots?.length ? shots : (draft.crops ?? []).map((c) => c.shot))].filter((i) => Number.isInteger(i) && i >= 0 && i < shotCount).sort((a, b) => a - b);
    return { shots: used, draft };
  });
  if (!list.length) return {};
  if (list.length === 1) return { one: list[0].draft };
  if (list.some((p) => !p.shots.length)) {
    const [{ draft }] = list;
    return { one: { ...draft, warnings: [...(draft.warnings ?? []), `Lần gửi này có ${list.length} bài nhưng chưa tự tách được: hãy xem bài gốc.`] } };
  }
  return { parts: list.map(({ shots, draft }) => ({ shots, draft: { ...draft, crops: (draft.crops ?? []).filter((c) => shots.includes(c.shot)).map((c) => ({ ...c, shot: shots.indexOf(c.shot) })) } })) };
}
