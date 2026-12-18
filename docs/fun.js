/* 娛樂地圖：文化部「藝文活動」開放資料（音樂、戲劇、舞蹈、展覽、電影、親子…）依場地標在地圖上。
   資料由 Cloudflare Worker（tools/worker/disaster.js 的 updateEvents）每半小時整理一次：
   只留北北基桃、還沒結束、30 天內有場次的。售票只有「是否售票、票價說明、購票網址」，沒有即時剩餘座位。 */
window.TT_FUN = function (M) {
'use strict';
const API = 'https://tt-disaster.znikang-3b7.workers.dev';
const T = M.T, $ = (id) => document.getElementById(id), clamp = M.clamp;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 類別 → 篩選群組與顏色
const GROUPS = [
  ['music', '音樂', '#ff5fa2', /音樂|演唱會/],
  ['drama', '戲劇', '#ff8a1f', /戲劇|綜藝/],
  ['dance', '舞蹈', '#b06bff', /舞蹈/],
  ['expo', '展覽', '#3fb7ff', /展覽/],
  ['film', '電影', '#f5d020', /電影/],
  ['kids', '親子', '#2fc24a', /親子/],
  ['other', '其他', '#a8b3bf', /./],
];
const groupOf = (cat) => GROUPS.find((g) => g[3].test(cat || '')) || GROUPS[GROUPS.length - 1];
const F = { on: false, data: null, err: '', last: 0, range: 'today', cats: new Set(GROUPS.map((g) => g[0])), sel: null, vis: [], mesh: null, cap: null, labels: [] };

async function load() {
  try { const r = await fetch(API + '/events', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); F.data = await r.json(); F.err = '';
    // 伺服器給的是全台本島的活動，只留這一區地圖範圍內的場地
    const b = M.bounds; if (b && F.data && F.data.venues) F.data.venues = F.data.venues.filter((v) => { const q = M.ll(v[3], v[2]); return q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]; }); }
  catch (e) { F.err = '暫時連不上資料來源（' + (e.message || e) + '）'; }
  F.last = Date.now();
  if (F.on) { filter(); panel(); }
}
const nowMin = () => Math.round(Date.now() / 6e4);
function window_() {
  const n = nowMin();
  if (F.range === 'now') return [n, n];
  if (F.range === 'today') { const d = new Date(Date.now() + 8 * 3600e3); const left = (24 - d.getUTCHours()) * 60 - d.getUTCMinutes(); return [n, n + left]; }
  if (F.range === 'week') return [n, n + 7 * 1440];
  return [n, n + 30 * 1440];
}
// 依時間範圍與類別，算出每個場地這段時間有哪些場次
function filter() {
  F.vis = [];
  if (!F.data) return;
  const [a, b] = window_(), ev = F.data.events;
  for (const v of F.data.venues) {
    const shows = v[4].filter(([e, s, t]) => s <= b && t >= a && F.cats.has(groupOf(ev[e][1])[0]));
    if (!shows.length) continue;
    const cnt = {};
    for (const [e] of shows) { const g = groupOf(ev[e][1])[0]; cnt[g] = (cnt[g] || 0) + 1; }
    const top = Object.keys(cnt).sort((p, q) => cnt[q] - cnt[p])[0];
    const [x, z] = M.ll(v[3], v[2]);
    F.vis.push({ v, shows: shows.sort((p, q) => p[1] - q[1]), x, z, col: GROUPS.find((g) => g[0] === top)[2] });
  }
  F.vis.sort((p, q) => q.shows.length - p.shows.length);
}

// ---- 地圖：每個場地一根桿子＋頂端彩球，場次越多球越大 ----
function draw() {
  if (!F.mesh) {
    F.mesh = new T.InstancedMesh(new T.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0), new T.MeshBasicMaterial({ fog: false, color: 0xf2f2f5 }), 400);
    F.cap = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ fog: false }), 400);
    for (const m of [F.mesh, F.cap]) { m.frustumCulled = false; m.renderOrder = 22; m.count = 0; }
  }
  if (!F.on || !F.vis.length) { for (const m of [F.mesh, F.cap]) if (m.parent) M.scene.remove(m); for (const l of F.labels) if (l) l.visible = false; return; }
  if (!F.mesh.parent) { M.scene.add(F.mesh); M.scene.add(F.cap); }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), s = clamp(M.view.dist / 120, 0.8, 16), t = performance.now() / 1000;
  let n = 0;
  for (const o of F.vis) {
    if (n >= 400) break;
    const y = M.heightAt(o.x, o.z), sel = F.sel === o, h = (12 + Math.min(10, o.shows.length)) * s, r = (1.8 + Math.min(2.2, Math.sqrt(o.shows.length) * 0.5)) * s * (sel ? 1.25 + 0.15 * Math.sin(t * 5) : 1);
    m4.compose(new T.Vector3(o.x, y, o.z), q, new T.Vector3(0.45 * s, h, 0.45 * s)); F.mesh.setMatrixAt(n, m4);
    m4.compose(new T.Vector3(o.x, y + h + r * 0.7, o.z), q, new T.Vector3(r, r, r)); F.cap.setMatrixAt(n, m4); F.cap.setColorAt(n, c.set(o.col));
    o.top = y + h + r * 1.7;
    n++;
  }
  for (const m of [F.mesh, F.cap]) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  // 拉近時，附近 25 個場地掛「場地名 N 場」
  const near = M.view.dist < 1500 ? F.vis.map((o) => ({ o, d: Math.hypot(o.x - M.view.x, o.z - M.view.z) })).filter((p) => p.d < M.view.dist * 1.5).sort((p, q) => p.d - q.d).slice(0, 25) : [];
  if (F.sel && !near.some((p) => p.o === F.sel)) near.unshift({ o: F.sel });
  const ls = clamp(M.view.dist * 0.13, 4, 120);
  for (let i = 0; i < near.length; i++) {
    const o = near[i].o, txt = (o.v[0] || '場地') + ' ' + o.shows.length + ' 場';
    let sp = F.labels[i];
    if (!sp || sp.userData.t !== txt + o.col) { if (sp) { M.scene.remove(sp); sp.material.dispose(); } sp = F.labels[i] = label(txt, o.col); sp.userData.t = txt + o.col; M.scene.add(sp); }
    sp.visible = true; sp.position.set(o.x, o.top || 0, o.z); sp.scale.set(ls, ls * 0.1875, 1);
  }
  for (let i = near.length; i < F.labels.length; i++) if (F.labels[i]) F.labels[i].visible = false;
}
const texCache = new Map();
function label(text, col) {
  let t = texCache.get(text + col);
  if (!t) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const x = c.getContext('2d');
    x.font = '600 42px "Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
    const w = Math.min(500, x.measureText(text).width + 44);
    x.fillStyle = 'rgba(20,24,30,0.86)'; x.strokeStyle = col; x.lineWidth = 6;
    x.beginPath(); x.roundRect((512 - w) / 2, 10, w, 76, 20); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 49, 470);
    t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; texCache.set(text + col, t);
  }
  const sp = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, fog: false, transparent: true }));
  sp.center.set(0.5, 0); sp.renderOrder = 36;
  return sp;
}

// ---- 面板 ----
function fmt(min) { const d = new Date(min * 6e4 + 8 * 3600e3), p = (n) => String(n).padStart(2, '0'); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()); }
function fmtRange(s, t) { const a = fmt(s), b = fmt(t); return t - s > 1440 ? a.split(' ')[0] + '～' + b.split(' ')[0] : a + (t > s ? '–' + b.split(' ')[1] : ''); }
// 同一個活動的多個場次併成一筆（例如美術館每小時一場的導覽）
function groupShows(shows) {
  const m = new Map();
  for (const [e, s, t] of shows) { let g = m.get(e); if (!g) m.set(e, g = { e, list: [] }); g.list.push([s, t]); }
  return [...m.values()];
}
function when(list) {
  const day = (x) => fmt(x).split(' ')[0], tm = (x) => fmt(x).split(' ')[1], d0 = day(list[0][0]), d1 = day(list[list.length - 1][0]);
  if (d0 === d1) return d0 + ' ' + list.slice(0, 6).map((x) => tm(x[0])).join('、') + (list.length > 6 ? '…' : '') + '（' + list.length + ' 場）';
  return d0 + '～' + d1 + ' 共 ' + list.length + ' 場，最近 ' + tm(list[0][0]);
}
function panel() {
  for (const k of ['now', 'today', 'week', 'month']) $('fun_' + k).classList.toggle('on', F.range === k);
  $('funCats').innerHTML = GROUPS.map((g) => '<button data-c="' + g[0] + '" class="' + (F.cats.has(g[0]) ? 'on' : '') + '"><i style="background:' + g[2] + '"></i>' + g[1] + '</button>').join('');
  if (F.err) { $('funMeta').innerHTML = '<span style="color:#ff8d8d">' + esc(F.err) + '</span>'; $('funList').innerHTML = ''; return; }
  if (!F.data) { $('funMeta').textContent = '讀取中…'; return; }
  const total = F.vis.reduce((a, o) => a + o.shows.length, 0);
  $('funMeta').innerHTML = '<b>' + F.vis.length + '</b> 個場地、<b>' + total + '</b> 場（' + { now: '現在正在進行', today: '今天', week: '7 天內', month: '30 天內' }[F.range] + '）';
  if (F.sel) {
    const o = F.sel, ev = F.data.events;
    $('funList').innerHTML = '<div class="venue"><button id="funBack">← 回清單</button><b>' + esc(o.v[0]) + '</b><div class="s">' + esc(o.v[1]) + '</div></div>' +
      groupShows(o.shows).map(({ e, list }) => { const E = ev[e], g = groupOf(E[1]), [s, t] = list[0]; return '<div class="show"><div class="h"><i style="background:' + g[2] + '"></i><span class="tm">' + (list.length > 1 ? when(list) : fmtRange(s, t)) + '</span><span class="cat">' + esc(E[1]) + '</span></div><div class="t">' + esc(E[0]) + '</div>' +
        '<div class="s">' + (E[2] ? esc(E[2]) : E[4] ? '售票' : '免費或未註明') + (E[3] ? '　<a href="' + esc(E[3]) + '" target="_blank" rel="noopener">' + (E[4] ? '購票／詳情' : '詳情') + '</a>' : '') + '</div></div>'; }).join('');
    $('funBack').addEventListener('click', () => { F.sel = null; panel(); });
    return;
  }
  if (!F.vis.length) { $('funList').innerHTML = '<div class="none">這段時間沒有符合的活動，試試「7 天內」或打開更多類別。</div>'; return; }
  $('funList').innerHTML = F.vis.slice(0, 40).map((o, i) => { const E = F.data.events[o.shows[0][0]]; return '<div class="it" data-i="' + i + '"><div class="h"><i style="background:' + o.col + '"></i><b>' + esc(o.v[0]) + '</b><span class="n">' + o.shows.length + ' 場</span></div><div class="s">最近：' + fmtRange(o.shows[0][1], o.shows[0][2]) + '　' + esc(E[0]) + '</div></div>'; }).join('');
}
function select(o) {
  F.sel = o;
  if (o) { M.view.x = o.x; M.view.z = o.z; M.view.dist = Math.min(Math.max(M.view.dist, 120), 400); }
  panel();
}
$('funList').addEventListener('click', (e) => {
  if (e.target.closest('a') || e.target.closest('#funBack')) return;
  const it = e.target.closest('.it');
  if (it) select(F.vis[+it.dataset.i]);
});
$('funCats').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const c = b.dataset.c;
  if (F.cats.has(c) && F.cats.size === 1) for (const g of GROUPS) F.cats.add(g[0]);   // 全部關掉時，再按一次就全開
  else if (F.cats.size === GROUPS.length) { F.cats.clear(); F.cats.add(c); }          // 全開時按一個 = 只看這一類
  else if (F.cats.has(c)) F.cats.delete(c); else F.cats.add(c);
  F.sel = null; filter(); panel();
});
for (const k of ['now', 'today', 'week', 'month']) $('fun_' + k).addEventListener('click', () => { F.range = k; F.sel = null; filter(); panel(); $('fun_' + k).blur(); });
function toggle(on) {
  F.on = on;
  $('fun').style.display = on ? 'block' : 'none';
  $('funToggle').classList.toggle('on', on);
  if (on) { if (M.disaster && M.disaster.D.on) M.disaster.toggle(false); filter(); panel(); if (!F.data || Date.now() - F.last > 600000) load(); }
  else { F.sel = null; draw(); }
}
$('funToggle').addEventListener('click', () => { toggle(!F.on); $('funToggle').blur(); });
$('funClose').addEventListener('click', () => toggle(false));
// 打開災害示警時，娛樂地圖先收起來（兩個面板在同一邊）
document.addEventListener('click', (e) => { if (e.target && e.target.id === 'disToggle' && F.on) toggle(false); }, true);
// 點地圖上的場地
const prevClick = M.onClick;
M.onClick = (x, z) => {
  if (F.on) {
    let best = null, bd = clamp(M.view.dist * 0.05, 3, 60);
    for (const o of F.vis) { const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; best = o; } }
    if (best) { select(best); return true; }
  }
  return prevClick ? prevClick(x, z) : false;
};
M.onFrame.push(() => {
  draw();
  if (F.on && Date.now() - F.last > 600000 && !F.loading) { F.loading = true; load().finally(() => { F.loading = false; }); }
  if (F.on && F.range === 'now' && Date.now() - (F.ft || 0) > 60000) { F.ft = Date.now(); filter(); if (!F.sel) panel(); }
});
M.fun = { F, toggle, load };
};
