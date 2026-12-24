// Nền bản đồ màu pastel, vẽ từ dữ liệu của OpenFreeMap (lược đồ OpenMapTiles, dữ liệu OpenStreetMap). Đổi màu: sửa C.
const C = { land: '#f6f3ec', town: '#f3eee4', water: '#a9dbe8', green: '#cfe8c4', sand: '#f4e8c8', building: '#e9e2d6', road: '#ffffff', big: '#ffe3a3', edge: '#e4dccd', rail: '#d5cfc4', text: '#5d6b78' };
const wide = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const isIn = (...list) => ['in', ['get', 'class'], ['literal', list]];
const above = ['!=', ['get', 'brunnel'], 'tunnel'];
const fill = (id, from, color, filter, more = {}) => ({ id, type: 'fill', source: 'map', 'source-layer': from, ...(filter && { filter }), paint: { 'fill-color': color }, ...more });
const line = (id, from, color, width, filter, more = {}) => ({ id, type: 'line', source: 'map', 'source-layer': from, ...(filter && { filter }), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width }, ...more });
const ROADS = [ // từ nhỏ tới lớn: đường lớn vẽ sau nên nằm trên
  ['minor', C.road, ['minor', 'service', 'track'], [12, 0.4, 14, 1.6, 17, 9, 19, 26], 12],
  ['middle', C.road, ['secondary', 'tertiary'], [11, 0.8, 14, 3.4, 17, 14, 19, 38], 11],
  ['big', C.big, ['primary', 'trunk', 'motorway'], [9, 0.8, 12, 2, 14, 4.4, 17, 17, 19, 44], 0],
];
const thicker = (stops) => stops.map((x, i) => (i % 2 ? x + 1.6 : x));

/** lang: ngôn ngữ của tên đường. */
export const mapStyle = (lang) => ({
  version: 8,
  sources: { map: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': C.land } },
    fill('town', 'landuse', C.town, isIn('residential', 'commercial', 'industrial', 'school', 'hospital')),
    fill('wood', 'landcover', C.green, isIn('wood', 'grass', 'farmland', 'wetland')),
    fill('sand', 'landcover', C.sand, isIn('sand')),
    fill('park', 'park', C.green),
    fill('pitch', 'landuse', C.green, isIn('pitch', 'track', 'cemetery', 'playground')),
    fill('water', 'water', C.water, above),
    line('river', 'waterway', C.water, wide(10, 0.6, 16, 4), above),
    fill('runway', 'aeroway', C.road, ['==', ['geometry-type'], 'Polygon']),
    fill('building', 'building', C.building, null, { minzoom: 14 }),
    line('path', 'transportation', C.road, wide(14, 0.8, 18, 4), isIn('path', 'pedestrian'), { minzoom: 14.5 }),
    ...ROADS.map(([id, , list, width, minzoom]) => line(`${id}-edge`, 'transportation', C.edge, wide(...thicker(width)), ['all', above, isIn(...list)], { minzoom })),
    line('rail', 'transportation', C.rail, wide(12, 0.6, 17, 2.4), ['all', above, isIn('rail', 'transit')]),
    ...ROADS.map(([id, color, list, width, minzoom]) => line(id, 'transportation', color, wide(...width), ['all', above, isIn(...list)], { minzoom })),
    { id: 'street', type: 'symbol', source: 'map', 'source-layer': 'transportation_name', minzoom: 15,
      layout: { 'symbol-placement': 'line', 'text-field': lang === 'zh-CN' ? ['coalesce', ['get', 'name:zh'], ['get', 'name:nonlatin'], ['get', 'name']] : ['coalesce', ['get', 'name:pt'], ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10.5, 18, 13] },
      paint: { 'text-color': C.text, 'text-halo-color': '#fff', 'text-halo-width': 1.4 } },
  ],
});
