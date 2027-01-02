// Nhóm tương trợ (#/nhom, #/nhom/:id): 6 chủ đề, quy tắc kiểm tra dữ liệu, lọc và dữ liệu mẫu cho chế độ Xem thử.
import { fold } from './format.js';
import { AREAS } from './config.js';
import { inMacao } from '../services/bus.js';
import { isPinKind, pinKind, guessArea } from './ban-do-ca-nhan.js';

export const MAX_OWNED_GROUPS = 2;
export const MAX_GROUP_NAME = 60;
export const MAX_GROUP_DESC = 400;
export const MAX_GROUP_POST = 1200;
export const MAX_MEETUP_TITLE = 80;
export const MAX_MEETUP_NOTE = 300;
export const MAX_PLACE_NAME = 80;

export const GROUP_CATS = [
  { id: 'nhau', face: '🍻', tone: 'grp-nhau' },
  { id: 'di-choi', face: '🏝', tone: 'grp-di-choi' },
  { id: 'lam-viec', face: '💼', tone: 'grp-lam-viec' },
  { id: 'ban-be', face: '🤝', tone: 'grp-ban-be' },
  { id: 'o-ghep', face: '🏠', tone: 'grp-o-ghep' },
  { id: 'khac', face: '🆘', tone: 'grp-khac' },
];

const CAT_SET = new Set(GROUP_CATS.map((c) => c.id));
const AREA_SET = new Set(AREAS.map((a) => a.id));

export const isGroupCat = (cat) => CAT_SET.has(cat);
export const groupCat = (cat) => GROUP_CATS.find((c) => c.id === cat) ?? GROUP_CATS[0];

const cleanLine = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanBody = (v, max) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);

/** Kiểm tra biểu mẫu tạo nhóm mới. */
export function validateGroup(input) {
  const name = cleanLine(input?.name, MAX_GROUP_NAME);
  if (name.length < 3) return { ok: false, error: 'name' };
  const category = String(input?.category ?? '');
  if (!CAT_SET.has(category)) return { ok: false, error: 'category' };
  const area = String(input?.area ?? '');
  if (area && !AREA_SET.has(area)) return { ok: false, error: 'area' };
  const joinMode = input?.join_mode === 'approval' || input?.joinMode === 'approval' ? 'approval' : 'open';
  const description = cleanBody(input?.description, MAX_GROUP_DESC);
  return { ok: true, error: '', value: { name, category, area, description, join_mode: joinMode } };
}

/** Kiểm tra bài viết mới trong nhóm. */
export function validateGroupPost(content) {
  const text = cleanBody(content, MAX_GROUP_POST);
  if (text.length < 2) return { ok: false, error: 'content' };
  return { ok: true, error: '', value: text };
}

/** Kiểm tra biểu mẫu tạo kèo hẹn gặp. */
export function validateMeetup(input) {
  const title = cleanLine(input?.title, MAX_MEETUP_TITLE);
  if (title.length < 2) return { ok: false, error: 'title' };
  const rawStart = String(input?.starts_at ?? input?.startsAt ?? '').trim();
  const ms = Date.parse(rawStart);
  if (!rawStart || !Number.isFinite(ms)) return { ok: false, error: 'startsAt' };
  const maxRaw = String(input?.max_people ?? input?.maxPeople ?? '').trim();
  let maxPeople = null;
  if (maxRaw !== '') {
    const n = Number(maxRaw);
    if (!Number.isInteger(n) || n < 2 || n > 100) return { ok: false, error: 'maxPeople' };
    maxPeople = n;
  }
  const hasLat = input?.lat !== undefined && input?.lat !== null && String(input.lat).trim() !== '';
  const hasLng = input?.lng !== undefined && input?.lng !== null && String(input.lng).trim() !== '';
  let lat = null;
  let lng = null;
  let area = AREA_SET.has(input?.area) ? input.area : '';
  if (hasLat || hasLng) {
    lat = Number(input?.lat);
    lng = Number(input?.lng);
    if (!inMacao({ lat, lng })) return { ok: false, error: 'pin' };
    lat = Number(lat.toFixed(6));
    lng = Number(lng.toFixed(6));
    area = area || guessArea(lat, lng);
  }
  return {
    ok: true,
    error: '',
    value: {
      title,
      note: cleanBody(input?.note, MAX_MEETUP_NOTE),
      starts_at: new Date(ms).toISOString(),
      max_people: maxPeople,
      place_name: cleanLine(input?.place_name ?? input?.placeName, MAX_PLACE_NAME),
      lat,
      lng,
      area,
    },
  };
}

/** Kiểm tra một ghim chia sẻ cho nhóm. */
export function validateGroupPin(input) {
  const title = cleanLine(input?.title, 80);
  if (!title) return { ok: false, error: 'title' };
  const lat = Number(input?.lat);
  const lng = Number(input?.lng);
  if (!inMacao({ lat, lng })) return { ok: false, error: 'pin' };
  const kind = isPinKind(input?.kind) ? input.kind : 'luu-y';
  const area = AREA_SET.has(input?.area) ? input.area : guessArea(lat, lng);
  return {
    ok: true,
    error: '',
    value: {
      title,
      kind,
      note: cleanBody(input?.note, 300),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      area,
    },
  };
}

/** Lọc danh sách nhóm theo chủ đề, khu vực, từ khóa không dấu và nhóm của tôi. */
export function filterGroups(groups, { category = '', area = '', q = '', mine = false } = {}) {
  const needle = fold(String(q ?? '').trim());
  return (groups ?? []).filter((g) => {
    if (category && g.category !== category) return false;
    if (area && g.area !== area) return false;
    if (mine && !['active', 'pending'].includes(g.my_status)) return false;
    if (!needle) return true;
    return fold(`${g.name} ${g.description} ${g.area}`).includes(needle);
  });
}

/** Chuyển ghim nhóm sang dạng createMap.show() hiểu được. */
export function groupPinToMapItem(p) {
  const k = pinKind(p.kind);
  return { id: `pin:${p.id}`, itemKind: 'pin', rawId: p.id, name: p.title, kind: p.kind, tone: k.tone, face: k.face, lat: Number(p.lat), lng: Number(p.lng), area: p.area, isLabelled: true };
}

/** Chuyển kèo hẹn có tọa độ sang dạng createMap.show() hiểu được. */
export function meetupToMapItem(m) {
  if (m?.is_cancelled || m?.lat == null || m?.lng == null) return null;
  const k = pinKind('hen-gap');
  return { id: `meetup:${m.id}`, itemKind: 'meetup', rawId: m.id, name: m.title, kind: 'hen-gap', tone: k.tone, face: '🤝', lat: Number(m.lat), lng: Number(m.lng), area: m.area || guessArea(Number(m.lat), Number(m.lng)), isLabelled: true };
}

const daysFromNow = (days, hour = 19) => {
  const d = new Date(Date.now() + days * 86400000);
  d.setUTCHours(hour - 8, 0, 0, 0);
  return d.toISOString();
};

/** 5 nhóm mẫu đầy đủ để chạy thử trên chế độ Xem thử hoặc khi máy chủ chưa chạy groups.sql. */
export function makeDemoGroups() {
  const now = new Date().toISOString();
  return [
    {
      id: 'demo-grp-nhau',
      name: 'Hội nhậu & ăn đêm Taipa',
      category: 'nhau',
      area: 'taipa',
      description: 'Rủ anh em lai rai sau ca, gom quán mở khuya ngon rẻ và chỗ gửi xe dễ tìm.',
      join_mode: 'open',
      owner_id: 'demo-owner-1',
      is_hidden: false,
      created_at: now,
      updated_at: now,
      members: [
        { user_id: 'demo-owner-1', display_name: 'Anh Hùng', avatar_url: null, role: 'owner', status: 'active', joined_at: now },
        { user_id: 'demo-mem-2', display_name: 'Chị Mai', avatar_url: null, role: 'member', status: 'active', joined_at: now },
        { user_id: 'demo-mem-3', display_name: 'Minh Quân', avatar_url: null, role: 'member', status: 'active', joined_at: now },
      ],
      posts: [
        { id: 'demo-gp-1', author_id: 'demo-owner-1', author_name: 'Anh Hùng', author_avatar: null, content: 'Nội quy nhóm: vui vẻ, tôn trọng nhau, không rủ cờ bạc hay cho vay nặng lãi. Cuối tuần mọi người thích quán lẩu hay nướng ạ?', is_pinned: true, created_at: now },
        { id: 'demo-gp-2', author_id: 'demo-mem-2', author_name: 'Chị Mai', author_avatar: null, content: 'Hôm qua mới ghé quán ốc gần phố Quan Dã, giá ổn mà nước chấm hợp khẩu vị Việt lắm!', is_pinned: false, created_at: now },
      ],
      meetups: [
        { id: 'demo-gm-1', creator_id: 'demo-owner-1', creator_name: 'Anh Hùng', title: 'Lai rai tối thứ 7', note: 'Góp chung tại bàn, khoảng 150 MOP/người.', starts_at: daysFromNow(2, 20), max_people: 8, place_name: 'Quán ốc Taipa', lat: 22.1545, lng: 113.5562, area: 'taipa', is_cancelled: false, rsvps: ['demo-owner-1', 'demo-mem-2', 'demo-mem-3'], created_at: now },
      ],
      pins: [
        { id: 'demo-gn-1', shared_by: 'demo-owner-1', shared_by_name: 'Anh Hùng', title: 'Quán ốc mở tới 2h sáng', kind: 'quan-quen', note: 'Gửi xe ở hẻm bên cạnh rất gọn.', lat: 22.1545, lng: 113.5562, area: 'taipa', created_at: now },
        { id: 'demo-gn-2', shared_by: 'demo-mem-2', shared_by_name: 'Chị Mai', title: 'Quán phở khuya bán đảo', kind: 'quan-quen', note: 'Nước dùng thanh, ngồi được nhóm 6 người.', lat: 22.1984, lng: 113.5462, area: 'peninsula', created_at: now },
      ],
    },
    {
      id: 'demo-grp-dichoi',
      name: 'Đi chơi & chụp ảnh cuối tuần',
      category: 'di-choi',
      area: 'coloane',
      description: 'Rủ nhau đi biển Hắc Sa, làng Coloane, uống cà phê và chụp ảnh đẹp.',
      join_mode: 'open',
      owner_id: 'demo-mem-2',
      is_hidden: false,
      created_at: now,
      updated_at: now,
      members: [
        { user_id: 'demo-mem-2', display_name: 'Chị Mai', avatar_url: null, role: 'owner', status: 'active', joined_at: now },
        { user_id: 'demo-mem-3', display_name: 'Minh Quân', avatar_url: null, role: 'member', status: 'active', joined_at: now },
      ],
      posts: [
        { id: 'demo-gp-3', author_id: 'demo-mem-2', author_name: 'Chị Mai', author_avatar: null, content: 'Sáng Chủ nhật trời mát, cả nhóm tính đi dạo làng Coloane và ăn bánh trứng Lord Stow.', is_pinned: false, created_at: now },
      ],
      meetups: [
        { id: 'demo-gm-2', creator_id: 'demo-mem-2', creator_name: 'Chị Mai', title: 'Đi Coloane sáng Chủ nhật', note: 'Hẹn ở bến xe trung tâm rồi đi chung 26A.', starts_at: daysFromNow(3, 9), max_people: 6, place_name: 'Quảng trường Coloane', lat: 22.1182, lng: 113.5517, area: 'coloane', is_cancelled: false, rsvps: ['demo-mem-2', 'demo-mem-3'], created_at: now },
      ],
      pins: [
        { id: 'demo-gn-3', shared_by: 'demo-mem-2', shared_by_name: 'Chị Mai', title: 'Góc chụp biển Coloane vắng', kind: 'luu-y', note: 'Đi lúc 8h sáng nắng đẹp, chưa đông khách.', lat: 22.1191, lng: 113.5504, area: 'coloane', created_at: now },
      ],
    },
    {
      id: 'demo-grp-lamviec',
      name: 'Hỗ trợ ca làm & đi chung xe Cotai',
      category: 'lam-viec',
      area: 'cotai',
      description: 'Hỏi đáp đổi ca, chia sẻ kinh nghiệm giấy tờ và rủ đi chung xe ca đêm.',
      join_mode: 'open',
      owner_id: 'demo-mem-3',
      is_hidden: false,
      created_at: now,
      updated_at: now,
      members: [
        { user_id: 'demo-mem-3', display_name: 'Minh Quân', avatar_url: null, role: 'owner', status: 'active', joined_at: now },
      ],
      posts: [
        { id: 'demo-gp-4', author_id: 'demo-mem-3', author_name: 'Minh Quân', author_avatar: null, content: 'Ca đêm ra cổng B bắt xe MT4 về Bán đảo rất nhanh, mọi người lưu lại trên bản đồ nhóm nha.', is_pinned: true, created_at: now },
      ],
      meetups: [],
      pins: [
        { id: 'demo-gn-4', shared_by: 'demo-mem-3', shared_by_name: 'Minh Quân', title: 'Cổng B bắt xe MT4', kind: 'cho-lam', note: 'Trạm vắng hơn cổng chính khoảng 5 phút đi bộ.', lat: 22.1489, lng: 113.5625, area: 'cotai', created_at: now },
      ],
    },
    {
      id: 'demo-grp-banbe',
      name: 'Đón bạn mới sang Macao',
      category: 'ban-be',
      area: '',
      description: 'Nơi làm quen đồng hương, hỏi đường đi lại, mua sim, mở thẻ điện thoại khi mới qua.',
      join_mode: 'approval',
      owner_id: 'demo-owner-1',
      is_hidden: false,
      created_at: now,
      updated_at: now,
      members: [
        { user_id: 'demo-owner-1', display_name: 'Anh Hùng', avatar_url: null, role: 'owner', status: 'active', joined_at: now },
      ],
      posts: [
        { id: 'demo-gp-5', author_id: 'demo-owner-1', author_name: 'Anh Hùng', author_avatar: null, content: 'Chào mừng các bạn mới! Cần hỏi đường hay đi làm giấy tờ cứ nhắn ở đây nhé.', is_pinned: true, created_at: now },
      ],
      meetups: [],
      pins: [],
    },
    {
      id: 'demo-grp-oghep',
      name: 'Hàng xóm khu Tam Đèn & Bắc khu',
      category: 'o-ghep',
      area: 'peninsula',
      description: 'Ở gần nhau hỗ trợ nhận đồ, báo chỗ chợ rẻ, tìm bạn ở ghép khu vực Bán đảo.',
      join_mode: 'open',
      owner_id: 'demo-mem-2',
      is_hidden: false,
      created_at: now,
      updated_at: now,
      members: [
        { user_id: 'demo-mem-2', display_name: 'Chị Mai', avatar_url: null, role: 'owner', status: 'active', joined_at: now },
      ],
      posts: [
        { id: 'demo-gp-6', author_id: 'demo-mem-2', author_name: 'Chị Mai', author_avatar: null, content: 'Chợ Tam Đèn sáng sớm có rau Việt tươi, đi tầm 8h là đẹp nhất.', is_pinned: false, created_at: now },
      ],
      meetups: [],
      pins: [
        { id: 'demo-gn-5', shared_by: 'demo-mem-2', shared_by_name: 'Chị Mai', title: 'Sạp rau Việt ở Tam Đèn', kind: 'quan-quen', note: 'Có ngò gai, rau răm và chanh tươi.', lat: 22.2016, lng: 113.5485, area: 'peninsula', created_at: now },
      ],
    },
  ];
}

const PIN_CAT_AFFINITY = {
  'quan-quen': ['nhau', 'di-choi'],
  'cho-lam': ['lam-viec'],
  'nha-o': ['o-ghep'],
  'hen-gap': ['ban-be', 'di-choi'],
  'luu-y': ['khac'],
};

/** Chấm điểm độ sôi động của một nhóm và phát hiện nhóm lâu không hoạt động. */
export function scoreGroupActivity(group, now = Date.now()) {
  const updatedMs = Date.parse(group?.updated_at ?? group?.created_at ?? '') || 0;
  const daysIdle = updatedMs ? Math.max(0, (now - updatedMs) / 86400000) : 999;
  const meetups = Math.max(0, Number(group?.meetup_count) || 0);
  const members = Math.max(0, Number(group?.member_count) || 0);
  const pins = Math.max(0, Number(group?.pin_count) || 0);
  const recency = daysIdle <= 3 ? 25 : daysIdle <= 7 ? 18 : daysIdle <= 14 ? 12 : daysIdle <= 30 ? 6 : 0;
  const isDormant = daysIdle > 45 && meetups === 0;
  const raw = recency + Math.min(30, meetups * 12) + Math.min(20, Math.log2(1 + members) * 6) + Math.min(10, pins * 2) - (isDormant ? 25 : 0);
  return { score: Math.round(raw * 10) / 10, isDormant, daysIdle: Math.round(daysIdle * 10) / 10 };
}

/** Gợi ý nhóm phù hợp theo khu vực, ghim cá nhân, chủ đề ưa thích và độ sôi động. */
export function recommendGroups(groups, { area = '', personalPins = [], preferredCats = [], excludeJoined = true, now = Date.now(), limit = 6 } = {}) {
  const pinAreas = new Set();
  const pinCats = new Set();
  for (const p of Array.isArray(personalPins) ? personalPins : []) {
    if (p?.area && AREA_SET.has(p.area)) pinAreas.add(p.area);
    for (const c of PIN_CAT_AFFINITY[p?.kind] ?? []) pinCats.add(c);
  }
  const explicitCats = new Set((preferredCats ?? []).filter((c) => CAT_SET.has(c)));

  return (Array.isArray(groups) ? groups : [])
    .filter((g) => g && !g.is_hidden && (!excludeJoined || !['active', 'pending'].includes(g.my_status)))
    .map((g) => {
      const activity = scoreGroupActivity(g, now);
      let pts = activity.score;
      const reasons = [];
      if (area && g.area === area) { pts += 20; reasons.push('same_area'); }
      else if (g.area && pinAreas.has(g.area)) { pts += 12; reasons.push('same_area'); }
      if (explicitCats.has(g.category)) { pts += 18; reasons.push('matches_pins'); }
      else if (pinCats.has(g.category)) { pts += 12; reasons.push('matches_pins'); }
      if ((Number(g.meetup_count) || 0) > 0) reasons.push('active_meetups');
      if ((Number(g.member_count) || 0) >= 5) reasons.push('popular');
      if (!activity.isDormant && activity.daysIdle <= 7) reasons.push('recent');
      return { ...g, _score: Math.round(pts * 10) / 10, _reasons: [...new Set(reasons)] };
    })
    .sort((a, b) => b._score - a._score || (b.updated_at || '').localeCompare(a.updated_at || ''))
    .slice(0, Math.max(0, limit));
}
