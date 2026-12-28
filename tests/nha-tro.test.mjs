// Phòng của một chủ trọ gom theo từng nhà. Chạy: node --test tests/nha-tro.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { housesOf } = await import('../js/services/houses.js');
const room = (id, name, more = {}) => ({ id, category: 'tim-tro', area: 'peninsula', available: true, attributes: {}, place: name ? { name } : null, publishedAt: `2026-12-0${id}T00:00:00Z`, ...more });

test('phòng cùng tên chỗ ở là một nhà; nhà đăng trước đứng trước; tin khác không phải phòng', () => {
  const list = [room(5, 'Iao Hon, tầng 4'), room(4, 'Toi San'), room(3, 'iao hon,  Tầng 4 '), room(2, 'Toi San', { place: { name: 'Toi San', lat: 22.21, lng: 113.54 } }),
    room(1, '', { area: 'taipa' }), room(6, 'Iao Hon, tầng 4', { attributes: { roomKind: 'Cần thuê' } }), room(7, 'Quán', { category: 'am-thuc' })];
  const houses = housesOf(list);
  assert.deepEqual(houses.map((h) => [h.name, h.rooms.map((r) => r.id), h.free]), [['', [1], 1], ['Toi San', [2, 4], 2], ['iao hon,  Tầng 4', [3, 5], 2]]);
  assert.deepEqual([houses[0].area, houses[1].at, houses[0].at], ['taipa', { lat: 22.21, lng: 113.54, near: false }, null]);
});

test('phòng đã thuê không tính là còn trống', () => {
  assert.equal(housesOf([room(1, 'A'), room(2, 'A', { available: false })])[0].free, 1);
});

test('nhà không đặt tên: cách xa nhau là hai nhà, cùng chỗ là một', () => {
  const at = (id, lat) => room(id, '', { place: { lat, lng: 113.55, near: true } });
  const houses = housesOf([at(1, 22.155), at(2, 22.167), at(3, 22.155)]);
  assert.deepEqual(houses.map((h) => [h.rooms.map((r) => r.id), h.at.near]), [[[1, 3], true], [[2], true]]);
});
