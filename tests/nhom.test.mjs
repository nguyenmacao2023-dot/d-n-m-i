// Nhóm tương trợ (#/nhom, #/nhom/:id): kiểm tra 6 chủ đề, quy tắc hợp lệ nhóm/bài/kèo/ghim, lọc, cờ bật/tắt, nối Chia tiền và bộ ba SQL groups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

const { hasFeature } = await import('../js/core/config.js');
const {
  GROUP_CATS, MAX_OWNED_GROUPS, isGroupCat, validateGroup, validateGroupPost,
  validateMeetup, validateGroupPin, filterGroups, groupPinToMapItem, meetupToMapItem, makeDemoGroups,
} = await import('../js/core/nhom.js');

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('cờ nhom: bản thử bật, web chính tạm tắt; đủ đường dẫn, lối vào và bộ ba SQL', () => {
  assert.equal(hasFeature('nhom', 'live'), false);
  assert.equal(hasFeature('nhom', 'staging'), true);
  assert.equal(MAX_OWNED_GROUPS, 2);
  assert.match(read('js/main.js'), /if \(hasFeature\('nhom'\)\) route\('\/nhom', later\('\.\/pages\/nhom\.js', 'groupsPage'\)\);/);
  assert.match(read('js/main.js'), /if \(hasFeature\('nhom'\)\) route\('\/nhom\/:id', later\('\.\/pages\/nhom\.js', 'groupDetailPage'\)\);/);
  assert.match(read('js/pages/feed.js'), /href="#\/nhom" data-groups-tab/);
  assert.match(read('js/pages/functions.js'), /hasFeature\('nhom'\) && tile\(\{ href: '#\/nhom' \}/);
  assert.match(read('js/pages/split.js'), /query\.nguoi/);
  for (const f of ['supabase/proposals/groups.sql', 'supabase/proposals/groups_rollback.sql', 'supabase/proposals/groups_test.sql']) {
    assert.equal(existsSync(new URL(`../${f}`, import.meta.url)), true, f);
  }
  assert.match(read('supabase/tests/run_local.sh'), /db=groups/);
});

test('6 chủ đề nhóm và bộ kiểm tra nhóm/bài viết/kèo hẹn/ghim nhóm', () => {
  assert.equal(GROUP_CATS.length, 6);
  assert.equal(isGroupCat('nhau'), true);
  assert.equal(isGroupCat('khong-co'), false);

  assert.equal(validateGroup({ name: 'ab', category: 'nhau' }).error, 'name');
  assert.equal(validateGroup({ name: 'Hội vui', category: 'la' }).error, 'category');
  const g = validateGroup({ name: '  Hội   nhậu Taipa ', category: 'nhau', area: 'taipa', join_mode: 'approval', description: 'Vui vẻ' });
  assert.equal(g.ok, true);
  assert.equal(g.value.name, 'Hội nhậu Taipa');
  assert.equal(g.value.join_mode, 'approval');

  assert.equal(validateGroupPost('a').error, 'content');
  assert.equal(validateGroupPost('Chào mọi người!').ok, true);

  assert.equal(validateMeetup({ title: 'a', starts_at: '2027-01-10T12:00:00Z' }).error, 'title');
  assert.equal(validateMeetup({ title: 'Đi chơi', starts_at: '' }).error, 'startsAt');
  assert.equal(validateMeetup({ title: 'Đi chơi', starts_at: '2027-01-10T12:00:00Z', max_people: 1 }).error, 'maxPeople');
  assert.equal(validateMeetup({ title: 'Đi chơi', starts_at: '2027-01-10T12:00:00Z', lat: 10.7, lng: 106.7 }).error, 'pin');
  const m = validateMeetup({ title: 'Lai rai tối thứ 7', starts_at: '2027-01-10T12:00:00Z', max_people: 6, lat: 22.1545, lng: 113.5562 });
  assert.equal(m.ok, true);
  assert.equal(m.value.area, 'taipa');
  assert.equal(m.value.max_people, 6);

  assert.equal(validateGroupPin({ title: '', lat: 22.19, lng: 113.54 }).error, 'title');
  assert.equal(validateGroupPin({ title: 'Xa', lat: 10.7, lng: 106.7 }).error, 'pin');
  const gp = validateGroupPin({ title: 'Quán ốc', kind: 'quan-quen', lat: 22.1545, lng: 113.5562 });
  assert.equal(gp.ok, true);
  assert.equal(gp.value.area, 'taipa');
});

test('lọc nhóm theo chủ đề, từ khóa không dấu, nhóm của tôi và chuyển đổi sang map item', () => {
  const demo = makeDemoGroups().map((g, i) => ({ ...g, my_status: i === 0 ? 'active' : null }));
  assert.equal(demo.length, 5);
  assert.equal(filterGroups(demo, { category: 'nhau' }).length, 1);
  assert.equal(filterGroups(demo, { q: 'tam den' }).length, 1);
  assert.equal(filterGroups(demo, { mine: true }).length, 1);

  const pinItem = groupPinToMapItem({ id: 'p1', title: 'Quán quen', kind: 'quan-quen', lat: 22.1545, lng: 113.5562, area: 'taipa' });
  assert.equal(pinItem.id, 'pin:p1');
  assert.equal(pinItem.tone, 'pm-quan-quen');

  const meetupItem = meetupToMapItem({ id: 'm1', title: 'Đi Coloane', lat: 22.1182, lng: 113.5517, is_cancelled: false });
  assert.equal(meetupItem.id, 'meetup:m1');
  assert.equal(meetupToMapItem({ id: 'm2', title: 'Hủy', lat: 22.1182, lng: 113.5517, is_cancelled: true }), null);
  assert.equal(meetupToMapItem({ id: 'm3', title: 'Không ghim', lat: null, lng: null, is_cancelled: false }), null);
});
