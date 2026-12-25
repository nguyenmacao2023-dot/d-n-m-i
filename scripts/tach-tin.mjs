// Một lần gửi có nhiều bài: chia bản viết thành từng phần, mỗi phần chỉ giữ ảnh màn hình của bài đó.
export function splitParts(posts) {
  return posts.map(({ shots, ...draft }) => {
    const used = [...new Set(shots?.length ? shots : (draft.crops ?? []).map((c) => c.shot))].sort((a, b) => a - b);
    if (!used.length) throw new Error('Mỗi bài phải ghi "shots": số các ảnh màn hình chứa bài đó');
    return { shots: used, draft: { ...draft, crops: (draft.crops ?? []).filter((c) => used.includes(c.shot)).map((c) => ({ ...c, shot: used.indexOf(c.shot) })) } };
  });
}
