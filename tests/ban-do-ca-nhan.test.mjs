// Bản đồ cá nhân (#/ban-do-cua-toi): kiểm tra lưu ghim trên máy, đồng bộ tài khoản, ảnh ghim, gộp ghim, cờ bật/tắt và bộ ba SQL personal_pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};

const { hasFeature } = await import('../js/core/config.js');
const {
  PIN_KINDS, MAX_LOCAL_PINS, MAX_CLOUD_PINS, DEMO_PINS,
  guessArea, listMyPins, localPinsToMerge, clearLocalPins, normalizeCloudPin,
  getMyPin, findPinBySource, validatePin, saveMyPin, deleteMyPin, filterMyPins, pinToMapItem,
} = await import('../js/core/ban-do-ca-nhan.js');

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('cờ banDoCaNhan và banDoDongBo: bản thử bật, web chính tạm tắt; đủ lối vào và bộ ba SQL', () => {
  assert.equal(hasFeature('banDoCaNhan', 'live'), false);
  assert.equal(hasFeature('banDoCaNhan', 'staging'), true);
  assert.equal(hasFeature('banDoDongBo', 'live'), false);
  assert.equal(hasFeature('banDoDongBo', 'staging'), true);
  assert.match(read('js/main.js'), /if \(hasFeature\('banDoCaNhan'\)\) route\('\/ban-do-cua-toi', later\('\.\/pages\/ban-do-ca-nhan\.js', 'myMapPage'\)\);/);
  assert.match(read('js/ui/map-tabs.js'), /\['mine', '#\/ban-do-cua-toi', 'mt\.mine'\]/);
  assert.match(read('js/pages/functions.js'), /hasFeature\('banDoCaNhan'\) \? \[\['#\/ban-do-cua-toi', 'm-map', 'pm\.title'\]\]/);
  for (const f of ['supabase/proposals/personal_pins.sql', 'supabase/proposals/personal_pins_rollback.sql', 'supabase/proposals/personal_pins_test.sql']) {
    assert.equal(existsSync(new URL(`../${f}`, import.meta.url)), true, f);
  }
  assert.match(read('supabase/tests/run_local.sh'), /db=personal_pins/);
});

test('validatePin kiểm tra tên, tọa độ trong Macao, loại, ngày nhắc và giới hạn 50/200 ghim', () => {
  assert.equal(PIN_KINDS.length, 6);
  assert.equal(MAX_CLOUD_PINS, 200);
  assert.equal(validatePin({ title: '  ', lat: 22.198, lng: 113.546 }).error, 'title');
  assert.equal(validatePin({ title: 'Xa quá', lat: 10.77, lng: 106.7 }).error, 'pin');
  assert.equal(validatePin({ title: 'Loại lạ', lat: 22.198, lng: 113.546, kind: 'khong-co' }).error, 'kind');
  assert.equal(validatePin({ title: 'Ngày sai', lat: 22.198, lng: 113.546, remindOn: '2027-02-30' }).error, 'date');
  assert.equal(validatePin({ title: 'Đầy', lat: 22.198, lng: 113.546 }, { existingCount: MAX_LOCAL_PINS }).error, 'full');
  assert.equal(validatePin({ title: 'Cloud ổn', lat: 22.198, lng: 113.546 }, { existingCount: MAX_LOCAL_PINS, max: MAX_CLOUD_PINS }).ok, true);
  assert.equal(validatePin({ title: 'Cloud đầy', lat: 22.198, lng: 113.546 }, { existingCount: MAX_CLOUD_PINS, max: MAX_CLOUD_PINS }).error, 'full');
  const editAtMax = validatePin({ title: 'Sửa khi đầy', lat: 22.198, lng: 113.546, kind: 'quan-quen', remindOn: '2027-02-28' }, { existingCount: MAX_LOCAL_PINS, isEdit: true });
  assert.equal(editAtMax.ok, true);
  assert.equal(editAtMax.value.kind, 'quan-quen');
  assert.equal(editAtMax.value.remindOn, '2027-02-28');
  assert.equal(editAtMax.value.area, 'peninsula');
});

test('guessArea nhận đúng bốn khu vực chính của Macao', () => {
  assert.equal(guessArea(22.1984, 113.5462), 'peninsula');
  assert.equal(guessArea(22.1592, 113.5535), 'taipa');
  assert.equal(guessArea(22.1489, 113.5625), 'cotai');
  assert.equal(guessArea(22.1225, 113.565), 'coloane');
});

test('thêm, sửa, tìm theo dấu, lọc theo loại, lưu từ địa điểm gốc và xóa ghim', () => {
  mem.clear();
  assert.deepEqual(listMyPins({ demo: false }), []);
  assert.equal(listMyPins({ demo: true }).length, DEMO_PINS.length);
  assert.deepEqual(localPinsToMerge(), [], 'Không bao giờ trả điểm mẫu để gộp lên tài khoản');

  const a = saveMyPin({ title: '  Chỗ dễ kẹt xe  ', kind: 'luu-y', note: '18h hay tắc ở cầu', lat: 22.1592, lng: 113.5535, sourceRef: '#/ban-do/abc' }, { demo: false, now: '2027-01-02T01:00:00.000Z' });
  assert.equal(a.ok, true);
  assert.equal(a.pin.title, 'Chỗ dễ kẹt xe');
  assert.equal(a.pin.area, 'taipa');

  const b = saveMyPin({ title: 'Quán phở ruột', kind: 'quan-quen', note: 'Mở khuya', lat: 22.1984, lng: 113.5462, photo: 'javascript:alert(1)' }, { demo: false, now: '2027-01-02T02:00:00.000Z' });
  assert.equal(b.ok, true);
  assert.equal(b.pin.photo, '', 'Chặn ảnh không phải data URL JPEG');
  assert.equal(listMyPins({ demo: false }).map((p) => p.id)[0], b.pin.id, 'Mới cập nhật đứng trước');
  assert.equal(localPinsToMerge().length, 2);

  assert.equal(findPinBySource('#/ban-do/abc', { demo: false })?.id, a.pin.id);
  assert.equal(findPinBySource('javascript:alert(1)', { demo: false }), null);

  const edited = saveMyPin({ id: a.pin.id, title: 'Đường vòng đỡ tắc', kind: 'cho-lam', note: 'Đi cổng B', lat: 22.1592, lng: 113.5535, remindOn: '2027-03-01', sourceRef: '#/ban-do/abc' }, { demo: false, now: '2027-01-02T03:00:00.000Z' });
  assert.equal(edited.ok, true);
  assert.equal(getMyPin(a.pin.id, { demo: false }).title, 'Đường vòng đỡ tắc');
  assert.equal(listMyPins({ demo: false }).length, 2, 'Sửa không tạo bản trùng');

  const all = listMyPins({ demo: false });
  assert.deepEqual(filterMyPins(all, { kind: 'quan-quen' }).map((p) => p.id), [b.pin.id]);
  assert.deepEqual(filterMyPins(all, { q: 'cong b' }).map((p) => p.id), [a.pin.id]);

  const item = pinToMapItem(edited.pin);
  assert.equal(item.tone, 'pm-cho-lam');
  assert.equal(item.isLabelled, true);

  assert.equal(deleteMyPin(b.pin.id, { demo: false }), true);
  assert.equal(deleteMyPin('khong-ton-tai', { demo: false }), false);
  assert.equal(listMyPins({ demo: false }).length, 1);

  clearLocalPins();
  assert.deepEqual(localPinsToMerge(), []);
});

test('normalizeCloudPin chuẩn hóa bản ghi Supabase và lọc đường dẫn ảnh lạ', () => {
  const uid = '00000000-0000-4000-8000-000000000001';
  const good = normalizeCloudPin({
    id: 'pin-1',
    title: '  Hẻm tắt  ',
    kind: 'luu-y',
    note: 'Đỡ kẹt xe',
    lat: 22.195,
    lng: 113.545,
    area: 'peninsula',
    photo_path: `${uid}/anh-1.jpg`,
    remind_on: '2027-02-01',
    source_ref: '#/ban-do/xyz',
  }, 'https://example.test/signed.jpg');
  assert.equal(good.title, 'Hẻm tắt');
  assert.equal(good.photoPath, `${uid}/anh-1.jpg`);
  assert.equal(good.photo, 'https://example.test/signed.jpg');
  assert.equal(good.remindOn, '2027-02-01');
  assert.equal(good.sourceRef, '#/ban-do/xyz');

  const badPath = normalizeCloudPin({
    id: 'pin-2', title: 'Đường lạ', lat: 22.195, lng: 113.545, photo_path: '../../secret.txt', source_ref: 'javascript:alert(1)',
  });
  assert.equal(badPath.photoPath, '');
  assert.equal(badPath.sourceRef, '');
  assert.equal(normalizeCloudPin({ id: 'bad', title: 'Ngoài Macao', lat: 10.7, lng: 106.7 }), null);
});

test('đủ 50 ghim thì từ chối thêm mới nhưng vẫn cho sửa và xóa', () => {
  mem.clear();
  for (let i = 0; i < MAX_LOCAL_PINS; i += 1) {
    const r = saveMyPin({ title: `Điểm ${i + 1}`, kind: 'khac', lat: 22.19 + i * 0.0001, lng: 113.54 }, { demo: false });
    assert.equal(r.ok, true);
  }
  const extra = saveMyPin({ title: 'Điểm 51', kind: 'khac', lat: 22.195, lng: 113.545 }, { demo: false });
  assert.equal(extra.ok, false);
  assert.equal(extra.error, 'full');
  const first = listMyPins({ demo: false })[0];
  assert.equal(saveMyPin({ ...first, title: 'Đổi tên vẫn được' }, { demo: false }).ok, true);
  assert.equal(deleteMyPin(first.id, { demo: false }), true);
  assert.equal(saveMyPin({ title: 'Điểm mới sau khi xóa', kind: 'khac', lat: 22.195, lng: 113.545 }, { demo: false }).ok, true);
});
