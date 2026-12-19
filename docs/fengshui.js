/* 風水模式：點一棟房子，依周圍的地形、水、道路與鄰近建築，用傳統「巒頭」（形勢派）的說法評一下格局。
   看的項目：坐向、後方有沒有靠山（玄武）、前方明堂開不開闊、有沒有水（朱雀）、左右護砂（青龍白虎）、
   路沖、天斬煞、壓迫、孤高、缺角。純屬傳統習俗的趣味解讀，沒有科學根據，也不是購屋建議。
   方向：x 往東、z 往南（z 越小越北）；1 單位 = 10 公尺。 */
window.TT_FENGSHUI = function (M) {
'use strict';
const T = M.T, $ = (id) => document.getElementById(id);
const EN = window.TT_LANG === 'en', L = (zh, en) => (EN ? en : zh);
const FS = { on: false, sel: null, grp: null, res: null };
const DIRS = EN ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
const dirName = (fx, fz) => DIRS[((Math.round(Math.atan2(fx, -fz) / (Math.PI / 4)) % 8) + 8) % 8];

// ---------------------------------------------------------------- 附近的資料
function tilesNear(x, z, r) {
  const ts = M.ts(), out = [];
  for (let i = Math.floor((x - r) / ts); i <= Math.floor((x + r) / ts); i++)
    for (let j = Math.floor((z - r) / ts); j <= Math.floor((z + r) / ts); j++) { const t = M.tiles.get(i + '_' + j); if (t) out.push(t); }
  return out;
}
function buildings(x, z, r) {
  const out = [];
  for (const t of tilesNear(x, z, r)) {
    if (!t.b) continue;
    for (const b of t.b) {
      const q = b[2], P = new Array(q.length);
      let cx = 0, cz = 0;
      for (let i = 0; i < q.length; i += 2) { P[i] = t.ox + q[i] * 0.01; P[i + 1] = t.oz + q[i + 1] * 0.01; cx += P[i]; cz += P[i + 1]; }
      cx /= q.length / 2; cz /= q.length / 2;
      if (Math.hypot(cx - x, cz - z) > r) continue;
      let rad = 0; for (let i = 0; i < P.length; i += 2) rad = Math.max(rad, Math.hypot(P[i] - cx, P[i + 1] - cz));
      const base = M.heightAt(cx, cz);
      out.push({ P, cx, cz, rad, h: b[0] * 0.01, base, top: base + b[0] * 0.01 });
    }
  }
  return out;
}
function roads(x, z, r) {
  const segs = [];
  for (const t of tilesNear(x, z, r)) {
    if (!t.r) continue;
    for (const rd of t.r) {
      if (rd[2] > 0) continue;                       // 高架橋不算（路沖講的是地面上的路）
      const q = rd[3], hw = Math.max(rd[1] * 0.01 * 0.5, 0.25);
      for (let i = 0; i + 3 < q.length; i += 2) segs.push([t.ox + q[i] * 0.01, t.oz + q[i + 1] * 0.01, t.ox + q[i + 2] * 0.01, t.oz + q[i + 3] * 0.01, hw, rd[0], i === 0, i + 4 >= q.length]);
    }
  }
  return segs.filter((s) => Math.min(Math.hypot(s[0] - x, s[1] - z), Math.hypot(s[2] - x, s[3] - z)) < r + 10);
}
const inPoly = (x, z, P) => { let ins = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const a = P[i + 1] > z, b = P[j + 1] > z; if (a !== b && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) ins = !ins; } return ins; };
const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)); return Math.hypot(ax + dx * t - px, az + dz * t - pz); };
// 一點是不是水：總覽的大水域、區塊裡的小水域、河流
let RVB = null;
function isWater(x, z, near) {
  if (M.inWater(x, z)) return true;
  for (const t of near) {
    if (t.wa) for (const w of t.wa) { const P = w.map((v, i) => (i & 1 ? t.oz : t.ox) + v * 0.01); if (inPoly(x, z, P)) return true; }
    if (t.rv) for (const rv of t.rv) { const q = rv[1], hw = rv[0] * 0.01 * 0.5 + 0.1; for (let i = 0; i + 3 < q.length; i += 2) if (segDist(x, z, t.ox + q[i] * 0.01, t.oz + q[i + 1] * 0.01, t.ox + q[i + 2] * 0.01, t.oz + q[i + 3] * 0.01) < hw) return true; }
  }
  if (!RVB) RVB = (M.OV.rv || []).map((rv) => { const q = rv[1]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); } const m = rv[0] * 0.5; return [x0 - m, x1 + m, z0 - m, z1 + m, rv]; });
  for (const [x0, x1, z0, z1, rv] of RVB) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; const q = rv[1], hw = rv[0] * 0.5; for (let i = 0; i + 3 < q.length; i += 2) if (segDist(x, z, q[i], q[i + 1], q[i + 2], q[i + 3]) < hw) return true; }
  return false;
}

// ---------------------------------------------------------------- 判讀
function analyse(B) {
  const P = B.P, cx = B.cx, cz = B.cz, H = B.h, base = B.base;
  // 主軸：最長的那條邊；四個候選正面方向（主軸的兩個法向與兩個方向）
  let ex = 1, ez = 0, best = 0;
  for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length, dx = P[j] - P[i], dz = P[j + 1] - P[i + 1], l = Math.hypot(dx, dz); if (l > best) { best = l; ex = dx / l; ez = dz / l; } }
  const cands = [[ez, -ex], [-ez, ex], [ex, ez], [-ex, -ez]];
  const segs = roads(cx, cz, 12);
  // 正面朝向最近的路（從房子中心往該方向，看多遠碰到路）；附近沒有路就朝向較低、較開闊的一側
  let face = null, fd = 1e9;
  for (const [fx, fz] of cands) {
    for (const s of segs) {
      if (s[5] > 5) continue;
      for (let k = 0; k <= 30; k++) { const d = B.rad * 0.5 + k * 0.25, x = cx + fx * d, z = cz + fz * d; if (segDist(x, z, s[0], s[1], s[2], s[3]) < s[4]) { if (d < fd) { fd = d; face = [fx, fz]; } break; } }
    }
  }
  if (!face) { let lo = 1e9; for (const c of cands) { const h = M.heightAt(cx + c[0] * 8, cz + c[1] * 8); if (h < lo - 0.05 || (Math.abs(h - lo) < 0.05 && c[1] > 0)) { lo = h; face = c; } } }
  const [fx, fz] = face, bx = -fx, bz = -fz, lx = fz, lz = -fx, rx = -fz, rz = fx;   // 前、後、左（青龍）、右（白虎）：人站在屋裡面向前方
  const near = buildings(cx, cz, 9).filter((o) => o.P !== P && Math.hypot(o.cx - cx, o.cz - cz) > 0.05);
  const tiles = tilesNear(cx, cz, 15);
  const cone = (o, dx, dz, cosMin) => { const vx = o.cx - cx, vz = o.cz - cz, l = Math.hypot(vx, vz) || 1; return (vx * dx + vz * dz) / l >= cosMin; };
  const terrRise = (dx, dz, ds) => { let m = -1e9; for (const d of ds) m = Math.max(m, M.heightAt(cx + dx * d, cz + dz * d) - base); return m; };
  const items = [];
  const add = (score, tag, zh, en, fix) => items.push({ score, tag, text: L(zh, en), fix: fix ? L(fix[0], fix[1]) : '' });

  // 坐向
  const facing = dirName(fx, fz), sitting = dirName(bx, bz);
  const southish = fz > 0.5;
  add(southish ? 6 : Math.abs(fz) < 0.5 ? 0 : -4, L('坐向', 'Orientation'),
    '坐' + sitting + '朝' + facing + (southish ? '：傳統最推崇的方位，冬暖夏涼、採光好。' : fz < -0.5 ? '：朝北，冬天迎著東北季風，採光較弱。' : '：東西向，夏天西曬要留意。'),
    'Sits ' + sitting + ', faces ' + facing + (southish ? ' — the classic favoured direction: good light, warm in winter.' : fz < -0.5 ? ' — facing north into the winter monsoon, less sunlight.' : ' — east/west facing; watch the afternoon sun.'),
    southish ? null : fz < -0.5 ? ['門口加擋風的玄關或植栽，室內多用暖色燈光。', 'Add a windbreak porch or plants by the door; use warm lighting inside.'] : ['西側加遮陽、窗簾或種樹。', 'Shade the west side with awnings, curtains or trees.']);

  // 玄武：後方靠山
  const backHill = terrRise(bx, bz, [5, 10, 20, 40, 70, 110, 150]);
  const backB = near.filter((o) => cone(o, bx, bz, 0.6) && Math.hypot(o.cx - cx, o.cz - cz) < 5 && o.top >= base + H * 0.9);
  if (backHill > 3) add(14, L('玄武', 'Black Tortoise'), '後方有山（高出約 ' + Math.round(backHill * 10) + ' 公尺），背有靠山，主穩定、有貴人。', 'Hills behind (about ' + Math.round(backHill * 10) + ' m higher): solid backing, stability and support.');
  else if (backB.length) add(9, L('玄武', 'Black Tortoise'), '後方有一樣高或更高的建築，城市裡也算有靠。', 'Equal or taller buildings behind act as an urban "backing mountain".');
  else add(-8, L('玄武', 'Black Tortoise'), '後方空曠、沒有靠山，傳統說法是做事少了支撐。', 'Nothing behind — no backing, said to mean less support.', ['後側種一排樹或高的植栽；屋內床頭、辦公椅背後靠實牆。', 'Plant a row of trees behind; put the bed head and office chair against a solid wall.']);

  // 朱雀：明堂與水
  const frontB = near.filter((o) => cone(o, fx, fz, 0.82));
  let fGap = 1e9; for (const o of frontB) fGap = Math.min(fGap, Math.hypot(o.cx - cx, o.cz - cz) - o.rad - B.rad * 0.5);
  const frontHill = terrRise(fx, fz, [5, 10, 20, 30]);
  if (fGap < 0.8) add(-10, L('明堂', 'Bright Hall'), '正前方很快就被建築擋住（約 ' + Math.max(0, Math.round(fGap * 10)) + ' 公尺），明堂狹窄、氣不暢。', 'Blocked right in front (about ' + Math.max(0, Math.round(fGap * 10)) + ' m): a cramped "bright hall".', ['門口保持乾淨明亮，加燈光；可用鏡面或淺色地坪讓空間感開闊。', 'Keep the entrance clean and well lit; light-coloured paving helps it feel open.']);
  else if (fGap > 3) add(10, L('明堂', 'Bright Hall'), '前方開闊（' + (fGap > 50 ? '一望無際' : '約 ' + Math.round(fGap * 10) + ' 公尺') + '），明堂寬廣、視野好。', 'Open in front (' + (fGap > 50 ? 'wide open' : 'about ' + Math.round(fGap * 10) + ' m') + '): a broad bright hall with good views.');
  else add(3, L('明堂', 'Bright Hall'), '前方有適度的空間，中規中矩。', 'A moderate open space in front.');
  if (frontHill > 2 && frontHill > backHill) add(-8, L('前高後低', 'High front'), '前方地勢比後方高，「前高後低」不利聚氣。', 'Ground rises in front more than behind — "high front, low back" is considered poor.', ['後方加高（圍牆、樹）平衡一下。', 'Raise the back with a wall or trees to balance it.']);
  let wF = 0, wB = 0;
  for (const d of [3, 8, 15, 30, 60, 100]) for (const a of [-0.5, 0, 0.5]) {
    const ca = Math.cos(a), sa = Math.sin(a);
    if (isWater(cx + (fx * ca - fz * sa) * d, cz + (fz * ca + fx * sa) * d, tiles)) wF = wF || d;
    if (d <= 15 && isWater(cx + (bx * ca - bz * sa) * d, cz + (bz * ca + bx * sa) * d, tiles)) wB = wB || d;
  }
  if (wF) add(wF <= 30 ? 12 : 7, L('朱雀', 'Vermilion Bird'), '前方 ' + (wF * 10) + ' 公尺內有水，「明堂聚水」，主財。', 'Water ' + (wF * 10) + ' m in front: water gathering in the bright hall, a sign of wealth.');
  if (wB) add(-6, L('背水', 'Water behind'), '房子後面緊鄰水，傳統說「背水」不穩。', 'Water right behind the house — traditionally seen as unstable.', ['後方以實牆、植栽區隔，臥室不要靠水那一側。', 'Screen the back with a wall or planting; keep bedrooms off the water side.']);

  // 青龍白虎：左右的高低（地形或建築）
  const side = (dx, dz) => { let m = terrRise(dx, dz, [3, 6, 10, 20]); for (const o of near) if (cone(o, dx, dz, 0.7) && Math.hypot(o.cx - cx, o.cz - cz) < 6) m = Math.max(m, o.top - base); return m; };
  const L1 = side(lx, lz), R1 = side(rx, rz);
  if (L1 < 0.5 && R1 < 0.5) add(-4, L('龍虎', 'Dragon & Tiger'), '左右兩側都空，少了青龍白虎的護衛，容易受風。', 'Both sides are open — no Green Dragon or White Tiger guarding the flanks.', ['兩側種樹或設圍牆。', 'Plant trees or build walls on both sides.']);
  else if (R1 > L1 + 1) add(-8, L('白虎抬頭', 'Tiger raised'), '右側（白虎）比左側（青龍）高，「白虎抬頭」，傳統說易有口舌是非。', 'The right (White Tiger) is higher than the left (Green Dragon) — "the tiger raises its head", said to bring disputes.', ['左側擺較高的櫃子或植栽；右側保持低調、少放雜物。', 'Put taller furniture or plants on the left; keep the right side low and tidy.']);
  else if (L1 >= R1) add(8, L('龍虎', 'Dragon & Tiger'), '左青龍不比右白虎低，「寧可青龍高萬丈」，格局有護。', 'Green Dragon (left) is at least as high as White Tiger (right) — well guarded.');
  else add(2, L('龍虎', 'Dragon & Tiger'), '左右高低相近，平穩。', 'Left and right are similar — balanced.');

  // 路沖：有一條路的延長線正對房子、在房子前面就斷了或轉彎
  // 只看道路真正的端點（路在這裡斷掉、通常是 T 字路口），延長線要穿過房子，而且再往前沒有同方向的路接續
  let chong = null;
  const along = (x, z, nx, nz) => segs.some((o) => { const ux = o[2] - o[0], uz = o[3] - o[1], l = Math.hypot(ux, uz) || 1; return Math.abs((ux * nx + uz * nz) / l) > 0.85 && segDist(x, z, o[0], o[1], o[2], o[3]) < o[4] + 0.15; });
  for (const s of segs) {
    for (const [ax, az, ex2, ez2, isEnd] of [[s[0], s[1], s[2], s[3], s[7]], [s[2], s[3], s[0], s[1], s[6]]]) {
      if (!isEnd || s[5] > 3) continue;                         // 巷弄、車道、步道不算，只看正式道路
      const ux = ex2 - ax, uz = ez2 - az, l = Math.hypot(ux, uz); if (l < 0.3) continue;
      const nx = ux / l, nz = uz / l, t = (cx - ex2) * nx + (cz - ez2) * nz, perp = Math.abs((cx - ex2) * nz - (cz - ez2) * nx);
      const gap = t - B.rad * 0.6;                                  // 路口到房子外牆大約多遠
      if (gap < 0.3 || gap > 8 || perp > Math.max(B.rad * 0.4, s[4])) continue;
      if (segDist(cx, cz, s[0], s[1], s[2], s[3]) < B.rad) continue;
      let cont = false;
      for (let d = 0.7; d < gap; d += 0.4) if (along(ex2 + nx * d, ez2 + nz * d, nx, nz)) { cont = true; break; }
      if (!cont && (!chong || gap < chong.d)) chong = { d: gap, ax: ex2, az: ez2 };
    }
  }
  if (chong) add(-14, L('路沖', 'Road rush'), '有條路正對著房子衝過來（約 ' + Math.round(chong.d * 10) + ' 公尺外的路口），是常見的「路沖」。', 'A road points straight at the house (junction about ' + Math.round(chong.d * 10) + ' m away) — the classic "road rush".', ['門口放屏風或一排盆栽擋一下，傳統上也有人放石敢當；臥室避開正對路的那面牆。', 'Screen the entrance with plants or a low wall (traditionally a "shigandang" stone); avoid bedrooms on that side.']);

  // 天斬煞：正前方兩棟高樓之間只留一條窄縫
  if (fGap > 1.5) {
    let lo = null, ro = null;
    for (const o of near) {
      const vx = o.cx - cx, vz = o.cz - cz, ahead = vx * fx + vz * fz, lat = vx * lx + vz * lz;
      if (ahead < 1 || ahead > 9 || o.h < Math.max(3, H)) continue;
      const edge = Math.abs(lat) - o.rad * 0.7;
      if (edge > 1.2 || edge < -0.1) continue;
      if (lat > 0 && (!lo || edge < lo)) lo = edge;
      if (lat < 0 && (!ro || edge < ro)) ro = edge;
    }
    if (lo != null && ro != null && lo + ro < 1.4) add(-10, L('天斬煞', 'Sky-cut'), '正前方兩棟高樓之間只留一條窄縫，形成「天斬煞」。', 'A narrow gap between two tall buildings right in front — the "sky-cut" sha.', ['對著縫的窗戶掛窗簾或放大型盆栽。', 'Use curtains or large plants on windows facing the gap.']);
  }

  // 壓迫與孤高
  const press = near.filter((o) => Math.hypot(o.cx - cx, o.cz - cz) - o.rad - B.rad < 2.5 && o.h > Math.max(H * 2, H + 3));
  if (press.length) add(-7, L('壓迫', 'Overbearing'), '緊鄰有明顯比自己高很多的大樓（' + Math.round(press[0].h * 10) + ' 公尺），有壓迫感。', 'A much taller tower right next door (' + Math.round(press[0].h * 10) + ' m) — an oppressive presence.', ['靠大樓那側多用淺色、明亮的照明。', 'Use light colours and bright lighting on that side.']);
  const ring = near.filter((o) => Math.hypot(o.cx - cx, o.cz - cz) < 6);
  if (H > 4 && ring.length >= 3 && ring.every((o) => o.h < H * 0.4)) add(-5, L('孤高', 'Standing alone'), '比四周高出許多，「孤峰獨秀」，四面受風、不易聚氣。', 'Far taller than everything around — exposed to wind from all sides.', ['頂樓與高樓層加強擋風、窗戶不要全面落地。', 'Shelter the upper floors from wind.']);

  // 形狀：缺角
  let area = 0; for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length; area += P[i] * P[j + 1] - P[j] * P[i + 1]; } area = Math.abs(area) / 2;
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let i = 0; i < P.length; i += 2) { const u = P[i] * ex + P[i + 1] * ez, v = -P[i] * ez + P[i + 1] * ex; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
  const fill = area / Math.max(1e-6, (a1 - a0) * (b1 - b0));
  if (fill < 0.72) add(-5, L('缺角', 'Missing corner'), '平面不方正（約 ' + Math.round(fill * 100) + '% 填滿外接矩形），傳統說「缺角」。', 'Irregular footprint (' + Math.round(fill * 100) + '% of its bounding box) — a "missing corner".', ['缺的那角可放植栽或燈光補足。', 'Fill the missing corner with plants or a light.']);
  else if (fill > 0.9) add(4, L('方正', 'Regular shape'), '平面方正，格局完整。', 'A neat, regular footprint.');

  const total = Math.max(0, Math.min(100, Math.round(60 + items.reduce((s, it) => s + it.score, 0))));
  const grade = total >= 85 ? L('上上之選', 'Excellent') : total >= 72 ? L('吉', 'Good') : total >= 58 ? L('平', 'Fair') : L('宜化解', 'Needs remedies');
  return { items, total, grade, face: [fx, fz], dirs: { f: [fx, fz], b: [bx, bz], l: [lx, lz], r: [rx, rz] }, chong, B, H };
}

// ---------------------------------------------------------------- 畫在地圖上
function label(text, color) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), f = 'bold 44px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  x.font = f; const w = Math.ceil(x.measureText(text).width) + 30; cv.width = w; cv.height = 64;
  x.font = f; x.fillStyle = 'rgba(15,23,33,0.78)'; x.beginPath(); x.roundRect(0, 0, w, 64, 14); x.fill();
  x.fillStyle = color; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(text, w / 2, 33);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.renderOrder = 20; s.userData.aspect = w / 64; return s;
}
function clear() { if (FS.grp) { FS.grp.traverse((o) => { if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.geometry) o.geometry.dispose(); }); M.scene.remove(FS.grp); FS.grp = null; } }
function draw(res) {
  clear();
  const g = new T.Group(), B = res.B, top = B.top + 0.05;
  // 房子外框（亮黃色）
  const pts = []; for (let i = 0; i < B.P.length; i += 2) pts.push(new T.Vector3(B.P[i], top, B.P[i + 1]));
  const outline = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xffd23f, depthTest: false }));
  outline.renderOrder = 19; g.add(outline);
  const R = Math.max(2.2, B.rad * 1.8), y = B.base + Math.max(B.h, 1) * 0.6;
  const four = [['f', L('朱雀', 'Vermilion Bird'), '#ff5a4a'], ['b', L('玄武', 'Black Tortoise'), '#c9d3df'], ['l', L('青龍', 'Green Dragon'), '#4cd889'], ['r', L('白虎', 'White Tiger'), '#ffffff']];
  for (const [k, name, c] of four) {
    const [dx, dz] = res.dirs[k];
    const a = new T.ArrowHelper(new T.Vector3(dx, 0, dz), new T.Vector3(B.cx + dx * B.rad * 0.6, y, B.cz + dz * B.rad * 0.6), R - B.rad * 0.6, new T.Color(c).getHex(), 0.6, 0.35);
    a.traverse((o) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 19; } });
    g.add(a);
    const s = label(name, c); s.position.set(B.cx + dx * (R + 0.9), y + 0.3, B.cz + dz * (R + 0.9)); s.userData.base = 0.9; g.add(s);
  }
  if (res.chong) {
    const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(res.chong.ax, M.heightAt(res.chong.ax, res.chong.az) + 0.3, res.chong.az), new T.Vector3(B.cx, y, B.cz)]), new T.LineDashedMaterial({ color: 0xff3030, dashSize: 0.4, gapSize: 0.25, depthTest: false }));
    l.computeLineDistances(); l.renderOrder = 19; g.add(l);
    const s = label(L('路沖', 'Road rush'), '#ff5a4a'); s.position.set(res.chong.ax, M.heightAt(res.chong.ax, res.chong.az) + 1.2, res.chong.az); s.userData.base = 0.8; g.add(s);
  }
  M.scene.add(g); FS.grp = g;
}
// 標籤跟著鏡頭距離縮放，遠近都看得清楚
M.onFrame.push(() => {
  if (!FS.grp) return;
  const k = Math.max(0.6, M.view.dist * 0.035);
  for (const s of FS.grp.children) if (s.isSprite) s.scale.set(s.userData.aspect * s.userData.base * k, s.userData.base * k, 1);
});

// ---------------------------------------------------------------- 面板
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function panel() {
  const r = FS.res;
  if (!r) { $('fsBody').innerHTML = '<div class="hint">' + L('點地圖上任一棟房子，看看它的風水格局。', 'Click any building on the map to read its feng shui.') + '</div>'; return; }
  const col = r.total >= 72 ? '#5fd38a' : r.total >= 58 ? '#f5d020' : '#ff7a5a';
  let h = '<div class="fsScore"><span style="color:' + col + '">' + r.total + '</span><b>' + esc(r.grade) + '</b><i>' + L('樓高約 ', 'Height ~') + Math.round(r.H * 10) + L(' 公尺', ' m') + '</i></div>';
  const sorted = r.items.slice().sort((a, b) => a.score - b.score);
  for (const it of sorted) {
    const c = it.score > 2 ? 'good' : it.score < -2 ? 'bad' : 'mid';
    h += '<div class="fsItem ' + c + '"><b>' + esc(it.tag) + '</b> ' + esc(it.text) + (it.fix ? '<div class="fix">' + L('化解：', 'Remedy: ') + esc(it.fix) + '</div>' : '') + '</div>';
  }
  $('fsBody').innerHTML = h;
}
function select(B) {
  const res = analyse(B);
  FS.res = res; FS.sel = B;
  draw(res); panel();
}
function toggle(on) {
  FS.on = on;
  $('fs').style.display = on ? 'block' : 'none';
  $('fsToggle').classList.toggle('on', on);
  if (on) {
    if (M.fun && M.fun.F.on) M.fun.toggle(false);
    if (M.disaster && M.disaster.D.on) M.disaster.toggle(false);
    panel();
  } else { clear(); FS.res = null; FS.sel = null; }
}
if (EN) {
  $('fsToggle').textContent = 'Feng Shui'; $('fsToggle').title = 'Click a building to read its feng shui (traditional landform school, for fun)';
  $('fs').querySelector('.row b').textContent = 'Feng Shui';
  $('fs').querySelector('.src').textContent = 'A playful reading based on terrain, water, roads and nearby buildings, following the traditional "landform" school. Folk custom only — no scientific basis and not property advice. The facing is guessed from the side nearest a road.';
}
$('fsToggle').addEventListener('click', () => { toggle(!FS.on); $('fsToggle').blur(); });
$('fsClose').addEventListener('click', () => toggle(false));
document.addEventListener('click', (e) => { if (e.target && (e.target.id === 'disToggle' || e.target.id === 'funToggle') && FS.on) toggle(false); }, true);
const prevClick = M.onClick;
M.onClick = (x, z) => {
  if (FS.on) {
    const list = buildings(x, z, 4);
    let pick = list.find((o) => inPoly(x, z, o.P));
    if (!pick) { let bd = 1.2; for (const o of list) { const d = Math.hypot(o.cx - x, o.cz - z) - o.rad * 0.5; if (d < bd) { bd = d; pick = o; } } }
    if (pick) select(pick);
    else M.toast(L('這裡沒有房子，點近一點或拉近一些再點', 'No building here — zoom in and click a building'));
    return true;
  }
  return prevClick ? prevClick(x, z) : false;
};
M.fengshui = { FS, toggle, analyse, buildings, select };
};
