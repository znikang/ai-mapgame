/* 選舉模式：在實景地圖上打一場十分鐘的虛構選舉（橘隊對紫隊，候選人與政黨都是虛構的）。
   玩家只做一件事：花經費把助選員或宣傳車放到地圖上，其他全部自動。
   這個檔案獨立於 map.js，透過 window.TTMAP 取得地圖資料；不開選舉模式時完全不執行。

   三層因子：
   1. 選民：每棟房子的人口、類型、在意哪些議題、投票意願，都由地圖資料推出來。
   2. 議題：交通、房價、綠地、治安、防災。開局選兩個主打，助選員到在意這些議題的房子才有效。
   3. 知名度與好感度分開算：宣傳車衝知名度，拜票才有好感度；只有知名度不會有票。
   經費來源：政黨補助（固定）、小額捐款（每拜票一戶）、募款（依支持戶數，遞減）。 */
window.TT_ELECTION = function (M) {
'use strict';
const T = M.T, $ = (id) => document.getElementById(id), clamp = M.clamp;
const ISSUES = ['交通', '房價', '綠地', '治安', '防災'];
const NAMES = ['橘隊', '紫隊'], COLS = [M.col(0.95, 0.5, 0.1), M.col(0.55, 0.3, 0.85)], CSS = ['#f08a1c', '#9a62e0'];
const ROUND = 600, COST = { walk: 30, truck: 80 }, CELL = 25;       // 一輪 600 秒；「里」用 250 公尺見方的格子代替
const E = { on: false, running: false, t: 0, houses: [], units: [], trucks: [], money: [100, 100], issues: [[0, 1], [2, 3]], place: null, cx: 0, cz: 0, ai: 4, tick: 0, fund: 0, flag: 0, saved: null, truckMesh: null, log: '' };

// ---- 選民：把戰場範圍內的房子整理成一份名單 ----
function buildHouses() {
  const TS = M.ts(), R = 55, H = [];
  const stations = (M.OV.st || []).filter((s) => Math.hypot(s[1] - E.cx, s[2] - E.cz) < 400);
  for (const t of M.tiles.values()) {
    if (!t.b || !t.over) continue;
    const c = M.tileCentres(t);
    for (let i = 0; i < t.b.length; i++) {
      const x = c[i * 4], z = c[i * 4 + 1], hgt = t.b[i][0] / 10, r = c[i * 4 + 2];        // hgt：公尺
      if (t.over[i] === -2 || hgt < 4.5 || Math.hypot(x - E.cx, z - E.cz) > R) continue;
      const cls = t.b[i][1] >> 6, seed = t.b[i][1] & 63, floors = Math.max(1, Math.round(hgt / 3.2)), area = r * r * 400;   // area：平方公尺
      if (cls === 3 || cls === 4 || cls === 7) continue;                                 // 工廠、廟、棚子沒有住戶
      // 人口：樓層數乘以樓地板面積；商辦與學校的「住戶」少很多
      const pop = Math.max(2, Math.round(floors * area / 45 * (cls === 2 ? 0.15 : cls === 5 || cls === 6 ? 0.1 : 1)));
      let ds = 1e9;
      for (const s of stations) ds = Math.min(ds, Math.hypot(s[1] - x, s[2] - z));
      const old = floors <= 5 && area < 400;                                              // 矮的老公寓、連棟
      // 各議題的在意程度（0 ~ 1）：由地段與房子本身推出來，再加一點每戶的個性
      const j = (k) => ((seed * 37 + k * 101) % 64) / 64 * 0.3;
      const w = [
        clamp((ds - 25) / 60, 0, 1) * 0.8 + j(1),                                         // 交通：離車站越遠越在意
        (floors >= 8 ? 0.7 : floors >= 6 ? 0.45 : 0.15) + j(2),                           // 房價：新大樓、年輕住戶
        clamp(1 - (t.treeKinds ? 0.3 : 0) - (M.heightAt(x, z) > 3 ? 0.4 : 0), 0, 1) * 0.5 + j(3),   // 綠地：密集的平地市區
        (old ? 0.7 : 0.2) + j(4),                                                         // 治安：巷弄裡的老社區
        (M.inWater(x + 6, z) || M.inWater(x - 6, z) || M.inWater(x, z + 6) || M.inWater(x, z - 6) ? 0.8 : M.heightAt(x, z) > 4 ? 0.6 : 0.1) + j(5),   // 防災：河邊與山坡
      ].map((v) => clamp(v, 0, 1));
      H.push({ key: t.key + ':' + i, x, z, r, pop, w, old, turnout: 0.5 + (old ? 0.18 : 0) + j(6) * 0.4, aware: [0, 0], like: [0, 0], visits: [0, 0], claim: [0, 0], cell: Math.floor((x - E.cx + 500) / CELL) + ',' + Math.floor((z - E.cz + 500) / CELL), flag: 0 });
    }
  }
  return H;
}
// 某一隊的主打議題跟這戶人家對不對味（0.25 ~ 1）
const match = (h, tm) => 0.25 + 0.75 * (h.w[E.issues[tm][0]] + h.w[E.issues[tm][1]]) / 2;

// ---- 放東西 ----
function spend(tm, kind, x, z) {
  if (!E.running || E.money[tm] < COST[kind]) return false;
  if (Math.hypot(x - E.cx, z - E.cz) > 60) { if (tm === 0) M.toast('這裡超出選區了'); return false; }
  E.money[tm] -= COST[kind];
  if (kind === 'walk') for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; E.units.push({ team: tm, x: x + Math.cos(a) * 0.4, z: z + Math.sin(a) * 0.4, yaw: 0, hp: 1, die: 0, bob: k, hit: 0, life: 90, goal: null, work: 0 }); }
  else {
    // 宣傳車：從最近的大馬路出發，沿路亂逛一分鐘
    let best = -1, bi = 0, bd = 1e9;
    M.OV.r.forEach((r, ri) => { const q = r[2]; for (let i = 0; i < q.length; i += 2) { const d = Math.abs(q[i] - x) + Math.abs(q[i + 1] - z); if (d < bd) { bd = d; best = ri; bi = i >> 1; } } });
    if (best < 0) return false;
    E.trucks.push({ team: tm, ri: best, vi: Math.min(bi, (M.OV.r[best][2].length >> 1) - 2), dir: 1, t: 0, x, z, yaw: 0, life: 60, pulse: 0 });
  }
  return true;
}

// ---- 每一幀 ----
function step(dt) {
  if (!E.running) return;
  const sprint = E.t > ROUND - 120;                                                       // 最後兩分鐘衝刺：效果加倍、不再退燒
  E.t += dt;
  for (let tm = 0; tm < 2; tm++) E.money[tm] += 2 * dt;                                   // 政黨補助
  // 助選員：找一戶還沒完全支持自己的人家，走過去拜票兩秒
  for (const u of E.units) {
    u.life -= dt;
    if (u.life <= 0) { u.hp = 0; u.die += dt; continue; }
    if (!u.goal) {
      let best = null, bs = -1e9;
      for (const h of E.houses) {
        if (h.like[u.team] > 0.85 || h.claim[u.team] >= 1) continue;
        const d = Math.hypot(h.x - u.x, h.z - u.z);
        if (d > 30) continue;
        const sc = match(h, u.team) * Math.sqrt(h.pop) * (1 - h.like[u.team]) / (4 + d) - h.visits[u.team] * 0.4;   // 對味、人多、還沒拿下、近的優先；拜訪太多次的扣分
        if (sc > bs) { bs = sc; best = h; }
      }
      if (!best) { u.bob += dt * 3; continue; }
      u.goal = best; best.claim[u.team]++; u.work = 0;
    }
    const h = u.goal, dd = Math.hypot(h.x - u.x, h.z - u.z), reach = h.r + 0.45;
    u.yaw = Math.atan2(h.x - u.x, h.z - u.z);
    if (dd > reach) { const st = Math.min(0.9 * dt, dd - reach); u.x += (h.x - u.x) / dd * st; u.z += (h.z - u.z) / dd * st; u.bob += dt * 10; continue; }
    u.work += dt; u.bob += dt * 5;
    if (u.work >= 2) {
      const tm = u.team, k = (sprint ? 2 : 1) * match(h, tm);
      h.visits[tm]++;
      h.aware[tm] = Math.min(1, h.aware[tm] + 0.5);
      // 越熟越難拉；同一戶被拜訪超過三次開始反感
      h.like[tm] = clamp(h.like[tm] + (h.visits[tm] > 3 ? -0.06 : 0.3 * k * (1 - h.like[tm])), 0, 1);
      h.like[1 - tm] *= 0.92;
      E.money[tm] += 3;                                                                   // 小額捐款
      h.claim[tm]--; u.goal = null;
    }
  }
  for (let i = E.units.length - 1; i >= 0; i--) if (E.units[i].hp <= 0 && E.units[i].die > 1) { const g = E.units[i].goal; if (g) g.claim[E.units[i].team]--; E.units.splice(i, 1); }
  // 宣傳車：沿路走，每半秒讓周圍 30 公尺內的住戶知名度上升
  for (const c of E.trucks) {
    c.life -= dt;
    let move = 1.6 * dt;
    for (let g = 0; g < 6 && move > 0; g++) {
      const q = M.OV.r[c.ri][2], n = q.length >> 1, b = c.vi + c.dir;
      if (b < 0 || b >= n) { c.dir = -c.dir; c.t = 0; continue; }
      const ax = q[c.vi * 2], az = q[c.vi * 2 + 1], bx = q[b * 2], bz = q[b * 2 + 1], L = Math.hypot(bx - ax, bz - az) || 1e-6;
      c.t += move / L;
      if (c.t < 1) { c.x = ax + (bx - ax) * c.t; c.z = az + (bz - az) * c.t; c.yaw = Math.atan2(bx - ax, bz - az); move = 0; break; }
      move = (c.t - 1) * L; c.t = 0; c.vi = b;
      const opts = M.WALKER.nodes.get(q[b * 2] + ',' + q[b * 2 + 1]) || [];
      // 盡量留在選區裡：往選區中心方向的路優先
      let best = null, bs = 1e9;
      for (let k = 0; k < opts.length; k += 2) for (const dir of [-1, 1]) {
        const q2 = M.OV.r[opts[k]][2], v = opts[k + 1] + dir;
        if (v < 0 || v >= q2.length >> 1) continue;
        const s2 = Math.max(0, Math.hypot(q2[v * 2] - E.cx, q2[v * 2 + 1] - E.cz) - 40) * 3 + Math.random() * 20 + (opts[k] === c.ri && dir === -c.dir ? 30 : 0);
        if (s2 < bs) { bs = s2; best = [opts[k], opts[k + 1], dir]; }
      }
      if (best) { c.ri = best[0]; c.vi = best[1]; c.dir = best[2]; }
    }
    c.pulse += dt;
    if (c.pulse >= 0.5) {
      c.pulse = 0;
      for (const h of E.houses) if (Math.abs(h.x - c.x) < 3 && Math.abs(h.z - c.z) < 3) { h.aware[c.team] = Math.min(1, h.aware[c.team] + 0.1 * (sprint ? 2 : 1)); h.like[c.team] = Math.min(1, h.like[c.team] + 0.012 * match(h, c.team)); }
    }
  }
  E.trucks = E.trucks.filter((c) => c.life > 0);
  // 每 5 秒：退燒（知名度掉得快、好感度掉得慢）；每 10 秒：募款
  E.tick += dt;
  if (E.tick >= 5) { E.tick = 0; if (!sprint) for (const h of E.houses) for (let tm = 0; tm < 2; tm++) { h.aware[tm] *= 0.97; h.like[tm] *= 0.992; } }
  E.fund += dt;
  if (E.fund >= 10) { E.fund = 0; for (let tm = 0; tm < 2; tm++) { let n = 0; for (const h of E.houses) if (h.like[tm] > 0.5 && h.like[tm] > h.like[1 - tm]) n++; E.money[tm] += 4 * Math.sqrt(n); } }
  // 電腦對手（紫隊）：有錢就放，挑「人多、對味、自己還沒經營」的地方；偶爾放宣傳車
  E.ai -= dt;
  if (E.ai <= 0) {
    E.ai = 5 + Math.random() * 5;
    const truck = E.money[1] >= COST.truck && Math.random() < 0.3;
    if (truck || E.money[1] >= COST.walk) {
      let best = null, bs = -1;
      for (let k = 0; k < 40; k++) { const h = E.houses[Math.floor(Math.random() * E.houses.length)]; if (!h) break; const sc = match(h, 1) * Math.sqrt(h.pop) * (1 - h.like[1]) * (0.6 + h.like[0]); if (sc > bs) { bs = sc; best = h; } }
      if (best) spend(1, truck ? 'truck' : 'walk', best.x, best.z);
    }
  }
  // 旗子：好感度明顯領先的那一隊插旗（每兩秒更新一次）
  E.flag += dt;
  if (E.flag >= 2) {
    E.flag = 0;
    for (const h of E.houses) { const f = h.like[0] - h.like[1] > 0.12 ? 1 : h.like[1] - h.like[0] > 0.12 ? 2 : 0; if (f !== h.flag) { h.flag = f; if (f) M.OWN.set(h.key, f); else M.OWN.delete(h.key); M.FLAGS.dirty = true; } }
    hud();
  }
  M.ARMY.units = E.units;
  drawTrucks();
  if (E.t >= ROUND) finish();
}

// 目前如果投票，各隊拿幾票。回傳 { votes, cells: Map(格子 -> [票, 票]) }
function tally() {
  const rain = { rain: 0.8, snow: 0.7, overcast: 0.95 }[M.getWeather()] || 1, votes = [0, 0], cells = new Map();
  for (const h of E.houses) {
    // 票 = 人口 × 投票意願 × 兩隊好感度的相對比例；沒聽過你的人不會投你（知名度是上限）
    const a = [h.like[0] * (0.3 + 0.7 * h.aware[0]), h.like[1] * (0.3 + 0.7 * h.aware[1])], tot = a[0] + a[1] + 0.35;
    const turnout = h.turnout * (h.old ? 1 - (1 - rain) * 0.4 : rain) * (0.55 + 0.45 * Math.max(h.aware[0], h.aware[1]));
    let c = cells.get(h.cell);
    if (!c) cells.set(h.cell, c = [0, 0]);
    for (let tm = 0; tm < 2; tm++) { const v = h.pop * turnout * a[tm] / tot; votes[tm] += v; c[tm] += v; }
  }
  return { votes, cells };
}
function finish() {
  E.running = false;
  const r = tally();
  let won = [0, 0], rows = '';
  [...r.cells.values()].filter((c) => c[0] + c[1] > 5).forEach((c, i) => { const w = c[0] >= c[1] ? 0 : 1; won[w]++; rows += '<div><span>第 ' + (i + 1) + ' 里</span><b style="color:' + CSS[0] + '">' + Math.round(c[0]) + '</b> ： <b style="color:' + CSS[1] + '">' + Math.round(c[1]) + '</b></div>'; });
  const w = won[0] !== won[1] ? (won[0] > won[1] ? 0 : 1) : (r.votes[0] >= r.votes[1] ? 0 : 1);
  E.log = NAMES[w] + '當選';
  $('elecResult').innerHTML = '<h3 style="color:' + CSS[w] + '">' + NAMES[w] + '當選！</h3><p>贏得的里：<b style="color:' + CSS[0] + '">' + won[0] + '</b> ： <b style="color:' + CSS[1] + '">' + won[1] + '</b>　總票數：' + Math.round(r.votes[0]) + ' ： ' + Math.round(r.votes[1]) + '</p><div class="rows">' + rows + '</div><button id="elecAgain">再選一次</button>';
  $('elecResult').style.display = 'block';
  $('elecAgain').addEventListener('click', () => { $('elecResult').style.display = 'none'; setup(); });
  hud();
}

// ---- 畫面 ----
function drawTrucks() {
  if (!E.truckMesh) {
    E.truckMesh = new T.InstancedMesh(new T.BoxGeometry(0.34, 0.3, 0.7), new T.MeshStandardMaterial({ roughness: 0.6 }), 64);
    E.truckMesh.frustumCulled = false; E.truckMesh.setColorAt(0, COLS[0]); M.scene.add(E.truckMesh);
  }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = clamp(M.view.dist * 0.03, 1, 12);
  E.trucks.forEach((c, i) => { m4.compose(new T.Vector3(c.x, M.heightAt(c.x, c.z) + 0.17 * s, c.z), q.setFromAxisAngle(up, c.yaw), new T.Vector3(s, s, s)); E.truckMesh.setMatrixAt(i, m4); E.truckMesh.setColorAt(i, COLS[c.team]); });
  E.truckMesh.count = E.trucks.length;
  E.truckMesh.instanceMatrix.needsUpdate = true;
  if (E.truckMesh.instanceColor) E.truckMesh.instanceColor.needsUpdate = true;
}
function hud() {
  if (!E.on) return;
  const left = Math.max(0, ROUND - E.t), r = E.houses.length ? tally() : { votes: [0, 0] }, tot = r.votes[0] + r.votes[1] || 1, p = Math.round(r.votes[0] / tot * 100);
  $('elecTime').textContent = E.running ? Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0') + (left < 120 ? '　最後衝刺！' : '') : (E.log || '尚未開始');
  $('elecMoney').textContent = '經費 ' + Math.floor(E.money[0]);
  $('elecPoll').style.background = 'linear-gradient(90deg,' + CSS[0] + ' ' + p + '%,' + CSS[1] + ' ' + p + '%)';
  $('elecPoll').textContent = r.votes[0] + r.votes[1] > 1 ? '民調 ' + p + ' ： ' + (100 - p) : '還沒有人表態';
  for (const k of ['walk', 'truck']) { const b = $('elec_' + k); b.disabled = !E.running || E.money[0] < COST[k]; b.classList.toggle('on', E.place === k); }
}
function setup() {
  E.cx = M.view.x; E.cz = M.view.z;
  E.houses = buildHouses();
  E.units = []; E.trucks = []; E.money = [100, 100]; E.t = 0; E.tick = 0; E.fund = 0; E.ai = 4; E.place = null; E.log = '';
  M.OWN.clear(); M.CAP.clear(); M.FLAGS.dirty = true;
  M.ARMY.units = E.units;
  const pick = [...document.querySelectorAll('#elecIssues input:checked')].map((i) => +i.value);
  E.issues[0] = pick.length >= 2 ? pick.slice(0, 2) : [0, 1];
  const rest = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
  E.issues[1] = rest.slice(0, 2);                                                         // 電腦隨機選兩個
  if (E.houses.length < 30) { M.toast('這附近房子太少，請拉近到市區再開始'); E.running = false; hud(); return; }
  E.running = true;
  M.toast('選區：畫面中央周圍 ' + E.houses.length + ' 戶　對手主打：' + ISSUES[E.issues[1][0]] + '、' + ISSUES[E.issues[1][1]]);
  hud();
}
function toggle(on) {
  E.on = on;
  $('elec').style.display = on ? 'block' : 'none';
  $('army').style.display = on ? 'none' : '';
  $('elecToggle').classList.toggle('on', on);
  M.ARMY.external = on;
  if (on) { E.saved = [M.TEAM_COL[0].clone(), M.TEAM_COL[1].clone(), M.ARMY.units]; M.TEAM_COL[0].copy(COLS[0]); M.TEAM_COL[1].copy(COLS[1]); M.ARMY.units = E.units; hud(); }
  else { E.running = false; E.units = []; E.trucks = []; drawTrucks(); $('elecResult').style.display = 'none'; M.TEAM_COL[0].copy(E.saved[0]); M.TEAM_COL[1].copy(E.saved[1]); M.ARMY.units = []; M.OWN.clear(); M.FLAGS.dirty = true; }
}
// 點地圖：放兵模式下就放；否則顯示點到的那戶人家在意什麼
M.onClick = (x, z) => {
  if (!E.on) return false;
  if (E.place) { if (spend(0, E.place, x, z)) hud(); return true; }
  let best = null, bd = 2.5;
  for (const h of E.houses) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; best = h; } }
  if (best) M.toast('約 ' + best.pop + ' 人　在意：' + best.w.map((v, i) => [v, ISSUES[i]]).sort((a, b) => b[0] - a[0]).slice(0, 2).map((e) => e[1]).join('、') + '　好感 ' + Math.round(best.like[0] * 100) + ' ： ' + Math.round(best.like[1] * 100));
  return true;
};
M.onFrame.push(step);
$('elecIssues').innerHTML = ISSUES.map((n, i) => '<label><input type="checkbox" value="' + i + '"' + (i < 2 ? ' checked' : '') + '>' + n + '</label>').join('');
$('elecIssues').addEventListener('change', (e) => { const on = [...document.querySelectorAll('#elecIssues input:checked')]; if (on.length > 2) e.target.checked = false; });
$('elecToggle').addEventListener('click', () => { toggle(!E.on); $('elecToggle').blur(); });
$('elecStart').addEventListener('click', () => { setup(); $('elecStart').blur(); });
for (const k of ['walk', 'truck']) $('elec_' + k).addEventListener('click', () => { E.place = E.place === k ? null : k; hud(); $('elec_' + k).blur(); });
M.election = { E, spend, step, tally, setup, toggle, finish, ROUND };
};
