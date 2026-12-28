// Router theo hash (#/...) nên chạy được trên GitHub Pages mà không cần cấu hình rewrite.
const routes = [];
let onRender = () => {};
const scrollMemory = new Map();
let currentKey = null;
let goingBack = false;
let depth = 0;
let onSettle = () => {};
let replaced = null; // địa chỉ vừa thay, chưa biết trang có vẽ lại theo nó không

export function route(pattern, page) {
  const keys = [];
  const regex = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })}$`);
  routes.push({ regex, keys, page });
}

export function parseHash(hash = location.hash) {
  const [path, search = ''] = (hash.replace(/^#/, '') || '/').split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(search)) };
}

export function match(path) {
  for (const { regex, keys, page } of routes) {
    const m = path.match(regex);
    if (!m) continue;
    try {
      return { page, params: Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
    } catch {
      return null;
    }
  }
  return null;
}

export function buildHash(path, query = {}) {
  const clean = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false);
  const search = new URLSearchParams(clean.map(([k, v]) => [k, v === true ? '1' : String(v)])).toString();
  return `#${path}${search ? `?${search}` : ''}`;
}

/** Số trang lấy từ địa chỉ: người dùng sửa thành -1, 0.5 hay chữ thì về trang 1. */
export const pageNumber = (value) => Math.min(Math.max(1, Math.trunc(Number(value)) || 1), 1000);

export const navigate = (hash) => { location.hash = hash; };

/** Thay địa chỉ, không thêm bước vào lịch sử. Gọi refresh() ngay sau thì nội dung vẽ lại theo địa chỉ mới; không gọi nghĩa là trang đã tự vẽ, địa chỉ mới khớp với nội dung đang hiện. */
/* Danh sách có nút "xem thêm": nhớ đã mở bao nhiêu mục ở mỗi địa chỉ, để bấm quay lại không bị thu về trang đầu. */
const opened = new Map();
export const openedCount = (first) => opened.get(location.hash) ?? first;
export const keepCount = (n) => { opened.set(location.hash, n); };

export function replaceRoute(hash) {
  history.replaceState({ depth }, '', hash);
  currentKey = hash;
  const mine = replaced = {};
  queueMicrotask(() => { if (replaced === mine) onSettle(hash); });
}

export function goBack(fallback = '#/') {
  if (depth > 0) history.back();
  else { replaceRoute(fallback); onRender({ ...parseHash(), scrollTo: 0 }); }
}

// Trả về Promise của lần vẽ, để nơi gọi chờ được nội dung mới.
export const refresh = () => { replaced = null; return onRender({ ...parseHash(), scrollTo: window.scrollY, isRefresh: true }); };

function handleChange() {
  if (currentKey !== null) scrollMemory.set(currentKey, lastScroll);
  const state = history.state;
  if (state && typeof state.depth === 'number') {
    goingBack = true;
    depth = state.depth;
  } else {
    goingBack = false;
    depth = currentKey === null ? 0 : depth + 1;
    history.replaceState({ depth }, '');
  }
  currentKey = location.hash;
  onRender({ ...parseHash(), scrollTo: goingBack ? scrollMemory.get(currentKey) ?? 0 : 0 });
}

// Ghi vị trí cuộn liên tục vì trình duyệt có thể đổi scrollY trước sự kiện hashchange.
let lastScroll = 0;
export function startRouter(render, settle) {
  onRender = render;
  onSettle = settle;
  history.scrollRestoration = 'manual';
  window.addEventListener('scroll', () => { lastScroll = window.scrollY; }, { passive: true });
  window.addEventListener('hashchange', handleChange);
  handleChange();
}
