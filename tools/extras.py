import osmium, json, re, math
R = {}
for r in ['north', 'central', 'south', 'east']:
    s = open('docs/%s/index.js' % r, encoding='utf-8').read()
    g = lambda k: float(re.search(r'"%s":([-\d.]+)' % k, s).group(1))
    b = [float(v) for v in re.search(r'"bounds":\[([^\]]+)\]', s).group(1).split(',')]
    R[r] = dict(lat0=g('lat0'), lon0=g('lon0'), kx=g('kx'), kz=g('kz'), b=b, out=[])
n = 0
class H(osmium.SimpleHandler):
    def node(self, o):
        global n
        t = o.tags
        if t.get('generator:source') != 'wind' and t.get('plant:source') != 'wind': return
        if t.get('power') not in ('generator',): return
        n += 1
        for r in R.values():
            x = (o.location.lon - r['lon0']) * r['kx']; z = (r['lat0'] - o.location.lat) * r['kz']
            if r['b'][0] <= x <= r['b'][2] and r['b'][1] <= z <= r['b'][3]: r['out'] += [round(x, 1), round(z, 1)]
H().apply_file('info/taiwan-261217.osm.pbf', filters=[osmium.filter.KeyFilter('power')])
print('total wind nodes', n)
# 每個區塊（1 公里見方）的建築數：地面著色用來分辨城鎮與鄉間（鄉間沒有土地使用資料的空地畫成農地、山林）
import base64
TS = 100.0
LN = re.compile(r'"coordinates":\[\[\[([-\d.]+),([-\d.]+)')
for k, r in R.items():
    b = r['b']; tx0, tz0 = math.floor(b[0] / TS), math.floor(b[1] / TS)
    cols, rows = math.floor(b[2] / TS) - tx0 + 1, math.floor(b[3] / TS) - tz0 + 1
    cnt = [0] * (cols * rows)
    with open('info/overture_%s.geojson' % k, encoding='utf-8') as f:
        for line in f:
            m = LN.search(line)
            if not m: continue
            lon, lat = float(m.group(1)), float(m.group(2))
            i = math.floor((lon - r['lon0']) * r['kx'] / TS) - tx0; j = math.floor((r['lat0'] - lat) * r['kz'] / TS) - tz0
            if 0 <= i < cols and 0 <= j < rows: cnt[j * cols + i] += 1
    r['dens'] = dict(tx0=tx0, tz0=tz0, cols=cols, rows=rows, d=base64.b64encode(bytes(min(255, (c + 7) // 8) for c in cnt)).decode())
    print(k, 'density grid', cols, rows, 'max', max(cnt))
for k, r in R.items():
    open('docs/%s/extra.js' % k, 'w').write('window.TT_EXTRA=' + json.dumps({'wind': r['out'], 'dens': r['dens']}, separators=(',', ':')) + ';')
    print(k, len(r['out']) // 2)
