/* 災害示警圖層：把國家災害防救科技中心「災害示警公開資料平台」目前有效、跟北北基桃有關的示警畫在地圖上。
   資料由使用者自己的 Cloudflare Worker（tools/worker/disaster.js）每分鐘去抓、整理好再給這裡讀；
   政府網站不允許網頁直接跨網域讀取，所以一定要經過 Worker。
   只是把公開資料畫出來，僅供參考，一切以官方發布為準。 */
window.TT_DISASTER = function (M) {
'use strict';
const API = 'https://tt-disaster.znikang-3b7.workers.dev';
const T = M.T, $ = (id) => document.getElementById(id), clamp = M.clamp;
const D = { on: false, alerts: null, districts: null, rain: null, temp: null, aqi: null, wx: false, wxMode: 'rain', wxLast: 0, tempLabels: [], err: '', timer: 0, objs: [], open: null, last: 0, rainMesh: null, rainLabels: [] };
const norm = (s) => String(s || '').replace(/台/g, '臺').replace(/\s/g, '');
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 沒附顏色的示警，依類型配色
const EVCOL = [[/豪雨|大雨|降雨|雨/, '70,140,255'], [/淹水|積淹水|水位|河川/, '40,200,230'], [/土石流|崩塌|落石/, '170,110,60'], [/地震|海嘯/, '255,140,40'], [/道路|封閉|管制|交通|停駛|鐵路/, '235,70,60'], [/強風|颱風|風/, '250,215,40'], [/低溫|寒/, '120,190,255'], [/高溫|熱/, '255,110,60'], [/空氣|空品/, '170,120,220']];
function colorOf(it) {
  let c = it.color;
  if (!c || !/\d+,\s*\d+,\s*\d+/.test(c)) { c = '255,150,60'; for (const [re, v] of EVCOL) if (re.test((it.event || '') + (it.title || ''))) { c = v; break; } }
  const [r, g, b] = c.split(',').map((v) => clamp(+v / 255, 0, 1));
  return new T.Color(r, g, b);
}
function fmt(t) {
  const d = new Date(t);
  if (isNaN(d)) return '';
  const p = (n) => String(n).padStart(2, '0');
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

// ---- 分區：伺服器收的是全台本島的資料，這裡只留目前這一區的 ----
// [名稱, 這一區的縣市, 當代表的氣象站, 行政區界的檔案, 伺服器上有沒有這一區的行政區界]
const RG = ({
  north: ['北北基桃', /(臺北市|台北市|新北市|基隆市|桃園市)/, '臺北', ['districts_taoyuan.json'], true],
  central: ['竹苗中彰投', /(新竹|苗栗|臺中市|台中市|彰化|南投)/, '臺中', ['districts_central.json'], false],
  south: ['雲嘉南高屏', /(雲林|嘉義|臺南市|台南市|高雄市|屏東)/, '高雄', ['districts_south.json'], false],
  east: ['宜花東', /(宜蘭|花蓮|臺東|台東)/, '花蓮', ['districts_east.json'], false],
})[M.region] || ['北北基桃', /(臺北市|台北市|新北市|基隆市|桃園市)/, '臺北', ['districts_taoyuan.json'], true];
const BD = M.bounds || [-1e9, -1e9, 1e9, 1e9];
const inB = (lon, lat) => { const q = M.ll(lon, lat); return q[0] >= BD[0] && q[0] <= BD[2] && q[1] >= BD[1] && q[1] <= BD[3]; };
function mine(it) {
  const areas = (it.areas || []).filter((a) => RG[1].test(a.n || '') || (a.poly || []).some((pg) => pg.some(([lo, la]) => inB(lo, la))) || (a.circ || []).some(([lo, la]) => inB(lo, la)));
  if (areas.length) return Object.assign({}, it, { areas });
  return !(it.areas && it.areas.length) && RG[1].test((it.head || '') + (it.desc || '') + (it.summary || '')) ? it : null;
}

// ---- 讀資料 ----
async function load() {
  try {
    if (!D.districts) { D.districts = {}; if (RG[4]) { const r = await fetch(API + '/districts'); D.districts = (await r.json()) || {}; } }
    // 其他的行政區界放在網站自己的檔案裡（伺服器上那份只有北北基）
    if (!D.tyDone) { D.tyDone = true; for (const f of RG[3]) { try { const r2 = await fetch(f); if (r2.ok) Object.assign(D.districts, await r2.json()); } catch (e) { /* 沒有就只是畫不出範圍 */ } } }
    const r = await fetch(API + '/alerts', { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    D.alerts = await r.json(); D.err = ''; D.last = Date.now();
    if (D.alerts && D.alerts.items) D.alerts.items = D.alerts.items.map(mine).filter(Boolean);
  } catch (e) { D.err = '暫時連不上資料來源（' + (e.message || e) + '）'; D.last = Date.now(); }
  if (D.on) { draw(); panel(); }
}
async function loadRain() {
  try {
    const [r, w, sy, rd, aq] = await Promise.all(['/rain', '/wx', '/syn', '/radar', '/aqi'].map((u) => fetch(API + u, { cache: 'no-store' })));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    D.rain = await r.json(); D.temp = w.ok ? await w.json() : null; D.syn = sy.ok ? await sy.json() : null; D.radar = rd.ok ? await rd.json() : null; D.aqi = aq.ok ? await aq.json() : null; D.wxErr = '';
    // 伺服器是照縣市留測站的，桃園有些站在地圖範圍外（沿海、復興山區），這裡只留畫得到的
    for (const j of [D.rain, D.temp, D.syn, D.aqi]) if (j && j.st) j.st = j.st.filter((q) => inB(q[2], q[1]));
    live();
  } catch (e) { D.wxErr = '暫時連不上資料來源（' + (e.message || e) + '）'; }
  D.wxLast = Date.now();
  if (D.wx) wxPanel();
}

// ---- 地圖上的範圍：沿邊界立一圈半透明的光牆，中間掛牌子 ----
function ringOf(a) {
  if (a.poly && a.poly.length) return { rings: a.poly };
  if (a.circ && a.circ.length) return { rings: a.circ.map(([lo, la, km]) => { const r = [], n = 48, kmr = Math.min(km, 20); for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; r.push([lo + Math.cos(t) * kmr / 100.9, la + Math.sin(t) * kmr / 110.6]); } return r; }) };
  const d = D.districts && D.districts[norm(a.n)];
  return d ? { rings: d } : null;
}
function wall(rings, col) {
  const pos = [], al = [], id = [];
  for (const ring of rings) {
    const base = pos.length / 3;
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = M.ll(ring[i][0], ring[i][1]), y = M.heightAt(x, z);
      pos.push(x, y + 0.05, z, x, y + 0.05, z); al.push(1, 0);
      if (i < ring.length - 1) { const o = base + i * 2; id.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('aA', new T.Float32BufferAttribute(al, 1));
  g.setIndex(id);
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
    uniforms: { uCol: { value: col }, uT: { value: 0 }, uH: { value: 6 } },
    vertexShader: 'attribute float aA; uniform float uH; varying float vA; void main(){ vA = aA; vec3 p = position; p.y += (1.0 - aA) * uH; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uT; varying float vA; void main(){ float p = 0.75 + 0.25 * sin(uT * 2.5); gl_FragColor = vec4(uCol, (vA * vA * 0.6 + 0.06 + step(0.92, vA) * 0.35) * p); }',
  }));
  m.frustumCulled = false; m.renderOrder = 21;
  return m;
}
const texCache = new Map();
function label(text, col) {
  const key = text + '|' + col.getHexString();
  let t = texCache.get(key);
  if (!t) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const x = c.getContext('2d');
    x.font = '600 44px "Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
    const w = Math.min(500, x.measureText(text).width + 44);
    x.fillStyle = 'rgba(20,24,30,0.85)'; x.strokeStyle = '#' + col.getHexString(); x.lineWidth = 6;
    x.beginPath(); x.roundRect((512 - w) / 2, 10, w, 76, 20); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 49, 470);
    t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; texCache.set(key, t);
  }
  const sp = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, fog: false, transparent: true }));
  sp.center.set(0.5, 0); sp.renderOrder = 36;
  return sp;
}
function clear() {
  for (const o of D.objs) { M.scene.remove(o.obj); if (o.obj.geometry) o.obj.geometry.dispose(); o.obj.material.dispose(); }
  D.objs = [];
}
function centre(rings) {
  let x = 0, z = 0, n = 0;
  for (const r of rings) for (const p of r) { const q = M.ll(p[0], p[1]); x += q[0]; z += q[1]; n++; }
  return n ? [x / n, z / n] : null;
}
function draw() {
  clear();
  if (!D.alerts) return;
  for (const it of D.alerts.items) {
    const col = colorOf(it), seen = new Set();
    it._c = null;
    for (const a of it.areas || []) {
      const g = ringOf(a);
      if (!g) continue;
      const w = wall(g.rings, col); M.scene.add(w); D.objs.push({ obj: w });
      const c = centre(g.rings);
      if (c && !it._c) it._c = c;
      if (c && !seen.has(a.n)) {
        seen.add(a.n);
        const sp = label((it.event || it.title) + (it.level && it.level !== it.event ? '｜' + it.level.replace(it.event || '', '') : ''), col);
        M.scene.add(sp); D.objs.push({ obj: sp, x: c[0], z: c[1], sprite: true });
      }
    }
  }
}
// ---- 雨量站：每站一根柱子，高度和顏色看過去 1 小時雨量（氣象署自動雨量站，每 10 分鐘更新）----
const RAINCOL = [[0.5, '#9fe6ff'], [2, '#3fb7ff'], [6, '#2b6cff'], [15, '#2fc24a'], [30, '#f5d020'], [50, '#ff8a1f'], [80, '#ff2d2d'], [1e9, '#c42bd6']];
const rainCol = (mm) => { for (const [v, c] of RAINCOL) if (mm < v) return c; return '#c42bd6'; };
const rainSt = () => (D.rain && D.rain.st ? D.rain.st.filter((s) => s[3] != null && s[1] > 24.66 && s[1] < 25.31 && s[2] > 121.27 && s[2] < 122.02) : []);   // 只留地圖範圍內（彭佳嶼等外島不算）
const colH = (mm) => (mm > 0 ? 14 + mm * 1.6 : 9);   // 沒雨也有一根看得到的柱子；下雨越大越高
function drawRain() {
  const st = rainSt();
  if (!D.rainMesh) {
    // 柱身＋頂端一顆球：不透明、不受光影響、永遠畫在最上層，遠看也一眼看得到
    D.rainMesh = new T.InstancedMesh(new T.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0), new T.MeshBasicMaterial({ fog: false }), 600);
    D.rainCap = new T.InstancedMesh(new T.SphereGeometry(1, 16, 10), new T.MeshBasicMaterial({ fog: false }), 600);
    for (const m of [D.rainMesh, D.rainCap]) { m.frustumCulled = false; m.renderOrder = 22; m.count = 0; }
  }
  if (!D.wx || D.wxMode !== 'rain' || !st.length) { for (const m of [D.rainMesh, D.rainCap]) if (m.parent) M.scene.remove(m); for (const l of D.rainLabels) if (l) l.visible = false; return; }
  if (!D.rainMesh.parent) { M.scene.add(D.rainMesh); M.scene.add(D.rainCap); }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), s = clamp(M.view.dist / 120, 0.8, 16), pulse = 1 + 0.12 * Math.sin(performance.now() / 300);
  let n = 0;
  for (const [, la, lo, h1] of st) {
    if (n >= 600) break;
    const [x, z] = M.ll(lo, la), y = M.heightAt(x, z), mm = h1 || 0, h = colH(mm) * s;
    c.set(mm > 0 ? rainCol(mm) : '#dff3ff');
    m4.compose(new T.Vector3(x, y, z), q, new T.Vector3(1.4 * s, h, 1.4 * s)); D.rainMesh.setMatrixAt(n, m4); D.rainMesh.setColorAt(n, c);
    const r = (mm > 0 ? 1.9 * pulse : 1.5) * s;
    m4.compose(new T.Vector3(x, y + h + r * 0.6, z), q, new T.Vector3(r, r, r)); D.rainCap.setMatrixAt(n, m4); D.rainCap.setColorAt(n, c);
    n++;
  }
  for (const m of [D.rainMesh, D.rainCap]) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  // 拉近時，最近的 30 站頭上掛「站名 雨量」
  const near = M.view.dist < 900 ? st.map((v) => { const [x, z] = M.ll(v[2], v[1]); return { v, x, z, d: Math.hypot(x - M.view.x, z - M.view.z) }; }).filter((o) => o.d < M.view.dist * 1.5).sort((a, b) => a.d - b.d).slice(0, 30) : [];
  const ls = clamp(M.view.dist * 0.13, 4, 80);
  for (let i = 0; i < near.length; i++) {
    const o = near[i], mm = o.v[3] || 0, txt = o.v[0] + ' ' + mm + ' mm';
    let sp = D.rainLabels[i];
    if (!sp || sp.userData.t !== txt) { if (sp) { M.scene.remove(sp); sp.material.dispose(); } sp = D.rainLabels[i] = label(txt, new T.Color(mm > 0 ? rainCol(mm) : '#9aa7b4')); sp.userData.t = txt; M.scene.add(sp); }
    sp.visible = true;
    sp.position.set(o.x, M.heightAt(o.x, o.z) + colH(mm) * s + 3.6 * s, o.z); sp.scale.set(ls, ls * 0.1875, 1);
  }
  for (let i = near.length; i < D.rainLabels.length; i++) if (D.rainLabels[i]) D.rainLabels[i].visible = false;
}
// ---- 氣溫：每個氣象站一根細桿，頂端的球顏色看氣溫（氣象署自動氣象站，整點資料）----
const TEMPCOL = [[8, '#3b5bff'], [12, '#3f8cff'], [16, '#43c0ff'], [19, '#4fd8b0'], [22, '#8fdc5a'], [25, '#e6d84a'], [28, '#ffb23a'], [31, '#ff7a2a'], [34, '#ff3b2b'], [1e9, '#d42b8f']];
const tempCol = (t) => { for (const [v, c] of TEMPCOL) if (t < v) return c; return '#d42b8f'; };
const tempSt = () => (D.temp && D.temp.st ? D.temp.st.filter((s) => s[3] != null && s[1] > 24.66 && s[1] < 25.31 && s[2] > 121.27 && s[2] < 122.02) : []);
// 氣溫、空品共用：每站一根細桿＋頂端色球，拉近掛「站名 數值」
const AQICOL = [[51, '#22c55e'], [101, '#f5d020'], [151, '#ff8a1f'], [201, '#ef3b3b'], [301, '#9b4fd0'], [1e9, '#7e1a2e']];
const aqiCol = (a) => { for (const [v, c] of AQICOL) if (a < v) return c; return '#7e1a2e'; };
const aqiSt = () => (D.aqi && D.aqi.st ? D.aqi.st.filter((s) => s[3] != null && s[1] > 24.66 && s[1] < 25.31 && s[2] > 121.27 && s[2] < 122.02) : []);
const BALL = {
  temp: { st: () => tempSt(), col: (v) => tempCol(v[3]), txt: (v) => v[0] + ' ' + v[3].toFixed(1) + '°' },
  aqi: { st: () => aqiSt(), col: (v) => aqiCol(v[3]), txt: (v) => v[0] + ' AQI ' + v[3] + (v[6] != null ? '・PM2.5 ' + v[6] : '') },
};
function drawBalls(kind) {
  const K = BALL[kind], st = K.st();
  if (!K.mesh) {
    K.mesh = new T.InstancedMesh(new T.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0), new T.MeshBasicMaterial({ fog: false, color: 0xdde6ee }), 300);
    K.cap = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), new T.MeshBasicMaterial({ fog: false }), 300);
    K.labels = [];
    for (const m of [K.mesh, K.cap]) { m.frustumCulled = false; m.renderOrder = 22; m.count = 0; }
  }
  if (!D.wx || D.wxMode !== kind || !st.length) { for (const m of [K.mesh, K.cap]) if (m.parent) M.scene.remove(m); for (const l of K.labels) if (l) l.visible = false; return; }
  if (!K.mesh.parent) { M.scene.add(K.mesh); M.scene.add(K.cap); }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), s = clamp(M.view.dist / 120, 0.8, 16), h = 14 * s, r = 2.4 * s;
  let n = 0;
  for (const v of st) {
    const [x, z] = M.ll(v[2], v[1]), y = M.heightAt(x, z);
    m4.compose(new T.Vector3(x, y, z), q, new T.Vector3(0.5 * s, h, 0.5 * s)); K.mesh.setMatrixAt(n, m4);
    m4.compose(new T.Vector3(x, y + h + r * 0.7, z), q, new T.Vector3(r, r, r)); K.cap.setMatrixAt(n, m4); K.cap.setColorAt(n, c.set(K.col(v)));
    n++;
  }
  for (const m of [K.mesh, K.cap]) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  const near = M.view.dist < 1500 ? st.map((v) => { const [x, z] = M.ll(v[2], v[1]); return { v, x, z, d: Math.hypot(x - M.view.x, z - M.view.z) }; }).filter((o) => o.d < M.view.dist * 1.5).sort((a, b) => a.d - b.d).slice(0, 30) : [];
  const ls = clamp(M.view.dist * 0.13, 4, 120);
  for (let i = 0; i < near.length; i++) {
    const o = near[i], txt = K.txt(o.v);
    let sp = K.labels[i];
    if (!sp || sp.userData.t !== txt) { if (sp) { M.scene.remove(sp); sp.material.dispose(); } sp = K.labels[i] = label(txt, new T.Color(K.col(o.v))); sp.userData.t = txt; M.scene.add(sp); }
    sp.visible = true;
    sp.position.set(o.x, M.heightAt(o.x, o.z) + h + r * 1.6, o.z); sp.scale.set(ls, ls * 0.1875, 1);
  }
  for (let i = near.length; i < K.labels.length; i++) if (K.labels[i]) K.labels[i].visible = false;
}
function frame(dt) {
  drawRain(); drawBalls('temp'); drawBalls('aqi');
  if (D.wx && Date.now() - D.wxLast > 60000 && !D.wxLoading) { D.wxLoading = true; loadRain().finally(() => { D.wxLoading = false; }); }
  if (!D.on) return;
  const s = clamp(M.view.dist * 0.11, 3, 160);
  for (const o of D.objs) {
    if (o.sprite) { o.obj.position.set(o.x, M.heightAt(o.x, o.z) + s * 0.12, o.z); o.obj.scale.set(s, s * 0.1875, 1); }
    else { o.obj.material.uniforms.uT.value += dt; o.obj.material.uniforms.uH.value = clamp(M.view.dist * 0.05, 3, 80); }   // 光牆高度跟著鏡頭距離，拉遠也看得到
  }
  if (Date.now() - D.last > 60000 && !D.loading) { D.loading = true; load().finally(() => { D.loading = false; }); }
}

// ---- 面板 ----
function panel() {
  const A = D.alerts, el = $('disList');
  $('disMeta').innerHTML = D.err ? '<span style="color:#ff8d8d">' + esc(D.err) + '</span>'
    : A ? '平台最後更新 ' + esc(fmt(A.feedUpdated)) + '　全台有效示警 ' + A.total + ' 則，' + RG[0] + '相關 <b>' + A.items.length + '</b> 則' : '讀取中…';
  if (!A) { el.innerHTML = ''; return; }
  if (!A.items.length) { el.innerHTML = '<div class="none">目前' + RG[0] + '沒有有效的災害示警。</div>'; return; }
  el.innerHTML = A.items.map((it, i) => {
    const col = '#' + colorOf(it).getHexString(), names = (it.areas || []).map((a) => a.n);
    const more = it.nAreas > names.length ? '（全台共 ' + it.nAreas + ' 處）' : '';
    const open = D.open === it.id;
    return '<div class="it' + (open ? ' open' : '') + '" data-i="' + i + '"><div class="h"><i style="background:' + col + '"></i><b>' + esc(it.head || it.title) + '</b></div>' +
      '<div class="s">' + esc(it.sender || '') + '　' + esc(fmt(it.eff)) + (it.exp ? ' ～ ' + esc(fmt(it.exp)) : '') + '</div>' +
      '<div class="s">' + esc(names.slice(0, 6).join('、')) + (names.length > 6 ? ' 等 ' + names.length + ' 處' : '') + more + '</div>' +
      (open ? '<div class="d">' + esc(it.desc || it.summary || '') + (it.inst ? '<br><br>' + esc(it.inst) : '') + (it.web ? '<br><a href="' + esc(it.web) + '" target="_blank" rel="noopener">官方說明</a>' : '') + '</div>' : '') + '</div>';
  }).join('');
}
$('disList').addEventListener('click', (e) => {
  if (e.target.closest('a')) return;
  const box = e.target.closest('.it');
  if (!box || !D.alerts) return;
  const it = D.alerts.items[+box.dataset.i];
  D.open = D.open === it.id ? null : it.id;
  if (it._c && D.open) { M.view.x = it._c[0]; M.view.z = it._c[1]; M.view.dist = Math.max(M.view.dist, 300); }
  panel();
});
// ---- 即時天氣：把觀測資料套到地圖的天空、雨、風、時間上 ----
const WDEF = { drift: [0.02, 0.008] };
function nowHour() { const d = new Date(Date.now() + 8 * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60; }   // 台灣時間
function live() {
  if (!D.wx) return;
  const syn = D.syn && D.syn.st ? D.syn.st : [], rd = D.radar, ws = (D.temp && D.temp.st) || [];
  // 雷達：dBZ 15 以上算有雨
  let wet = 0, mx = -1, n = 0;
  // 雷達給的是全台本島，只算落在這一區地圖範圍裡的格子
  if (rd && rd.v) {
    const W = rd.w || rd.nx, H = rd.h || rd.ny;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      if (!inB(rd.lon0 + (c + 0.5) * rd.res, rd.lat0 + (r + 0.5) * rd.res)) continue;
      const v = rd.v[r * W + c];
      if (v >= -1) n++; if (v >= 15) wet++; if (v > mx) mx = v;
    }
  }
  const frac = n ? wet / n : 0, cnt = (re) => syn.filter((s) => re.test(s[3] || '')).length;
  const rainSt = cnt(/雨|雷/), fogSt = cnt(/霧/) + syn.filter((s) => /^<\s*[0-2](\D|$)/.test(s[4] || '')).length;
  let w = 'clear', why = '';
  if (frac > 0.002 || rainSt >= 3) { w = 'rain'; why = frac > 0.002 ? '雷達顯示 ' + Math.round(frac * 100) + '% 的範圍有雨' : rainSt + ' 站回報下雨'; }
  else if (fogSt >= 2) { w = 'fog'; why = fogSt + ' 站有霧或能見度低'; }
  else {
    const o = cnt(/陰/), c = cnt(/多雲|靄|霾/), cl = cnt(/晴/);
    w = o > Math.max(c, cl) ? 'overcast' : c > cl ? 'cloudy' : 'clear';
    why = '晴 ' + cl + ' 站、多雲 ' + c + ' 站、陰 ' + o + ' 站';
  }
  // 風：各站風向風速平均成一個向量（風向是「從哪裡吹來」）
  let u = 0, v = 0, k = 0, sp = 0;
  for (const s of ws) if (s[5] != null && s[6] != null && s[6] > 0) { const a = s[5] * Math.PI / 180; u += -Math.sin(a) * s[6]; v += Math.cos(a) * s[6]; sp += s[6]; k++; }
  const mvx = k ? u / k : 0, mvz = k ? v / k : 0, spd = k ? sp / k : 0, len = Math.hypot(mvx, mvz);
  D.now = { w, why, frac, mx, spd, dir: len > 0.05 ? (Math.atan2(-mvx, mvz) * 180 / Math.PI + 360) % 360 : null };
  if (!D.saved) D.saved = { weather: M.getWeather(), hour: M.getHour() };
  if (M.getWeather() !== w) M.setWeather(w);
  M.setTime(nowHour());
  const U = M.rainU;
  if (len > 0.05) { U.uWDir.value.set(mvx / len, mvz / len); M.drift.value.set(-mvx / len * (0.006 + spd * 0.003), -mvz / len * (0.006 + spd * 0.003)); }
  U.uWind.value = clamp(spd / 10, 0, 1);
  if (w === 'rain') U.uDense.value = clamp(0.3 + Math.max(0, mx - 15) / 40, 0.3, 1);
  // 雷達回波做成一張小貼圖，雨只下在有回波的地方
  if (rd && rd.v && frac > 0.002) {
    const W = rd.w, H = rd.h, px = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) px[i * 4] = Math.round(clamp((rd.v[i] - 12) / 40, 0, 1) * 255);
    if (D.mask) D.mask.dispose();
    D.mask = new T.DataTexture(px, W, H, T.RGBAFormat); D.mask.magFilter = D.mask.minFilter = T.LinearFilter; D.mask.needsUpdate = true;
    const [x0, z0] = M.ll(rd.lon0, rd.lat0), [x1, z1] = M.ll(rd.lon0 + W * rd.res, rd.lat0 + H * rd.res);
    U.uMask.value = D.mask; U.uMaskBox.value.set(x0, z0, x1, z1); U.uMaskOn.value = 1;
  } else U.uMaskOn.value = 0;
}
function unlive() {
  if (!D.saved) return;
  const U = M.rainU;
  U.uMaskOn.value = 0; U.uWDir.value.set(1, 0); M.drift.value.set(WDEF.drift[0], WDEF.drift[1]);
  M.setWeather(D.saved.weather); M.setTime(D.saved.hour);
  D.saved = null; D.now = null;
}
const WNAME = { clear: '晴', cloudy: '多雲', overcast: '陰', rain: '下雨', fog: '霧' };
const dirName = (d) => d == null ? '' : ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][Math.round(d / 45) % 8] + '風';
function wxPanel() {
  const N = D.now;
  const ts0 = tempSt(), tp0 = ts0.find((x) => x[0] === RG[2]), avg0 = ts0.length ? ts0.reduce((q, x) => q + x[3], 0) / ts0.length : null;
  const tline = tp0 ? '　' + RG[2] + ' <b>' + tp0[3].toFixed(1) + '°C</b>' + (tp0[4] != null ? ' 濕度 ' + tp0[4] + '%' : '') : avg0 != null ? '　平均 <b>' + avg0.toFixed(1) + '°C</b>' : '';
  $('wxNow').innerHTML = !N ? '' : '地圖已換成<b>現在的天氣</b>：' + WNAME[N.w] + tline + '（' + esc(N.why) + '）' + (N.dir != null ? '　' + dirName(N.dir) + ' 平均 ' + N.spd.toFixed(1) + ' m/s' : '') +
    '<br><span>時間已對到現在，雲和雨照風向飄' + (M.rainU.uMaskOn.value ? '，雨只下在雷達有回波的地方' : '') + '。雷達 ' + esc(fmt(D.radar && D.radar.time)) + '、測站 ' + esc(fmt(D.syn && D.syn.time)) + '</span>';
  const R = D.rain, rs = rainSt(), W = D.temp, ts = tempSt(), rain = D.wxMode === 'rain';
  for (const k of ['rain', 'temp', 'aqi']) $('wxMode_' + k).classList.toggle('on', D.wxMode === k);
  $('wxLegendRain').style.display = rain ? '' : 'none'; $('wxLegendTemp').style.display = D.wxMode === 'temp' ? '' : 'none'; $('wxLegendAqi').style.display = D.wxMode === 'aqi' ? '' : 'none';
  if (D.wxErr) { $('wxMeta').innerHTML = '<span style="color:#ff8d8d">' + esc(D.wxErr) + '</span>'; return; }
  if (rain) {
    $('wxMeta').innerHTML = !R ? '讀取中…' : '雨量站 ' + rs.length + ' 站，觀測時間 ' + esc(fmt(R.time)) + '<br>' + (rs.some((s) => s[3] > 0) ? '過去 1 小時最大：' + rs.slice().sort((a, b) => b[3] - a[3]).slice(0, 3).map((s) => esc(s[0]) + ' <b>' + s[3] + '</b> mm').join('、') : '過去 1 小時這一區都<b>沒有下雨</b>');
    return;
  }
  if (D.wxMode === 'aqi') {
    const as = aqiSt();
    if (!D.aqi || !as.length) { $('wxMeta').innerHTML = D.aqi ? '目前沒有空品資料' : '空氣品質資料還沒接上（伺服器需要環境部的 api_key）'; return; }
    const by = as.slice().sort((a, b) => b[3] - a[3]), avg = as.reduce((a, x) => a + x[3], 0) / as.length;
    $('wxMeta').innerHTML = '空品測站 ' + as.length + ' 站，發布時間 ' + esc(fmt(D.aqi.time)) + '<br>平均 AQI <b>' + Math.round(avg) + '</b>　最差 ' + by.slice(0, 3).map((x) => esc(x[0]) + ' <b>' + x[3] + '</b>' + (x[5] ? '（' + esc(x[5]) + '）' : '')).join('、') + '<br>最好 ' + esc(by[by.length - 1][0]) + ' <b>' + by[by.length - 1][3] + '</b>';
    return;
  }
  if (!W || !ts.length) { $('wxMeta').innerHTML = W ? '目前沒有氣溫資料' : '讀取中…'; return; }
  const by = ts.slice().sort((a, b) => b[3] - a[3]), tp = ts.find((s) => s[0] === RG[2]), avg = ts.reduce((a, s) => a + s[3], 0) / ts.length;
  $('wxMeta').innerHTML = '氣象站 ' + ts.length + ' 站，觀測時間 ' + esc(fmt(W.time)) + '<br>' +
    (tp ? RG[2] + '站 <b>' + tp[3].toFixed(1) + '°C</b>　濕度 ' + (tp[4] != null ? tp[4] + '%' : '—') + (tp[7] ? '　' + esc(tp[7]) : '') + (tp[8] != null ? '　今日 ' + tp[9] + '～' + tp[8] + '°' : '') + '<br>' : '') +
    '平均 <b>' + avg.toFixed(1) + '°</b>　最高 ' + esc(by[0][0]) + ' <b>' + by[0][3].toFixed(1) + '°</b>　最低 ' + esc(by[by.length - 1][0]) + ' <b>' + by[by.length - 1][3].toFixed(1) + '°</b>';
}
for (const k of ['rain', 'temp', 'aqi']) $('wxMode_' + k).addEventListener('click', () => { D.wxMode = k; wxPanel(); $('wxMode_' + k).blur(); });
function wxToggle(on) {
  D.wx = on;
  $('wx').style.display = on ? 'block' : 'none';
  $('wxToggle').classList.toggle('on', on);
  if (on) { wxPanel(); loadRain(); } else unlive();
}
$('wxToggle').addEventListener('click', () => { wxToggle(!D.wx); $('wxToggle').blur(); });
$('wxClose').addEventListener('click', () => wxToggle(false));
function toggle(on) {
  D.on = on;
  $('dis').style.display = on ? 'block' : 'none';
  $('disToggle').classList.toggle('on', on);
  if (on) { panel(); load(); } else clear();
}
$('disToggle').addEventListener('click', () => { toggle(!D.on); $('disToggle').blur(); });
$('disClose').addEventListener('click', () => toggle(false));
// 點雨量柱附近：顯示那一站的雨量
const prevClick = M.onClick;
M.onClick = (x, z) => {
  if (D.wx && D.wxMode === 'aqi') {
    let best = null, bd = clamp(M.view.dist * 0.05, 3, 60);
    for (const v of aqiSt()) { const [sx, sz] = M.ll(v[2], v[1]), d = Math.hypot(sx - x, sz - z); if (d < bd) { bd = d; best = v; } }
    if (best) { M.toast(best[0] + ' 空品測站　AQI ' + best[3] + '（' + (best[4] || '—') + '）' + (best[5] ? '　指標污染物 ' + best[5] : '') + (best[6] != null ? '　PM2.5 ' + best[6] : '') + (best[7] != null ? '　PM10 ' + best[7] : '') + (best[8] != null ? '　臭氧 ' + best[8] + ' ppb' : '')); return true; }
  }
  if (D.wx && D.wxMode === 'temp') {
    let best = null, bd = clamp(M.view.dist * 0.05, 3, 60);
    for (const v of tempSt()) { const [sx, sz] = M.ll(v[2], v[1]), d = Math.hypot(sx - x, sz - z); if (d < bd) { bd = d; best = v; } }
    const dir = (d) => d == null ? '' : ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][Math.round(d / 45) % 8] + '風';
    if (best) { M.toast(best[0] + ' 氣象站　' + best[3].toFixed(1) + '°C' + (best[4] != null ? '　濕度 ' + best[4] + '%' : '') + (best[6] != null ? '　' + dir(best[5]) + ' ' + best[6] + ' m/s' : '') + (best[7] ? '　' + best[7] : '') + (best[8] != null ? '　今日 ' + best[9] + '～' + best[8] + '°' : '')); return true; }
  }
  if (D.wx && D.wxMode === 'rain') {
    let best = null, bd = clamp(M.view.dist * 0.05, 3, 60);
    for (const v of rainSt()) { const [sx, sz] = M.ll(v[2], v[1]), d = Math.hypot(sx - x, sz - z); if (d < bd) { bd = d; best = v; } }
    if (best) { M.toast(best[0] + ' 雨量站　過去 1 小時 ' + (best[3] || 0) + ' mm　今日累積 ' + (best[5] != null ? best[5] : '—') + ' mm　24 小時 ' + (best[4] != null ? best[4] : '—') + ' mm'); return true; }
  }
  return prevClick ? prevClick(x, z) : false;
};
// 上方工具列在窄螢幕會換行：讓左右的面板跟著往下，不要蓋住按鈕
function topH() { const t = document.getElementById('top'); if (t) document.documentElement.style.setProperty('--topH', (t.getBoundingClientRect().bottom + 8) + 'px'); }
window.addEventListener('resize', topH); topH(); setTimeout(topH, 500);
M.onFrame.push(frame);
M.disaster = { D, load, toggle, wxToggle };
};
