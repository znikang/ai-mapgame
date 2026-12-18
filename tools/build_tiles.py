#!/usr/bin/env python3
"""把 OpenStreetMap + Overture 建築資料切成一公里見方的區塊，給 docs/index.html 分塊載入。
用法: python3 tools/build_tiles.py [輸出資料夾=docs/north] [minlat minlon maxlat maxlon] [原點緯度 原點經度]
每一區（北、中、南、東）各有自己的資料夾與座標原點；原點不給就用北區的 25.0, 121.6。
輸入一律從 info/ 找：
  - 道路等：info/*.osm.pbf（有的話優先，需要 bbox），否則 info/*.osm（範圍取各檔 bounds 的聯集）
  - 建築：info/overture_<輸出資料夾的名字>.geojson；沒有的話取 info/overture_*.geojson 中最大的一個；再沒有就用 OSM 自己的建築
座標：以 (LAT0, LON0) 為原點，x 向東、z 向南，1 單位 = 10 公尺；區塊邊長 100 單位。
資料 (c) OpenStreetMap contributors (ODbL)；Overture Maps Foundation（含 CC-BY 4.0 的東亞建築資料集）。"""
import json, math, random, sys, collections, os, re, html, glob, time, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INFO = os.path.join(ROOT, 'info')
OUT = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else 'docs/north')
BBOX = [float(v) for v in sys.argv[2:6]] if len(sys.argv) >= 6 else None
LAT0, LON0, S, TS = 25.0, 121.6, 0.1, 100.0
if len(sys.argv) >= 8: LAT0, LON0 = float(sys.argv[6]), float(sys.argv[7])
KX = 111320 * math.cos(math.radians(LAT0)) * S; KZ = 110574 * S
T0 = time.time()
def log(*a): print('[%6.1fs]' % (time.time() - T0), *a, flush=True)
def P(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KZ)
def q(v): return int(round(v * 100))
def tile_of(x, z): return (int(math.floor(x / TS)), int(math.floor(z / TS)))
def area(pts):
    a = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i]; x2, z2 = pts[(i + 1) % len(pts)]
        a += x1 * z2 - x2 * z1
    return abs(a) / 2
def centroid(pts): return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
def span(pts):
    xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
    return max(max(xs) - min(xs), max(zs) - min(zs))
def pip(p, poly):
    x, z = p; c = False; n = len(poly)
    for i in range(n):
        x1, z1 = poly[i]; x2, z2 = poly[(i + 1) % n]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c = not c
    return c
def num(s, default=None):
    try: return float(str(s).replace('m', '').split(';')[0].strip())
    except Exception: return default
def simplify(pts, tol):
    """Douglas-Peucker，遠景用的線條不需要每個彎都保留。"""
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, az = pts[a]; bx, bz = pts[b]; dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz)
        best, bi = 0.0, -1
        for i in range(a + 1, b):
            # 封閉環的頭尾是同一點，這時改用到該點的距離
            d = abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L if L > 1e-6 else math.hypot(pts[i][0] - ax, pts[i][1] - az)
            if d > best: best, bi = d, i
        if best > tol: keep[bi] = True; stack.append((a, bi)); stack.append((bi, b))
    return [p for p, k in zip(pts, keep) if k]

# ---------------------------------------------------------------- 讀取 OSM
NODE = re.compile(r'<node id="(-?\d+)".*? lat="([-\d.]+)" lon="([-\d.]+)"')
TAG = re.compile(r'<tag k="([^"]*)" v="([^"]*)"')
MEM = re.compile(r'<member type="(\w+)" ref="(-?\d+)" role="([^"]*)"')
BND = re.compile(r'<bounds minlat="([-\d.]+)" minlon="([-\d.]+)" maxlat="([-\d.]+)" maxlon="([-\d.]+)"')
AREA_KEYS = ('building', 'natural', 'leisure', 'landuse', 'aeroway')

def keep_node(t):
    return bool(t.get('name')) and (t.get('railway') in ('station', 'halt') or 'station' in t or
                                    t.get('place') in ('city', 'town', 'suburb', 'village', 'quarter', 'neighbourhood'))

def load_osm_xml(path, nodes, ways, rels, named, rects):
    cur = None
    with open(path, encoding='utf-8') as f:
        for line in f:
            s = line.lstrip()
            if s.startswith('<node'):
                m = NODE.match(s)
                if not m: continue
                nid = int(m.group(1)); nodes[nid] = (float(m.group(2)), float(m.group(3)))
                cur = None if s.rstrip().endswith('/>') else ['n', nid, None, {}]
            elif s.startswith('<nd'):
                if cur and cur[0] == 'w': cur[2].append(int(s.split('"')[1]))
            elif s.startswith('<tag'):
                m = TAG.match(s)
                if m and cur: cur[3][m.group(1)] = html.unescape(m.group(2))
            elif s.startswith('<member'):
                m = MEM.match(s)
                if m and cur and cur[0] == 'r': cur[2].append((m.group(1), int(m.group(2)), m.group(3)))
            elif s.startswith('<way'):
                cur = None if s.rstrip().endswith('/>') else ['w', int(s.split('"')[1]), [], {}]
            elif s.startswith('<relation'):
                cur = None if s.rstrip().endswith('/>') else ['r', int(s.split('"')[1]), [], {}]
            elif s.startswith('</node'):
                if cur and keep_node(cur[3]): named[cur[1]] = cur[3]
                cur = None
            elif s.startswith('</way'):
                if cur: ways[cur[1]] = (cur[2], cur[3])
                cur = None
            elif s.startswith('</relation'):
                if cur: rels[cur[1]] = (cur[2], cur[3])
                cur = None
            elif s.startswith('<bounds'):
                m = BND.match(s)
                if m: rects.append([float(v) for v in m.groups()])

def rings_of(member_ways, ways):
    segs = [list(ways[w][0]) for w in member_ways if w in ways and len(ways[w][0]) > 1]
    out = []
    while segs:
        ring = segs.pop(); changed = True
        while ring[0] != ring[-1] and changed:
            changed = False
            for i, sg in enumerate(segs):
                if sg[0] == ring[-1]: ring += sg[1:]
                elif sg[-1] == ring[-1]: ring += sg[-2::-1]
                elif sg[-1] == ring[0]: ring = sg[:-1] + ring
                elif sg[0] == ring[0]: ring = sg[:0:-1] + ring
                else: continue
                segs.pop(i); changed = True; break
        if ring[0] == ring[-1] and len(ring) > 3: out.append(ring)
    return out

def elements_from_xml(files):
    """回傳 (elements, 涵蓋矩形)。element: ('node', (lat,lon), tags) 或 ('way', [(lat,lon)...], tags)。"""
    nodes = {}; ways = {}; rels = {}; named = {}; rects = []
    for fp in files:
        load_osm_xml(fp, nodes, ways, rels, named, rects)
        log('loaded', os.path.basename(fp), 'nodes', len(nodes), 'ways', len(ways))
    els = [('node', nodes[n], t) for n, t in named.items()]
    for wid, (refs, t) in ways.items():
        if t and len(refs) > 1 and all(r in nodes for r in refs): els.append(('way', [nodes[r] for r in refs], t))
    for rid, (mem, t) in rels.items():
        if t.get('type') != 'multipolygon' or not any(k in t for k in AREA_KEYS): continue
        outers = [ref for ty, ref, role in mem if ty == 'way' and role in ('outer', '') and ref in ways and not any(k in ways[ref][1] for k in AREA_KEYS)]
        for ring in rings_of(outers, ways):
            if all(r in nodes for r in ring): els.append(('way', [nodes[r] for r in ring], t))
    return els, rects

def elements_from_pbf(path, bbox):
    """用 pyosmium 讀 .osm.pbf，只留 bbox 內的東西；多邊形關聯由 osmium 組好。"""
    import osmium
    minlat, minlon, maxlat, maxlon = bbox
    els = []
    WKEYS = ('highway', 'railway', 'waterway', 'aeroway')
    class H(osmium.SimpleHandler):
        def node(self, n):
            if n.tags and minlat <= n.location.lat <= maxlat and minlon <= n.location.lon <= maxlon:
                t = {x.k: x.v for x in n.tags}
                if keep_node(t): els.append(('node', (n.location.lat, n.location.lon), t))
        def way(self, w):
            if not (any(k in w.tags for k in WKEYS) or w.tags.get('natural') == 'coastline'): return
            try: pts = [(n.lat, n.lon) for n in w.nodes]
            except Exception: return
            if len(pts) > 1 and any(minlat <= a <= maxlat and minlon <= b <= maxlon for a, b in pts):
                els.append(('way', pts, {x.k: x.v for x in w.tags}))
        def area(self, a):
            if not any(k in a.tags for k in AREA_KEYS) or (SKIP_OSM_BUILDINGS and 'building' in a.tags): return
            t = {x.k: x.v for x in a.tags}
            try:
                for outer in a.outer_rings():
                    pts = [(n.lat, n.lon) for n in outer]
                    if len(pts) > 3 and any(minlat <= x <= maxlat and minlon <= y <= maxlon for x, y in pts): els.append(('way', pts, t))
            except Exception: return
    try:
        H().apply_file(path, locations=True, idx='flex_mem', filters=[osmium.filter.EmptyTagFilter()])
    except TypeError:
        H().apply_file(path, locations=True, idx='flex_mem')
    return els, [bbox]

SKIP_OSM_BUILDINGS = any(os.path.getsize(f) > 1000 for f in glob.glob(os.path.join(INFO, 'overture_*.geojson')))
pbfs = sorted(glob.glob(os.path.join(INFO, '*.osm.pbf')) + glob.glob(os.path.join(ROOT, '*.osm.pbf')))
# 設定環境變數 TT_CACHE=<檔案> 可以把讀好的 pbf 內容暫存起來，重跑時省掉最慢的一步
CACHE = os.environ.get('TT_CACHE')
if pbfs:
    if BBOX is None: sys.exit('讀 .osm.pbf 需要指定範圍：minlat minlon maxlat maxlon')
    import pickle
    if CACHE and os.path.exists(CACHE):
        log('using cache', CACHE)
        els, rects_ll = pickle.load(open(CACHE, 'rb'))
    else:
        log('reading', os.path.basename(pbfs[0]))
        els, rects_ll = elements_from_pbf(pbfs[0], BBOX)
        if CACHE:
            pickle.dump((els, rects_ll), open(CACHE, 'wb'), protocol=4)
            log('cache written')
            if os.environ.get('TT_CACHE_ONLY'): sys.exit(0)
else:
    els, rects_ll = elements_from_xml(sorted(glob.glob(os.path.join(INFO, '*.osm'))))
if BBOX: rects_ll = [BBOX]
log('elements', len(els), 'coverage rects', len(rects_ll))
rects = []
for a, b, c, d in rects_ll:
    x0, z1 = P(a, b); x1, z0 = P(c, d)
    rects.append((x0, z0, x1, z1))
MARG = 0.5
def inside(p):
    for x0, z0, x1, z1 in rects:
        if x0 - MARG <= p[0] <= x1 + MARG and z0 - MARG <= p[1] <= z1 + MARG: return True
    return False
def runs_inside(pts):
    run = []; runs = []
    for p in pts:
        if inside(p): run.append(p)
        else:
            if len(run) > 1: runs.append(run)
            run = []
    if len(run) > 1: runs.append(run)
    return runs
def split_tiles(pts):
    runs = []; cur = None; curt = None
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        t = tile_of((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if t != curt:
            if cur: runs.append((curt, cur))
            cur = [a]; curt = t
        cur.append(b)
    if cur: runs.append((curt, cur))
    return runs

CLS = {'motorway': (0, 14), 'trunk': (0, 14), 'primary': (0, 14), 'secondary': (1, 11), 'tertiary': (2, 9),
       'motorway_link': (3, 6), 'trunk_link': (3, 6), 'primary_link': (3, 6), 'secondary_link': (3, 6), 'tertiary_link': (3, 6),
       'residential': (3, 6.5), 'unclassified': (3, 6.5), 'living_street': (3, 5), 'busway': (3, 4), 'service': (4, 3.5),
       'pedestrian': (5, 5), 'footway': (6, 1.8), 'path': (6, 1.8), 'cycleway': (6, 1.8), 'steps': (6, 1.8)}
WATERWAY = {'river': 9.0, 'canal': 1.5, 'stream': 0.6, 'drain': 0.4, 'ditch': 0.3}
PLACE_RANK = {'city': 0, 'town': 1, 'suburb': 1, 'village': 2, 'quarter': 3, 'neighbourhood': 3}
BIG = 150.0  # 跨度超過這個的面（河、山林、大水域）放進總覽層，永遠顯示

tiles = collections.defaultdict(lambda: {'r': [], 'b': [], 'g': [], 'w': [], 'rv': [], 't': [], 'n': []})
ov = {'r': [], 'w': [], 'g': [], 'rv': [], 'rl': [], 'lm': [], 'st': [], 'pl': [], 'land': []}
coast = []
names = collections.defaultdict(dict)       # tile -> name -> (長度, 中段線段)
tile_roads = collections.defaultdict(list)  # tile -> [(pts, w)]，行道樹避讓用
park_polys = []; osm_buildings = []; seen_st = set(); seen_pl = set(); dedup = set()
r1 = lambda pts: [round(v, 1) for p in pts for v in p]
for kind, geo, t in els:
    if kind == 'node':
        p = P(*geo)
        if not inside(p): continue
        nm = t['name']
        if t.get('railway') in ('station', 'halt') or 'station' in t:
            if nm in seen_st: continue
            seen_st.add(nm)
            ov['st'].append([nm, round(p[0], 1), round(p[1], 1), 1 if (t.get('station') == 'subway' or t.get('subway') == 'yes') else 0])
        elif nm not in seen_pl:
            seen_pl.add(nm)
            ov['pl'].append([nm, round(p[0], 1), round(p[1], 1), PLACE_RANK[t['place']]])
        continue
    if t.get('natural') == 'coastline':
        coast.append(geo)
        continue
    pts = [P(a, b) for a, b in geo]
    layer = int(num(t.get('layer'), 0) or 0)
    if t.get('aeroway') in ('runway', 'taxiway', 'taxilane') and 'highway' not in t:
        # 機場的跑道與滑行道：當成第 7 級的路面（不種行道樹、不立路燈）。跑道另外放進遠景，拉遠也看得到
        if t.get('area') == 'yes' or layer < 0 or (len(pts) > 3 and pts[0] == pts[-1] and t['aeroway'] == 'runway'): continue
        rwy = t['aeroway'] == 'runway'
        w = (num(t.get('width')) or (60 if rwy else 23 if t['aeroway'] == 'taxiway' else 12)) * S
        w = min(max(w, 0.8), 8.0)
        for run in runs_inside(pts):
            key = (7, 0, q(run[0][0]), q(run[0][1]), q(run[-1][0]), q(run[-1][1]), len(run))
            if key in dedup: continue
            dedup.add(key)
            if rwy: ov['r'].append([0, round(w, 2), r1(simplify(run, 0.15))])
            for tk, seg in split_tiles(run):
                ox, oz = tk[0] * TS, tk[1] * TS
                tiles[tk]['r'].append([7, q(w), 0, [q(v) for p in seg for v in (p[0] - ox, p[1] - oz)]])
    elif 'aeroway' in t and 'highway' not in t and t.get('aeroway') != 'apron':
        continue
    elif 'highway' in t:
        hw = t['highway']
        if hw not in CLS or t.get('tunnel') == 'yes' or layer < 0 or t.get('indoor') == 'yes' or t.get('area') == 'yes': continue
        k, w = CLS[hw]
        ln = num(t.get('lanes'))
        if ln and k <= 3: w = min(ln * 3.2 + 1.5, 30)
        w *= S
        lev = max(layer, 1) if (t.get('bridge') in ('yes', 'viaduct') or layer > 0) else 0
        ow = t.get('oneway') == 'yes'
        for run in runs_inside(pts):
            key = (k, lev, q(run[0][0]), q(run[0][1]), q(run[-1][0]), q(run[-1][1]), len(run))
            if key in dedup: continue
            dedup.add(key)
            if k <= 1: ov['r'].append([k, round(w, 2), r1(simplify(run, 0.15))])
            for tk, seg in split_tiles(run):
                ox, oz = tk[0] * TS, tk[1] * TS
                tiles[tk]['r'].append([k, q(w), lev, [q(v) for p in seg for v in (p[0] - ox, p[1] - oz)]])
                if lev == 0 and k <= 5: tile_roads[tk].append((seg, w, k, ow))
                nm = t.get('name')
                if nm and k <= 2 and lev == 0 and len(seg) > 1:
                    L = sum(math.dist(seg[i], seg[i + 1]) for i in range(len(seg) - 1))
                    if L > names[tk].get(nm, (0,))[0]:
                        m = min(len(seg) // 2, len(seg) - 2)
                        names[tk][nm] = (L, [q(seg[m][0] - ox), q(seg[m][1] - oz), q(seg[m + 1][0] - ox), q(seg[m + 1][1] - oz)])
    elif 'railway' in t:
        if t['railway'] in ('subway', 'rail', 'light_rail', 'narrow_gauge') and t.get('tunnel') != 'yes' and layer >= 0 and t.get('service') is None:
            for run in runs_inside(pts):
                ov['rl'].append([max(layer, 1) if (layer > 0 or t.get('bridge')) else 0, r1(simplify(run, 0.1))])
    elif 'waterway' in t:
        if t['waterway'] in WATERWAY and t.get('tunnel') not in ('yes', 'culvert') and layer >= 0:
            w = WATERWAY[t['waterway']]
            for run in runs_inside(pts):
                if w >= 1: ov['rv'].append([w, r1(simplify(run, 0.2))])
                else:
                    for tk, seg in split_tiles(run):
                        ox, oz = tk[0] * TS, tk[1] * TS
                        tiles[tk]['rv'].append([q(w), [q(v) for p in seg for v in (p[0] - ox, p[1] - oz)]])
    else:
        if pts[0] != pts[-1]: continue
        pts = pts[:-1]
        if len(pts) < 3: continue
        c = centroid(pts)
        if 'building' in t:
            if layer < 0 or t.get('location') == 'underground' or not inside(c): continue
            h = num(t.get('height')) or (num(t.get('building:levels')) or 0) * 3.2
            osm_buildings.append((pts, h or None, None))
            continue
        if t.get('natural') == 'water' or t.get('landuse') in ('reservoir', 'basin'): ty = -1
        else:
            ty = {'park': 0, 'garden': 0, 'pitch': 3}.get(t.get('leisure'), {'grass': 1, 'forest': 2, 'recreation_ground': 0, 'meadow': 1}.get(
                t.get('landuse'), {'wood': 2, 'scrub': 2, 'grassland': 1}.get(t.get('natural'), -2)))
            # 4：停機坪這類鋪面；5：鐵路用地、工地（不然車站周圍會是一大片空白）
            if ty == -2: ty = 4 if t.get('aeroway') == 'apron' else 5 if t.get('landuse') in ('railway', 'construction', 'brownfield') else -2
            if ty == -2: continue
        big = span(pts) > BIG
        if not big and not inside(c): continue
        # 跨區塊的水面（湖、埤塘）也放總覽層：區塊只畫自己範圍內的部分，放在中心所在的區塊會被切掉一大塊（例如高雄蓮池潭）
        cross = ty == -1 and not big and len({tile_of(*p) for p in pts}) > 1
        if big or cross:
            sp = simplify(pts + [pts[0]], 0.8 if big else 0.15)[:-1]
            if len(sp) >= 3: (ov['w'] if ty == -1 else ov['g']).append(r1(sp) if ty == -1 else [ty, r1(sp)])
        else:
            tk = tile_of(*c); ox, oz = tk[0] * TS, tk[1] * TS
            flat = [q(v) for p in pts for v in (p[0] - ox, p[1] - oz)]
            if ty == -1: tiles[tk]['w'].append(flat)
            else:
                tiles[tk]['g'].append([ty, flat])
                if ty in (0, 2): park_polys.append((ty, pts))
del els, dedup
log('osm parsed: tiles', len(tiles), 'overview roads', len(ov['r']), 'stations', len(ov['st']), 'places', len(ov['pl']))

# ---------------------------------------------------------------- 建築
# 地標：先用名稱找，找不到再取座標附近最大的一棟。檢視器會用專屬造型取代它。
SPECIAL = [
    ('t101', ['台北101', '臺北101', 'Taipei 101'], 25.0340, 121.5645, True),
    ('shinkong', ['新光人壽', '新光摩天', '新光三越台北站前'], 25.0462, 121.5150, True),
    ('cks', ['中正紀念堂'], 25.0347, 121.5218, True),
    ('grand', ['圓山大飯店', '圓山飯店'], 25.0786, 121.5263, True),
    ('station', ['台北車站', '臺北車站', '台北火車站'], 25.0478, 121.5170, True),
    ('dome', ['大巨蛋'], 25.0437, 121.5598, True),
    ('sys', ['國父紀念館'], 25.0400, 121.5603, True),
    ('wheel', ['美麗華'], 25.0835, 121.5573, False),   # 摩天輪加在原建築上，不取代
]
if BBOX: SPECIAL = [sp for sp in SPECIAL if BBOX[0] <= sp[2] <= BBOX[2] and BBOX[1] <= sp[3] <= BBOX[3]]   # 這些地標都在北區
SP_XY = [P(lat, lon) for _, _, lat, lon, _ in SPECIAL]
def near_special(p): return any(abs(p[0] - x) < 25 and abs(p[1] - z) < 25 for x, z in SP_XY)
ovt = [f for f in glob.glob(os.path.join(INFO, 'overture_*.geojson')) if os.path.getsize(f) > 1000]
blds = []  # (pts, known_h, seed, 用途分類)
# 用途分類：0 不明、1 住宅、2 商辦、3 工業、4 宗教、5 學校、6 公共、7 棚架
SUBTYPE = {'residential': 1, 'commercial': 2, 'industrial': 3, 'religious': 4, 'education': 5, 'civic': 6, 'medical': 6,
           'transportation': 6, 'entertainment': 6, 'service': 6, 'military': 6, 'agricultural': 3, 'outbuilding': 7}
CLASS = {'roof': 7, 'shelter': 7, 'carport': 7, 'shed': 7, 'greenhouse': 7, 'office': 2, 'hotel': 2, 'retail': 2, 'commercial': 2,
         'temple': 4, 'shrine': 4, 'church': 4, 'school': 5, 'university': 5, 'kindergarten': 5, 'hospital': 6}
if ovt:
    own = os.path.join(INFO, 'overture_%s.geojson' % os.path.basename(OUT.rstrip('/')))
    src = own if os.path.exists(own) else max(ovt, key=os.path.getsize)
    log('buildings from', os.path.basename(src))
    with open(src, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line.startswith('{"id"'): continue
            line = line.rstrip(',')
            if line.endswith(']}') and not line.endswith('}}'): line = line[:-2]
            elif line.endswith('}}]}'): line = line[:-2]
            try: ft = json.loads(line)
            except Exception: continue
            pr = ft['properties']; g = ft['geometry']
            if pr.get('is_underground'): continue
            polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
            h = pr.get('height') or ((pr.get('num_floors') or 0) * 3.2) or None
            for poly in polys:
                ring = poly[0]
                if len(ring) < 4: continue
                if not inside(P(ring[0][1], ring[0][0])): continue
                pts_ = [P(c[1], c[0]) for c in ring[:-1]]
                nm_ = ((pr.get('names') or {}).get('primary') or '') if near_special(pts_[0]) else None
                blds.append((pts_, h, zlib.crc32(ft['id'].encode()), CLASS.get(pr.get('class'), SUBTYPE.get(pr.get('subtype'), 0)), nm_))
else:
    log('no Overture file, using OSM buildings')
    for pts, h, _ in osm_buildings: blds.append((pts, h, zlib.crc32(repr(pts[0]).encode()), 0, None))
del osm_buildings
log('buildings read', len(blds))

known = collections.defaultdict(list)
prepared = []
for pts, h, seed, cls, bname in blds:
    # 去掉重複點
    cl = [pts[0]]
    for p in pts[1:]:
        if abs(p[0] - cl[-1][0]) > 0.005 or abs(p[1] - cl[-1][1]) > 0.005: cl.append(p)
    if len(cl) < 3: continue
    a = area(cl) / (S * S)
    if a < 8: continue
    c = centroid(cl); tk = tile_of(*c)
    if h: known[tk].append(h)
    prepared.append((tk, cl, a, h, seed, cls, bname, c))
del blds
ov['sp'] = []; skip = set()
for (key, kws, lat, lon, replace), (sx, sz) in zip(SPECIAL, SP_XY):
    best = None
    for i, (tk, cl, a, h, seed, cls, bname, c) in enumerate(prepared):
        if bname is None: continue
        d = math.hypot(c[0] - sx, c[1] - sz)
        if d > 20: continue
        named = any(k in bname for k in kws)
        if not named and d > 7: continue
        score = (1 if named else 0, a)
        if best is None or score > best[0]: best = (score, i, d, bname, named)
    if best:
        i = best[1]; tk, cl, a, h, seed, cls, bname, c = prepared[i]
        ov['sp'].append([key, round((h or 0) * S, 2), [round(v, 2) for p in cl for v in p]])
        if replace: skip.add(i)
        log('landmark', key, '<-', repr(bname), 'named' if best[4] else 'by position', 'dist %.0fm' % (best[2] * 10), 'area %.0fm2' % a)
    else:
        log('landmark', key, 'NOT FOUND')
n_est = 0; n_lm = 0
for bi, (tk, cl, a, h, seed, cls, bname, c) in enumerate(prepared):
    if bi in skip: continue
    if not h:
        n_est += 1
        rng = random.Random(seed)
        if a < 40: fl = 1
        elif a < 120: fl = rng.choice([2, 3, 3, 4, 4, 5])
        elif a < 400: fl = rng.choice([4, 5, 5, 6, 7, 7, 8])
        elif a < 1500: fl = rng.choice([5, 6, 7, 8, 10, 12])
        else: fl = rng.choice([3, 4, 5, 6, 8])
        h = fl * 3.2
        kn = known.get(tk)
        if a >= 40 and kn and len(kn) >= 8:
            med = sorted(kn)[len(kn) // 2]
            h = 0.5 * h + 0.5 * med * rng.uniform(0.7, 1.2)
    h = max(3.0, min(h, 520.0))
    ox, oz = tk[0] * TS, tk[1] * TS
    code = seed % 64 + 64 * cls
    tiles[tk]['b'].append([q(h * S), code, [q(v) for p in cl for v in (p[0] - ox, p[1] - oz)]])
    if h >= 50 or a >= 4000:
        n_lm += 1
        ov['lm'].append([round(h * S, 2), code, [round(v, 2) for p in cl for v in p]])
log('buildings placed', len(prepared), 'height estimated', n_est, 'landmarks', n_lm)
del prepared

# ---------------------------------------------------------------- 樹
def tile_tree_filter(tk):
    """回傳判斷某點是否落在該區塊道路上的函式（只在需要時建立小格網）。"""
    G = 4.0; grid = collections.defaultdict(list)
    for seg, w, k, ow in tile_roads.get(tk, ()):
        m = w / 2 + 0.25
        for i in range(len(seg) - 1):
            a, b = seg[i], seg[i + 1]
            x0, x1 = sorted((a[0], b[0])); z0, z1 = sorted((a[1], b[1]))
            for cx in range(int((x0 - m) // G), int((x1 + m) // G) + 1):
                for cz in range(int((z0 - m) // G), int((z1 + m) // G) + 1):
                    grid[(cx, cz)].append((a, b, m))
    def on_road(p):
        for a, b, m in grid.get((int(p[0] // G), int(p[1] // G)), ()):
            dx, dz = b[0] - a[0], b[1] - a[1]; L2 = dx * dx + dz * dz
            t = 0 if L2 == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2))
            if math.dist(p, (a[0] + dx * t, a[1] + dz * t)) < m: return True
        return False
    return on_road
random.seed(7)
filters = {}
def add_tree(p, s):
    tk = tile_of(*p)
    if tk not in tiles or len(tiles[tk]['b']) < 60 or len(tiles[tk]['t']) >= 1500 * 3: return  # 只在有建築的區塊種樹，山區不種
    if tk not in filters: filters[tk] = tile_tree_filter(tk)
    if filters[tk](p): return
    tiles[tk]['t'] += [q(p[0] - tk[0] * TS), q(p[1] - tk[1] * TS), int(s * 100)]
for ty, poly in park_polys:
    n = min(int(area(poly) / (S * S) / (230.0 if ty == 0 else 110.0)), 1200)
    xs = [p[0] for p in poly]; zs = [p[1] for p in poly]; tries = 0
    while n > 0 and tries < 6000:
        tries += 1
        p = (random.uniform(min(xs), max(xs)), random.uniform(min(zs), max(zs)))
        if pip(p, poly): add_tree(p, random.uniform(0.8, 1.5)); n -= 1
for tk in list(tile_roads):
    for seg, w, k, ow in tile_roads[tk]:
        if k > 1: continue
        acc = random.uniform(0, 2.2)
        for i in range(len(seg) - 1):
            a, b = seg[i], seg[i + 1]; L = math.dist(a, b)
            if L == 0: continue
            dx, dz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            while acc < L:
                for side in ((1,) if ow else (1, -1)):
                    off = (w / 2 + 0.22) * side
                    add_tree((a[0] + dx * acc - dz * off, a[1] + dz * acc + dx * off), random.uniform(0.7, 1.0))
                acc += 2.2
            acc -= L
filters.clear()
log('trees', sum(len(t['t']) // 3 for t in tiles.values()))

# ---------------------------------------------------------------- 海岸線 -> 陸地多邊形
def build_land(coast, bbox):
    """OSM 海岸線的方向是「陸地在左手邊」。把線段接成鏈，封閉的是島；
    跨出範圍的主海岸線則沿著外框逆時針（地圖上北朝上）繞回起點，圍出陸地。"""
    key = lambda c: (round(c[0], 7), round(c[1], 7))
    starts = {}
    for w in coast: starts.setdefault(key(w[0]), []).append(w)
    used = set(); chains = []
    ends = {key(w[-1]) for w in coast}
    order = [w for w in coast if key(w[0]) not in ends] + coast
    for w in order:
        if id(w) in used: continue
        chain = list(w); used.add(id(w))
        while True:
            nxt = [x for x in starts.get(key(chain[-1]), []) if id(x) not in used]
            if not nxt or key(chain[-1]) == key(chain[0]): break
            used.add(id(nxt[0])); chain += nxt[0][1:]
        chains.append(chain)
    lats = [c[0] for ch in chains for c in ch]; lons = [c[1] for ch in chains for c in ch]
    S_, W_, N_, E_ = min(bbox[0], min(lats)) - 0.05, min(bbox[1], min(lons)) - 0.05, max(bbox[2], max(lats)) + 0.05, max(bbox[3], max(lons)) + 0.05
    per = 2 * ((E_ - W_) + (N_ - S_))
    def tparam(c):
        # 外框上的逆時針參數：西南角起，沿南邊向東、東邊向北、北邊向西、西邊向南
        lat, lon = c
        d = [(abs(lat - S_), 0), (abs(lon - E_), 1), (abs(lat - N_), 2), (abs(lon - W_), 3)]
        e = min(d)[1]
        if e == 0: return (lon - W_), (S_, lon)
        if e == 1: return (E_ - W_) + (lat - S_), (lat, E_)
        if e == 2: return (E_ - W_) + (N_ - S_) + (E_ - lon), (N_, lon)
        return 2 * (E_ - W_) + (N_ - S_) + (N_ - lat), (lat, W_)
    corners = [(0.0, (S_, W_)), (E_ - W_, (S_, E_)), ((E_ - W_) + (N_ - S_), (N_, E_)), (2 * (E_ - W_) + (N_ - S_), (N_, W_))]
    polys = []; opens = []
    for ch in chains:
        if key(ch[0]) == key(ch[-1]):
            if len(ch) > 3: polys.append(ch[:-1])
            continue
        if len(ch) < 20: continue
        t_exit, p_exit = tparam(ch[-1]); t_entry, p_entry = tparam(ch[0])
        opens.append([ch, t_exit, p_exit, t_entry, p_entry, False])
    # 同一塊陸地的海岸線可能分成好幾段進出範圍（例如東區同時包到東海岸和新竹的西海岸）：
    # 從一段的出口沿外框逆時針走，遇到的第一個入口不一定是自己的，要接上那一段繼續走，直到繞回起點
    for o in opens:
        if o[5]: continue
        ring = []; cur = o
        for _ in range(len(opens) + 1):
            cur[5] = True
            ring += list(cur[0]) + [cur[2]]
            nxt = min(opens, key=lambda q: ((q[3] - cur[1]) % per) or per)
            span_t = (nxt[3] - cur[1]) % per
            for ct, cp in sorted(corners, key=lambda c: (c[0] - cur[1]) % per):
                if 0 < (ct - cur[1]) % per < span_t: ring.append(cp)
            ring.append(nxt[4])
            if nxt is o: break
            if nxt[5]: break
            cur = nxt
        polys.append(ring)
    return polys

if coast:
    try:
        for ring in build_land(coast, rects_ll[0]):
            pts = simplify([P(a, b) for a, b in ring] + [P(*ring[0])], 0.5)[:-1]
            if len(pts) >= 3: ov['land'].append(r1(pts))
        log('coastline ways', len(coast), '-> land polygons', len(ov['land']), 'largest', max((len(l) // 2 for l in ov['land']), default=0), 'pts')
    except Exception as e:
        log('coastline failed:', e)

# ---------------------------------------------------------------- 地形高度
# 來源：info/dem/<z>_<x>_<y>.png（Mapzen/AWS Terrain Tiles 的 terrarium 格式，高度 = R*256 + G + B/256 - 32768 公尺）
NH = 21     # 每個區塊 21x21 個高度點（間距 50 公尺）
dem = None
dem_files = glob.glob(os.path.join(INFO, 'dem', '*_*_*.png'))
if dem_files:
    try:
        import numpy as np
        from PIL import Image
        zs_ = {}; 
        for f in dem_files:
            z_, x_, y_ = [int(v) for v in os.path.basename(f)[:-4].split('_')]
            zs_.setdefault(z_, []).append((x_, y_, f))
        DZ = max(zs_); lst = zs_[DZ]
        if BBOX:
            # info/dem 裡可能放了好幾區的地形，只拼這一區用得到的
            def _txy(lat, lon):
                n_ = 2 ** DZ
                return int((lon + 180) / 360 * n_), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n_)
            ax_, by_ = _txy(BBOX[0] - 0.03, BBOX[1] - 0.03); bx_, ay_ = _txy(BBOX[2] + 0.03, BBOX[3] + 0.03)
            lst = [t for t in lst if ax_ <= t[0] <= bx_ and ay_ <= t[1] <= by_]
        dx0 = min(t[0] for t in lst); dy0 = min(t[1] for t in lst); dx1 = max(t[0] for t in lst); dy1 = max(t[1] for t in lst)
        dem = np.zeros(((dy1 - dy0 + 1) * 256, (dx1 - dx0 + 1) * 256), dtype=np.float32)
        for x_, y_, f in lst:
            a_ = np.asarray(Image.open(f).convert('RGB'), dtype=np.float32)
            dem[(y_ - dy0) * 256:(y_ - dy0 + 1) * 256, (x_ - dx0) * 256:(x_ - dx0 + 1) * 256] = a_[:, :, 0] * 256 + a_[:, :, 1] + a_[:, :, 2] / 256 - 32768
        dem = np.maximum(dem, 0)
        # 稍微平滑：都會區的高度資料會混到建築，造成路面坑坑洞洞
        k_ = np.array([1, 4, 6, 4, 1], dtype=np.float32) / 16
        for ax in (0, 1):
            pad = np.pad(dem, [(2, 2) if a == ax else (0, 0) for a in (0, 1)], mode='edge')
            dem = sum(k_[i] * np.take(pad, range(i, i + dem.shape[ax]), axis=ax) for i in range(5))
        log('DEM z%d tiles %d mosaic %s max %.0f m' % (DZ, len(lst), dem.shape, float(dem.max())))
        def elev(xs_, zs2_):
            """場景座標陣列 -> 高度（公尺），雙線性內插。"""
            lon = LON0 + xs_ / KX; lat = np.radians(LAT0 - zs2_ / KZ)
            n_ = 256.0 * (1 << DZ)
            px = (lon + 180.0) / 360.0 * n_ - dx0 * 256 - 0.5
            py = (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / math.pi) / 2 * n_ - dy0 * 256 - 0.5
            px = np.clip(px, 0, dem.shape[1] - 1.001); py = np.clip(py, 0, dem.shape[0] - 1.001)
            ix = px.astype(np.int32); iy = py.astype(np.int32); fx = px - ix; fy = py - iy
            return (dem[iy, ix] * (1 - fx) * (1 - fy) + dem[iy, ix + 1] * fx * (1 - fy) + dem[iy + 1, ix] * (1 - fx) * fy + dem[iy + 1, ix + 1] * fx * fy)
    except Exception as e:
        log('DEM failed:', e); dem = None
else:
    log('no DEM tiles in info/dem -> flat terrain')

# ---------------------------------------------------------------- 輸出
os.makedirs(os.path.join(OUT, 't'), exist_ok=True)
dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
total = 0; written = 0
for tk, t in tiles.items():
    t['n'] = [[nm] + v[1] for nm, v in names.get(tk, {}).items()]
    if not any(t[k] for k in ('r', 'b', 'g', 'w', 'rv')): continue
    key = '%d_%d' % tk
    if dem is not None:
        gx_, gz_ = np.meshgrid(tk[0] * TS + np.arange(NH) * (TS / (NH - 1)), tk[1] * TS + np.arange(NH) * (TS / (NH - 1)))
        hh = np.rint(elev(gx_, gz_)).astype(int)
        if hh.max() > 0: t['h'] = hh.ravel().tolist()
    blob = 'TT_TILE("%s",%s);\n' % (key, dump(t))
    with open(os.path.join(OUT, 't', key + '.js'), 'w', encoding='utf-8') as f: f.write(blob)
    total += len(blob); written += 1
keys = sorted('%d_%d' % tk for tk, t in tiles.items() if any(t[k] for k in ('r', 'b', 'g', 'w', 'rv')))
xs = [r[0] for r in rects] + [r[2] for r in rects]; zs = [r[1] for r in rects] + [r[3] for r in rects]
gx = sorted(s[1] for s in ov['st']) or [(min(xs) + max(xs)) / 2]; gz = sorted(s[2] for s in ov['st']) or [(min(zs) + max(zs)) / 2]
index = {'ts': TS, 'lat0': LAT0, 'lon0': LON0, 'kx': KX, 'kz': KZ,
         'bounds': [round(min(xs), 1), round(min(zs), 1), round(max(xs), 1), round(max(zs), 1)],
         'rects': [[round(v, 1) for v in r] for r in rects],
         'start': [gx[len(gx) // 2], gz[len(gz) // 2]], 'tiles': keys,
         'attribution': '地圖資料 © OpenStreetMap contributors；建築 © Overture Maps Foundation'}
with open(os.path.join(OUT, 'index.js'), 'w', encoding='utf-8') as f: f.write('TT_INDEX(%s);\n' % dump(index))
if dem is not None:
    # 全區粗網格（間距 250 公尺），遠景與沒有細節區塊的地方用
    STEP = 25.0
    cx0 = math.floor(min(xs) / STEP) * STEP; cz0 = math.floor(min(zs) / STEP) * STEP
    ccols = int(math.ceil((max(xs) - cx0) / STEP)) + 1; crows = int(math.ceil((max(zs) - cz0) / STEP)) + 1
    gx_, gz_ = np.meshgrid(cx0 + np.arange(ccols) * STEP, cz0 + np.arange(crows) * STEP)
    ov['terrain'] = {'x0': cx0, 'z0': cz0, 'step': STEP, 'cols': ccols, 'rows': crows, 'h': np.rint(elev(gx_, gz_)).astype(int).ravel().tolist()}
    log('coarse terrain', ccols, 'x', crows)
ovb = 'TT_OVERVIEW(%s);\n' % dump(ov)
with open(os.path.join(OUT, 'overview.js'), 'w', encoding='utf-8') as f: f.write(ovb)
log('wrote', written, 'tiles, %.1f MB;' % (total / 1e6), 'overview %.1f MB;' % (len(ovb) / 1e6), 'bounds', index['bounds'], 'start', index['start'])
big = sorted(((len(t['b']), '%d_%d' % tk) for tk, t in tiles.items()), reverse=True)[:3]
log('densest tiles (buildings):', big)
