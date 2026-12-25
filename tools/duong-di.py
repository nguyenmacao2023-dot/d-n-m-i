"""Dựng assets/data/duong-di.json: mạng đường của Macao cho phần Chỉ đường (js/services/duong-di.js).

Nguồn: Overture Maps, theme transportation (dữ liệu OpenStreetMap, giấy phép ODbL) và ranh giới Macao (theme divisions).
Chạy khi muốn lấy dữ liệu mới, cần Python có pyarrow:  python3 -I tools/duong-di.py [thư mục giữ tệp tải về] [bản Overture]

Giữ đúng luật của nguồn: đường một chiều, chỗ cấm người đi bộ, làn riêng xe buýt, chỗ cấm rẽ, lối riêng tư. Không tự thêm đường nào.
"""
import json, math, os, struct, sys
from collections import Counter, defaultdict

CACHE = sys.argv[1] if len(sys.argv) > 1 else '.'
RELEASE = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'data', 'duong-di.json')
BOX = (113.51, 22.09, 113.62, 22.225)

def fetch(name, path, columns, more=None):
    file = os.path.join(CACHE, name)
    if not os.path.exists(file):
        import pyarrow.compute as pc, pyarrow.dataset as ds
        from pyarrow import fs
        ca = os.environ.get('SSL_CERT_FILE') or '/root/.ccr/ca-bundle.crt'
        s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'), **({'tls_ca_file_path': ca} if os.path.exists(ca) else {}))
        f = (pc.field('bbox', 'xmax') > BOX[0]) & (pc.field('bbox', 'xmin') < BOX[2]) & (pc.field('bbox', 'ymax') > BOX[1]) & (pc.field('bbox', 'ymin') < BOX[3])
        rows = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/{path}/', filesystem=s3, format='parquet').to_table(filter=f & more if more is not None else f, columns=columns).to_pylist()
        for r in rows: r['geometry'] = r['geometry'].hex()
        json.dump(rows, open(file, 'w'), ensure_ascii=False, default=str)
    return json.load(open(file))

def rings(h):  # mọi vòng ngoài của Polygon hoặc MultiPolygon
    b = bytes.fromhex(h); at = 0
    def num():
        nonlocal at
        at += 4; return struct.unpack_from('<I', b, at - 4)[0]
    def polygon():
        nonlocal at
        out = []
        for _ in range(num()):
            n = num(); out.append([struct.unpack_from('<dd', b, at + 16 * i) for i in range(n)]); at += 16 * n
        return out[0]
    def geom():
        nonlocal at
        at += 1; kind = num() % 1000
        return [polygon()] if kind == 3 else [r for _ in range(num()) for r in geom()]
    return geom()

def inside(p, ring):
    x, y = p; hit = False; j = len(ring) - 1
    for i, (xi, yi) in enumerate(ring):
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: hit = not hit
        j = i
    return hit

def line(h):
    b = bytes.fromhex(h); assert b[0] == 1 and struct.unpack_from('<I', b, 1)[0] % 1000 == 2
    return [struct.unpack_from('<dd', b, 9 + 16 * i) for i in range(struct.unpack_from('<I', b, 5)[0])]

KX = 111195 * math.cos(math.radians(22.16)); KY = 111195
def metres(a, b): return math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY)
def length(pts): return sum(metres(a, b) for a, b in zip(pts, pts[1:]))

def simplify(pts, eps):  # Douglas-Peucker, mét
    if len(pts) < 3: return pts
    (ax, ay), (bx, by) = pts[0], pts[-1]; dx, dy = (bx - ax) * KX, (by - ay) * KY; d = math.hypot(dx, dy); far, at = 0, 0
    for i in range(1, len(pts) - 1):
        px, py = (pts[i][0] - ax) * KX, (pts[i][1] - ay) * KY
        h = abs(px * dy - py * dx) / d if d else math.hypot(px, py)
        if h > far: far, at = h, i
    return [pts[0], pts[-1]] if far <= eps else simplify(pts[:at + 1], eps)[:-1] + simplify(pts[at:], eps)

WALK, CAR, CAR_BACK, BUS, BUS_BACK, STEPS = 1, 2, 4, 8, 16, 32
NO_CAR = {'footway', 'steps', 'pedestrian', 'path', 'cycleway', 'bridleway', 'track', 'unknown'}
NO_WALK = {'motorway', 'trunk', 'cycleway', 'bridleway', 'unknown'}
SPEED = {'motorway': 3, 'trunk': 3, 'primary': 2, 'secondary': 2, 'tertiary': 1, 'unclassified': 1}  # 0 là đường nhỏ

def flags(seg, a, b):
    """Ai được đi trên đoạn a..b (tỉ lệ 0..1), theo luật của nguồn. Luật ghi rõ phương tiện đứng trên luật chung; cùng bậc thì luật sau thắng."""
    cls = seg['class']
    inside_part = lambda r: not r['between'] or min(b, r['between'][1]) - max(a, r['between'][0]) > (b - a) / 2
    marks = {f for r in seg.get('road_flags') or [] if inside_part(r) for f in r['values']}
    if marks & {'is_under_construction', 'is_abandoned'}: return 0
    ok = {'foot': [cls not in NO_WALK] * 2, 'car': [cls not in NO_CAR] * 2, 'bus': [cls not in NO_CAR] * 2}
    apply = {'foot': [{'foot'}], 'car': [{'vehicle'}, {'motor_vehicle'}, {'car'}], 'bus': [{'vehicle'}, {'motor_vehicle'}, {'bus'}]}
    rules = [r for r in seg['access_restrictions'] or [] if not (r['when'] or {}).get('vehicle') and not (r['when'] or {}).get('during')
             and inside_part(r)]
    for who, tiers in apply.items():
        for tier in [None, *tiers]:
            for r in rules:
                w = r['when'] or {}; modes = set(w.get('mode') or [])
                if (tier is None) != (not modes) or (tier and not modes & tier): continue
                if who == 'foot' and w.get('heading'): continue  # một chiều chỉ áp cho xe
                private = 'as_private' in (w.get('recognized') or [])
                allow = r['access_type'] != 'denied' and not private
                if private: continue  # "được vào nếu là chủ": giữ lệnh cấm đứng trước nó
                for d, h in enumerate(('forward', 'backward')):
                    if w.get('heading') in (None, h):
                        if allow and who != 'foot' and tier is None and cls in NO_CAR: continue  # "ai cũng vào được" không biến lối đi bộ thành đường ô tô
                        ok[who][d] = allow
    # Cầu vượt, cầu dài, hầm xe chạy: nguồn hay quên ghi cấm người đi bộ, nên chỉ cho đi bộ khi nguồn ghi rõ là được (vỉa hè trên cầu là đường riêng).
    said = any(r['access_type'] != 'denied' and 'foot' in ((r['when'] or {}).get('mode') or []) for r in rules)
    if cls not in NO_CAR and marks & {'is_bridge', 'is_tunnel'} and not said: ok['foot'] = [False, False]
    return (WALK if all(ok['foot']) else 0) | (CAR if ok['car'][0] else 0) | (CAR_BACK if ok['car'][1] else 0) | (BUS if ok['bus'][0] else 0) | (BUS_BACK if ok['bus'][1] else 0) | (STEPS if cls == 'steps' else 0)

segments = fetch('duong-seg.json', 'theme=transportation/type=segment', ['id', 'geometry', 'subtype', 'class', 'subclass', 'names', 'connectors', 'access_restrictions', 'prohibited_transitions', 'road_flags', 'bbox'])
areas = fetch('duong-mo.json', 'theme=divisions/type=division_area', ['id', 'geometry', 'subtype', 'country', 'class', 'names', 'bbox'])
border = [r for a in areas if a['country'] == 'MO' and a['subtype'] in ('country', 'dependency') for r in rings(a['geometry'])]
assert border, 'Không thấy ranh giới Macao'
in_macao = lambda p: any(inside(p, r) for r in border)

edges, turns = [], []     # edges: [nút đầu, nút cuối, cờ, tốc độ, tên, các điểm]
ends = defaultdict(list)  # (đoạn, điểm nối) -> [(cạnh, chiều đi RA khỏi điểm nối: 0 xuôi, 1 ngược)]
place = {}
for seg in segments:
    if seg['subtype'] != 'road' or seg['subclass'] == 'parking_aisle': continue
    pts = line(seg['geometry'])
    if not in_macao(pts[0]) and not in_macao(pts[-1]): continue
    run = [0]
    for a, b in zip(pts, pts[1:]): run.append(run[-1] + metres(a, b))
    total = run[-1]
    if not total: continue
    stops = []
    for c in sorted(seg['connectors'], key=lambda c: c['at']):
        i = min(range(len(pts)), key=lambda k: abs(run[k] - c['at'] * total))
        if stops and stops[-1][1] == i: continue
        stops.append((c['connector_id'], i)); place.setdefault(c['connector_id'], pts[i])
    name = (seg['names'] or {}).get('primary') or ''
    for (c1, i), (c2, j) in zip(stops, stops[1:]):
        f = flags(seg, run[i] / total, run[j] / total)
        if not f & 31: continue
        n = len(edges); edges.append([c1, c2, f, SPEED.get(seg['class'], 0), name, pts[i:j + 1]])
        ends[seg['id'], c1].append((n, 0)); ends[seg['id'], c2].append((n, 1))
for seg in segments:
    for p in seg.get('prohibited_transitions') or []:
        w = p['when'] or {}
        if len(p['sequence']) != 1 or w.get('mode') or w.get('vehicle') or w.get('during'): continue
        c, to = p['sequence'][0]['connector_id'], p['sequence'][0]['segment_id']
        # đi tới c theo chiều w.heading: là cạnh mà nhìn từ c thì đi ra theo chiều ngược lại
        for a, out in ends[seg['id'], c]:
            if out != (1 if w.get('heading') != 'backward' else 0): continue
            for b, go in ends[to, c]:
                if go == (0 if p['final_heading'] != 'backward' else 1): turns.append((a, 1 - out, b, go))

# Lối đi bộ không tên chạy sát một con đường có tên thì mang tên đường đó, để lời chỉ đường đọc được.
grid = defaultdict(list); CELL = 0.0004
def bearing(a, b): return math.atan2((b[0] - a[0]) * KX, (b[1] - a[1]) * KY)
for n, e in enumerate(edges):
    if not e[4] or e[2] & STEPS: continue
    for a, b in zip(e[5], e[5][1:]):
        k = max(1, int(metres(a, b) // 15))
        for i in range(k + 1):
            p = (a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k); grid[int(p[0] / CELL), int(p[1] / CELL)].append((p, bearing(a, b), e[4]))
for e in edges:
    if e[4] or not e[2] & WALK or e[2] & STEPS or length(e[5]) < 12: continue
    vote = Counter(); tried = 0
    for a, b in zip(e[5], e[5][1:]):
        k = max(1, int(metres(a, b) // 15))
        for i in range(k):
            p = (a[0] + (b[0] - a[0]) * (i + .5) / k, a[1] + (b[1] - a[1]) * (i + .5) / k); tried += 1; best = (22, '')
            for x in (-1, 0, 1):
                for y in (-1, 0, 1):
                    for q, h, name in grid.get((int(p[0] / CELL) + x, int(p[1] / CELL) + y), ()):
                        turn = abs((h - bearing(a, b) + math.pi / 2) % math.pi - math.pi / 2)
                        if turn < .45 and metres(p, q) < best[0]: best = (metres(p, q), name)
            if best[1]: vote[best[1]] += 1
    if vote and vote.most_common(1)[0][1] > tried * .6: e[4] = vote.most_common(1)[0][0]

def keep_main(bit_pairs, least):
    """Bỏ những mảnh rời (hành lang, sân riêng không nối ra đường): bám điểm đi vào đó thì không bao giờ tìm được đường."""
    near = defaultdict(list)
    for n, e in enumerate(edges):
        if e[2] & sum(bit_pairs): near[e[0]].append(n); near[e[1]].append(n)
    seen = set()
    for n, e in enumerate(edges):
        if not e[2] & sum(bit_pairs) or n in seen: continue
        group, todo = [], [n]; seen.add(n)
        while todo:
            k = todo.pop(); group.append(k)
            for c in edges[k][:2]:
                for m in near[c]:
                    if m not in seen: seen.add(m); todo.append(m)
        if sum(length(edges[k][5]) for k in group) < least:
            for k in group: edges[k][2] &= ~sum(bit_pairs)
def keep_loop(go, back):
    """Xe chỉ được dùng phần vào được và ra được (thành phần liên thông mạnh lớn nhất và các cụm đủ lớn)."""
    fwd, rev = defaultdict(list), defaultdict(list)
    for n, e in enumerate(edges):
        for bit, a, b in ((go, e[0], e[1]), (back, e[1], e[0])):
            if e[2] & bit: fwd[a].append(b); rev[b].append(a)
    order, seen = [], set()
    for s in list(fwd):
        if s in seen: continue
        seen.add(s); stack = [(s, iter(fwd[s]))]
        while stack:
            v, it = stack[-1]; nxt = next((w for w in it if w not in seen), None)
            if nxt is None: order.append(v); stack.pop()
            else: seen.add(nxt); stack.append((nxt, iter(fwd[nxt])))
    group, size = {}, Counter()
    for s in reversed(order):
        if s in group: continue
        todo = [s]; group[s] = s
        while todo:
            v = todo.pop(); size[s] += 1
            for w in rev[v]:
                if w not in group: group[w] = s; todo.append(w)
    top = size.most_common(1)[0][0]
    for e in edges:
        if group.get(e[0]) != top or group.get(e[1]) != top: e[2] &= ~(go | back)
    return size.most_common(4)
keep_main([WALK], 3000)
print('xe con', keep_loop(CAR, CAR_BACK), 'xe buýt', keep_loop(BUS, BUS_BACK))

# Gộp chuỗi cạnh qua nút chỉ có hai nhánh giống hệt nhau. Nút có lệnh cấm rẽ thì giữ.
alive = {n for n, e in enumerate(edges) if e[2] & 31}
turns = [t for t in turns if t[0] in alive and t[2] in alive]
at = defaultdict(set)
for n in alive:
    for c in edges[n][:2]: at[c].add(n)
hold = {edges[a][1 if d == 0 else 0] for a, d, _, _ in turns}
moved = {}  # cạnh cũ -> (cạnh mới, có đảo chiều không)
flip = lambda f: f & (WALK | STEPS) | (CAR_BACK if f & CAR else 0) | (CAR if f & CAR_BACK else 0) | (BUS_BACK if f & BUS else 0) | (BUS if f & BUS_BACK else 0)
for c in list(at):
    if len(at[c]) != 2 or c in hold: continue
    a, b = at[c]; A, B = edges[a], edges[b]
    if A[0] == A[1] or B[0] == B[1]: continue
    ra, rb = A[1] != c, B[0] != c  # cần đảo để thành ...->c, c->...
    if (flip(A[2]) if ra else A[2], *A[3:5]) != (flip(B[2]) if rb else B[2], *B[3:5]): continue
    pa, pb = (A[5][::-1] if ra else A[5]), (B[5][::-1] if rb else B[5])
    start, end = (A[1] if ra else A[0]), (B[0] if rb else B[1])
    if start == end: continue
    edges.append([start, end, flip(A[2]) if ra else A[2], A[3], A[4], pa + pb[1:]]); n = len(edges) - 1
    moved[a], moved[b] = (n, ra), (n, rb); alive -= {a, b}; alive.add(n)
    at[start].discard(a); at[end].discard(b); at[start].add(n); at[end].add(n); del at[c]
def final(n, d):
    while n in moved: n, r = moved[n]; d = 1 - d if r else d
    return n, d

used = sorted(alive); index = {n: i for i, n in enumerate(used)}
nodes, names = {}, {'': 0}
E5 = lambda p: (round(p[1] * 1e5), round(p[0] * 1e5))
for n in used:
    for c in edges[n][:2]: nodes.setdefault(c, len(nodes))
    names.setdefault(edges[n][4], len(names))
flat = []; last = (0, 0)
for c in nodes: p = E5(place[c]); flat += [p[0] - last[0], p[1] - last[1]]; last = p
lines = []
for n in used:
    a, b, f, speed, name, pts = edges[n]; row = [nodes[a], nodes[b], f | speed << 6, names[name], max(1, round(length(pts)))]
    prev = E5(pts[0])
    for p in simplify(pts, 1.5)[1:-1]: q = E5(p); row += [q[0] - prev[0], q[1] - prev[1]]; prev = q
    lines.append(row)
bans = sorted({(index[a] * 2 + d, index[b] * 2 + e) for (a, d), (b, e) in ((final(t[0], t[1]), final(t[2], t[3])) for t in turns)})
data = {'version': RELEASE[:10], 'nodes': flat, 'names': list(names), 'edges': lines, 'bans': [x for b in bans for x in b]}
with open(OUT, 'w', encoding='utf8') as out: json.dump(data, out, ensure_ascii=False, separators=(',', ':'))
km = lambda bit: round(sum(r[4] for r in lines if r[2] & bit) / 1000)
print(f"{len(nodes)} nút, {len(lines)} cạnh, {len(names) - 1} tên đường, {len(bans)} chỗ cấm rẽ; đi bộ {km(1)} km, ô tô {km(6)} km, xe buýt {km(24)} km; {os.path.getsize(OUT) // 1024} KB")
