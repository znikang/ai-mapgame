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
for k, r in R.items():
    open('docs/%s/extra.js' % k, 'w').write('window.TT_EXTRA=' + json.dumps({'wind': r['out']}, separators=(',', ':')) + ';')
    print(k, len(r['out']) // 2)
