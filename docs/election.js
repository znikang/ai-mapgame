/* 選舉模式：在實景地圖上打一場三分鐘的虛構選舉（兩回合競選＋開票夜）（橘隊對紫隊，候選人與政黨都是虛構的）。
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
const ISSUES = ['交通', '房價', '綠地', '治安', '防災', '停車', '都更', '托育', '長照', '攤販', '噪音', '單車'];
const NI = ISSUES.length, PICK = 6;                 // 議題庫十二個，每一場抽六個當這個選區的議題
// 每個議題有兩種相反的立場，每戶人家偏向其中一邊。講對立場才加分；
// 同一位候選人對不同的人講相反的立場就是「說謊」，兩種說法靠口碑傳到同一個地方時會穿幫。
const STANCE = [['拓寬道路', '人行優先'], ['壓低房價', '保住房價'], ['多蓋公園', '多蓋住宅'], ['多裝監視器', '保護隱私'], ['加高堤防', '疏洪還地'],
  ['多蓋停車場', '收費管制'], ['加速改建', '保留老屋'], ['多設公托', '發放津貼'], ['社區據點', '居家補助'], ['開放擺攤', '嚴格管理'], ['嚴格取締', '彈性處理'], ['多畫車道', '保留車位']];
// 最多四位候選人：第一位是玩家，其餘是電腦。名字、隊伍與顏色都是虛構的
const NAMES = ['橘隊', '紫隊', '粉隊', '棕隊'], COLS = [M.col(0.95, 0.5, 0.1), M.col(0.55, 0.3, 0.85), M.col(0.93, 0.4, 0.62), M.col(0.5, 0.33, 0.2)], CSS = ['#f08a1c', '#9a62e0', '#ee66a0', '#86562f'];
const Z = () => new Array(E.n).fill(0);
// 一場 3 分鐘：前兩分鐘是兩個回合的競選（每回合一分鐘，熱門議題各不同），最後一分鐘是開票夜。
// 內部用 600「秒」跑競選的進度（E.speed = 5 倍速 = 實際 120 秒），開票夜用實際秒數
const HALF = 300, COUNT = 60;
// 六種可以放的人：助選員、老師、牙醫、律師、里長、宣傳車
const KINDS = ['walk', 'teacher', 'dentist', 'lawyer', 'chief', 'truck'];
const JOB = { walk: '助選員', teacher: '老師', dentist: '牙醫', lawyer: '律師', chief: '里長', truck: '宣傳車' };
const TALKS = { walk: 1, teacher: 1, dentist: 1, truck: 1 };       // 這幾種會講議題；律師、里長不談政見
const ROUND = 600, COST = { walk: 10, teacher: 15, dentist: 20, lawyer: 25, chief: 50, truck: 80 }, CELL = 25, RADIUS = 80;   // 選區半徑 800 公尺       // 一輪 600 秒；「里」用 250 公尺見方的格子代替
const E = { phase: 'idle', round: 1, hot: -1, law: [0, 0, 0, 0], chiefs: [], final: null, cells: [], ct: 0, cspeed: 1, boo: [0, 0, 0, 0], marks: [], speed: 10 / 3, on: false, running: false, t: 0, houses: [], units: [], trucks: [], n: 3, money: [100, 100, 100], act: [0, 1, 2, 3, 4, 5], place: null, cx: 0, cz: 0, groups: [], ai: [0, 4, 6, 8], trust: [1, 1, 1, 1], said: [], caught: [0, 0, 0, 0], rumor: 0, lastToast: 0, tick: 0, fund: 0, flag: 0, saved: null, truckMesh: null, log: '' };

// ---- 選民：把戰場範圍內的房子整理成一份名單 ----
function buildHouses() {
  const R = RADIUS, H = [];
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
        (old ? 0.65 : floors >= 8 ? 0.2 : 0.4) + j(7),                                    // 停車：沒有地下室的老公寓
        (old ? 0.75 : floors <= 7 ? 0.35 : 0.05) + j(8),                                  // 都更：老房子
        (floors >= 6 && cls !== 2 ? 0.6 : 0.2) + j(9),                                    // 托育：電梯大樓的年輕家庭
        (old ? 0.6 : 0.25) + j(10) * 1.3,                                                 // 長照：老社區
        clamp(1 - (ds - 15) / 50, 0, 1) * 0.7 + j(11),                                    // 攤販：車站商圈附近
        (ds < 45 ? 0.55 : 0.15) + (cls === 2 ? 0.2 : 0) + j(12),                          // 噪音：熱鬧的地方
        clamp(1 - Math.abs(ds - 70) / 60, 0, 1) * 0.55 + j(13),                           // 單車：離車站騎車剛好的距離
      ].map((v, k) => (E.act.includes(k) ? clamp(v, 0, 1) : 0));                          // 這一場沒抽到的議題沒人在意
      // 立場：由房子本身與地段決定，再讓兩成的住戶跟鄰居不一樣
      const flip = (k) => ((seed * 53 + k * 29) % 10) < 2 ? 1 : 0, wet = w[4] > 0.75;
      const pref = [ds > 60 ? 0 : 1, old ? 0 : floors >= 8 ? 1 : seed & 1, floors <= 5 ? 0 : 1, old ? 0 : (seed >> 1) & 1, wet ? 0 : M.heightAt(x, z) > 4 ? 1 : (seed >> 2) & 1,
        old ? 0 : (seed >> 3) & 1, old ? (seed >> 4) & 1 : 0, floors >= 8 ? 0 : seed & 1, old ? 0 : (seed >> 1) & 1, cls === 2 || ds < 30 ? 0 : 1, floors >= 6 ? 0 : (seed >> 2) & 1, ds > 50 ? 0 : (seed >> 5) & 1].map((v, k) => v ^ flip(k));
      H.push({ fam: floors >= 6 && cls !== 2, pref, heard: null, burn: null, nb: [], key: t.key + ':' + i, x, z, r, pop, w, old, turnout: 0.5 + (old ? 0.18 : 0) + j(6) * 0.4, aware: Z(), like: Z(), visits: Z(), claim: Z(), cell: Math.floor((x - E.cx + 500) / CELL) + ',' + Math.floor((z - E.cz + 500) / CELL), flag: 0 });
    }
  }
  // 鄰居（22 公尺內最多六戶）：口碑就是沿著這些關係傳的
  for (const h of H) { h.heard = Z().map(() => new Array(NI).fill(-1)); h.burn = Z(); }
  for (let a = 0; a < H.length; a++) for (let b = a + 1; b < H.length; b++) {
    if (Math.abs(H[a].x - H[b].x) > 2.2 || Math.abs(H[a].z - H[b].z) > 2.2) continue;
    if (H[a].nb.length < 6) H[a].nb.push(H[b]);
    if (H[b].nb.length < 6) H[b].nb.push(H[a]);
  }
  return H;
}
// 這戶人家聽到某隊在某議題上的說法。之前聽過同一隊講相反的 → 當場穿幫
function hear(h, tm, i, st) {
  const prev = h.heard[tm][i];
  E.said[tm][i] |= 1 << st;
  if (prev === 2) return;
  if (prev >= 0 && prev !== st) expose(tm, h, i); else h.heard[tm][i] = st;
}
// 穿幫：這戶對該隊的好感歸零、這一場再也拉不回來；鄰居跟著掉；該隊的誠信下降
function expose(tm, h, i) {
  if (h.heard[tm][i] === 2) return;
  h.heard[tm][i] = 2; h.like[tm] = 0; h.burn[tm] = 1;
  for (const n of h.nb) n.like[tm] *= 0.8;
  for (let o = 0; o < E.n; o++) if (o !== tm && !h.burn[o]) h.like[o] = Math.min(1, h.like[o] + 0.08);   // 對騙子失望的人轉向別人
  E.caught[tm]++;
  // 同一件事在街坊間越傳越廣：誠信再慢慢磨掉一點
  if (E.outed[tm][i]) { if (E.erode[tm][i] < 0.1) { E.erode[tm][i] += 0.002; E.trust[tm] = Math.max(0, E.trust[tm] - 0.002); } return; }   // 同一件事最多再磨掉 10
  // 新的一件謊言被揭穿 = 醜聞：
  E.outed[tm][i] = 1;
  const L = E.law[tm];                                                                     // 場上有律師：損害減半
  E.trust[tm] = Math.max(0, E.trust[tm] - (L ? 0.06 : 0.12));                              // 1. 誠信 −12（有律師 −6）
  for (const o of E.houses) {                                                              // 2. 上新聞：聽過他這個議題說法的人全部打折，附近一帶也是
    if (o.heard[tm][i] === 0 || o.heard[tm][i] === 1) o.like[tm] *= L ? 0.9 : 0.8;
    if (Math.abs(o.x - h.x) < 25 && Math.abs(o.z - h.z) < 25) o.like[tm] *= 0.9;
  }
  E.boo[tm] = L ? 9 : 18;                                                                          // 3. 被嗆：場上的人一陣子拜不到票、車子沒人理、捐款停掉
  E.marks.push({ x: h.x, z: h.z, t: 0, sp: null });                                         // 4. 現場冒出「穿幫！」
  if (tm === 0 || E.t - E.lastToast > 4) { E.lastToast = E.t; M.toast(NAMES[tm] + '在「' + ISSUES[i] + '」說謊被揭穿！誠信 −' + (L ? 6 : 12) + '，上了新聞，場上的人被嗆 ' + Math.round(E.boo[tm] / E.speed) + ' 秒'); }
}
// 議題是跟著每一批助選員、每一輛宣傳車走的：投放的時候決定這一批要講什麼。
// 這個議題跟某戶人家對不對味（0.25 ~ 1）：講到他在意的事才有效
const match = (h, issue) => 0.25 + 0.75 * Math.min(1, h.w[issue] * (issue === E.hot ? 1.6 : 1));   // 熱門議題大家更在意
const LIFE = { walk: 120, teacher: 120, dentist: 200, lawyer: 100, chief: 200, truck: 80 };                                                   // 時效（秒）：到了就收工離開

// ---- 放東西 ----
const cellOf = (x, z) => Math.floor((x - E.cx + 500) / CELL) + ',' + Math.floor((z - E.cz + 500) / CELL);
function spend(tm, kind, x, z, issue, stance) {
  if (E.phase !== 'camp' || E.money[tm] < COST[kind]) return false;
  if (Math.hypot(x - E.cx, z - E.cz) > RADIUS) { if (tm === 0) M.toast('這裡在選區外面（黃色那一圈以內才是選區）'); return false; }
  const cell = cellOf(x, z);
  if (kind === 'chief') { if (E.chiefs[tm].has(cell)) { if (tm === 0) M.toast('這個里已經有你的里長了，換一個里'); return false; } E.chiefs[tm].add(cell); }
  E.money[tm] -= COST[kind];
  const talks = !!TALKS[kind];
  const group = { team: tm, kind, issue: talks ? issue : -1, stance: talks ? stance : -1, units: [], truck: null, sprite: null, life: LIFE[kind] };   // 這一批：頭上會掛一塊牌子寫他們在講什麼
  E.groups.push(group);
  if (kind !== 'truck') {
    group.units.push(E.units[E.units.length] = { team: tm, job: kind, issue: group.issue, stance: group.stance, carry: null, x, z, yaw: 0, hp: 1, die: 0, bob: 0, hit: 0, life: LIFE[kind], goal: null, work: 0, cell });
    if (kind === 'lawyer') E.boo[tm] *= 0.5;                                               // 律師一到場，被嗆的時間先砍一半
  }
  else {
    // 宣傳車：從最近的大馬路出發，沿路亂逛一分鐘
    let best = -1, bi = 0, bd = 1e9;
    M.OV.r.forEach((r, ri) => { const q = r[2]; for (let i = 0; i < q.length; i += 2) { const d = Math.abs(q[i] - x) + Math.abs(q[i + 1] - z); if (d < bd) { bd = d; best = ri; bi = i >> 1; } } });
    if (best < 0) return false;
    E.trucks.push(group.truck = { team: tm, issue, stance, ri: best, vi: Math.min(bi, (M.OV.r[best][2].length >> 1) - 2), dir: 1, t: 0, x, z, yaw: 0, life: LIFE.truck, pulse: 0 });
  }
  return true;
}

// 不走動的人：牙醫在診所看診、律師待命、里長顧自己的里
function stay(u, dt) {
  const tm = u.team;
  u.bob += dt * 2; u.work += dt;
  if (u.job === 'dentist' && u.work >= 3) {
    // 牙醫：每 3 秒看兩位附近的病人。病人張著嘴沒辦法回嘴，他就看人說話——對方想聽哪個立場就講哪個（很愛說謊）。
    // 好感拉得很快，但同一個議題講了兩種立場，口碑一傳就穿幫
    u.work = 0;
    const c = [];
    for (const h of E.houses) if (Math.abs(h.x - u.x) < 10 && Math.abs(h.z - u.z) < 10) c.push(h);
    for (let n = 0; n < 2 && c.length; n++) {
      const h = c[Math.floor(Math.random() * c.length)], st = h.pref[u.issue];
      h.aware[tm] = Math.min(1, h.aware[tm] + 0.3);
      hear(h, tm, u.issue, st);
      if (!h.burn[tm] && !E.boo[tm]) h.like[tm] = Math.min(1, h.like[tm] + 0.22 * match(h, u.issue) * E.trust[tm] * (h.old ? 1.3 : 1) * (1 - h.like[tm]));
      for (let o = 0; o < E.n; o++) if (o !== tm) h.like[o] *= 0.95;
      if (!E.boo[tm]) E.money[tm] += 2 * E.trust[tm];
    }
  }
  if (u.job === 'chief' && u.work >= 4) {
    // 里長：整個里都認識他。每 4 秒讓里內每一戶多認識你一點；還沒被拉走的人慢慢靠過來。不談政見，不會說謊
    u.work = 0;
    for (const h of E.houses) if (h.cell === u.cell) {
      h.aware[tm] = Math.min(1, h.aware[tm] + 0.06);
      if (!h.burn[tm] && !E.boo[tm] && h.like[tm] < 0.6) h.like[tm] = Math.min(1, h.like[tm] + 0.04 * E.trust[tm] * (1 - h.like[tm]));
    }
  }
}
function pickHot() {
  const c = E.act.filter((i) => i !== E.hot);
  E.hot = c[Math.floor(Math.random() * c.length)];
  issueUi();
}
// 第一回合結束：公布民調、發第二回合的補助、換熱門議題
function roundEnd() {
  E.round = 2;
  const r = tally(), tot = r.votes.reduce((a, b) => a + b, 0) || 1;
  for (let tm = 0; tm < E.n; tm++) E.money[tm] += 60;
  pickHot();
  M.toast('第 1 回合結束　民調 ' + NAMES.slice(0, E.n).map((n, tm) => n + ' ' + Math.round(r.votes[tm] / tot * 100) + '%').join('　') + '　｜　第 2 回合熱門議題：「' + ISSUES[E.hot] + '」');
}
// ---- 開票夜 ----
function startCount() {
  E.phase = 'count'; E.ct = 0; E.cspeed = 1; E.chud = 0;
  E.final = tally();
  E.units = []; E.trucks = []; M.ARMY.units = E.units; clearLabels(); drawTrucks(); E.place = null;
  const by = new Map();
  for (const h of E.houses) { let a = by.get(h.cell); if (!a) by.set(h.cell, a = []); a.push(h); }
  E.cells = [];
  for (const [key, v] of E.final.cells) {
    if (v.reduce((a, b) => a + b, 0) <= 5) continue;
    // 每個里各自開票：開始的時間、開完要多久都不一樣；每一隊的票開出來的快慢也不同，所以前面領先的不一定贏
    E.cells.push({ key, v, s0: Math.random() * 30, dur: 14 + Math.random() * 15, e: Z().map(() => 0.55 + Math.random() * 1.0), rep: Z(), p: -1, lead: 0, hs: (by.get(key) || []).sort((a, b) => b.pop - a.pop).slice(0, 6) });   // 每個里只在人最多的六棟插旗，看得出一塊一塊
  }
  M.OWN.clear(); M.FLAGS.dirty = true;
  $('elecCount').style.display = 'block';
  M.toast('投票結束，開票夜開始！');
  countHud(); hud();
}
function countStep(rdt) {
  E.ct += rdt * E.cspeed;
  let changed = false;
  for (const c of E.cells) {
    const p = clamp((E.ct - c.s0) / c.dur, 0, 1);
    if (p === c.p) continue;
    c.p = p;
    for (let tm = 0; tm < E.n; tm++) c.rep[tm] = c.v[tm] * Math.pow(p, c.e[tm]);
    const lead = p > 0.02 ? c.rep.indexOf(Math.max(...c.rep)) + 1 : 0;
    if (lead !== c.lead) { c.lead = lead; changed = true; for (const h of c.hs) { if (lead) M.OWN.set(h.key, lead); else M.OWN.delete(h.key); } }
  }
  if (changed) M.FLAGS.dirty = true;
  drawMarks(rdt);
  E.chud += rdt;
  if (E.chud > 0.2) { E.chud = 0; countHud(); hud(); }
  if (E.ct >= COUNT) { countHud(); finish(); }
}
function countHud() {
  let all = 0, done = 0;
  const rep = Z(), won = Z(), lead = Z();
  for (const c of E.cells) {
    const t = c.v.reduce((a, b) => a + b, 0), p = Math.max(0, c.p);
    all += t; done += t * p;
    for (let tm = 0; tm < E.n; tm++) rep[tm] += c.rep[tm];
    if (c.lead) { if (p >= 1) won[c.lead - 1]++; else lead[c.lead - 1]++; }
  }
  const tot = rep.reduce((a, b) => a + b, 0) || 1, order = NAMES.slice(0, E.n).map((n, tm) => tm).sort((a, b) => rep[b] - rep[a]);
  $('elecCountBody').innerHTML = '<div class="ct">開票夜　<b>開票率 ' + Math.round(done / (all || 1) * 100) + '%</b>　<span>共 ' + E.cells.length + ' 個里</span></div>' +
    order.map((tm) => '<div class="cr"><i style="background:' + CSS[tm] + '"></i><b>' + NAMES[tm] + (tm ? '' : '（你）') + '</b><span class="bar"><span style="width:' + (rep[tm] / tot * 100).toFixed(1) + '%;background:' + CSS[tm] + '"></span></span><em>' + Math.round(rep[tm]) + ' 票</em><em>確定 ' + won[tm] + ' 里' + (lead[tm] ? '・領先 ' + lead[tm] : '') + '</em></div>').join('');
  $('elecFast').textContent = E.cspeed > 1 ? '正常速度' : '快轉 ×4';
}

// ---- 每一幀 ----
function step(dt) {
  if (!E.running) return;
  const rdt = dt;
  if (E.phase === 'count') { countStep(rdt); return; }
  dt *= E.speed;                                                                           // 一場的長度可以選：內部固定跑 600 秒的進度，短的場次就是整體快轉
  const sprint = E.t > ROUND - 100;                                                       // 第二回合最後 20 秒衝刺：效果加倍、不再退燒
  E.t += dt;
  if (E.round === 1 && E.t >= HALF) roundEnd();
  E.law = Z();
  for (const u of E.units) if (u.job === 'lawyer' && u.hp > 0) E.law[u.team] = 1;
  for (let tm = 0; tm < E.n; tm++) { E.money[tm] += 1 * dt; E.boo[tm] = Math.max(0, E.boo[tm] - dt * (E.law[tm] ? 3 : 1)); }   // 有律師在，被嗆的時間消得快三倍                                   // 政黨補助
  // 助選員：找一戶還沒完全支持自己的人家，走過去拜票兩秒
  for (const u of E.units) {
    u.life -= dt;
    if (u.life <= 0) { u.hp = 0; u.die += dt; continue; }
    u.hit = u.life < 10 ? 0.5 + 0.5 * Math.sin(u.life * 8) : 0;                          // 最後十秒閃白：快要收工了
    if (u.job === 'dentist' || u.job === 'lawyer' || u.job === 'chief') { stay(u, dt); continue; }
    if (!u.goal) {
      let best = null, bs = -1e9;
      for (const h of E.houses) {
        if (h.like[u.team] > 0.85 || h.claim[u.team] >= 1) continue;
        const d = Math.hypot(h.x - u.x, h.z - u.z);
        if (d > 30) continue;
        const sc = match(h, u.issue) * Math.sqrt(h.pop) * (1 - h.like[u.team]) / (4 + d) - h.visits[u.team] * 0.4;   // 對味、人多、還沒拿下、近的優先；拜訪太多次的扣分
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
      const tm = u.team;
      let k = (sprint ? 2 : 1) * match(h, u.issue);
      h.visits[tm]++;
      h.aware[tm] = Math.min(1, h.aware[tm] + 0.5);
      hear(h, tm, u.issue, u.stance);
      // 講對立場才加分（還要乘上誠信）；講錯立場反而扣分。越熟越難拉；同一戶被拜訪超過三次開始反感；穿幫過的拉不回來
      const right = u.stance === h.pref[u.issue];
      if (u.job === 'teacher') k *= h.fam ? 1.4 : 0.8;                                    // 老師：年輕家庭特別聽
      if (E.boo[tm] > 0) h.like[tm] = Math.max(0, h.like[tm] - 0.03);                       // 被嗆中：吃閉門羹
      else if (!h.burn[tm]) h.like[tm] = clamp(h.like[tm] + (h.visits[tm] > 3 ? -0.06 : right ? 0.3 * k * E.trust[tm] * (1 - h.like[tm]) : -0.1 * k), 0, 1);
      // 順便記下這戶聽過別隊怎麼說；之後在別處聽到同一隊講相反的，就把兩邊的說法對起來，戳破對方
      for (let o = 0; o < E.n; o++) {
        const v = h.heard[o][u.issue];
        if (o === tm || v < 0 || v === 2) continue;
        if (u.carry && u.carry.tm === o && u.carry.issue === u.issue && u.carry.stance !== v) expose(o, h, u.issue);
        else u.carry = { tm: o, issue: u.issue, stance: v };
      }
      for (let o = 0; o < E.n; o++) if (o !== tm) h.like[o] *= 0.93;                       // 被說服之後，對其他人的好感略降
      if (u.job === 'teacher') for (const n of h.nb) {                                    // 老師講的話，學生回家會跟爸媽說：鄰居也聽到
        hear(n, tm, u.issue, u.stance);
        if (!n.burn[tm] && !E.boo[tm] && u.stance === n.pref[u.issue]) n.like[tm] = Math.min(1, n.like[tm] + 0.05 * k * E.trust[tm] * (1 - n.like[tm]));
      }
      if (!E.boo[tm]) E.money[tm] += 3 * E.trust[tm];                                                   // 小額捐款（誠信低的人募不到）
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
      for (const h of E.houses) if (Math.abs(h.x - c.x) < 3 && Math.abs(h.z - c.z) < 3) { h.aware[c.team] = Math.min(1, h.aware[c.team] + 0.1 * (sprint ? 2 : 1)); hear(h, c.team, c.issue, c.stance); if (!h.burn[c.team] && !E.boo[c.team] && c.stance === h.pref[c.issue]) h.like[c.team] = Math.min(1, h.like[c.team] + 0.012 * match(h, c.issue) * E.trust[c.team]); }
    }
  }
  E.trucks = E.trucks.filter((c) => c.life > 0);
  // 口碑：每 2 秒，每戶有機會把「某隊在某議題上說了什麼」告訴一位鄰居。
  // 兩種相反的說法在鄰居之間碰頭就穿幫；穿幫的消息也會傳，傳到哪裡崩到哪裡
  E.rumor += dt;
  if (E.rumor >= 2) {
    E.rumor = 0;
    for (const h of E.houses) {
      if (!h.nb.length) continue;
      for (let tm = 0; tm < E.n; tm++) for (let i = 0; i < NI; i++) {
        const v = h.heard[tm][i];
        if (v < 0 || Math.random() > 0.3) continue;
        const nb = h.nb[Math.floor(Math.random() * h.nb.length)], w = nb.heard[tm][i];
        if (E.law[tm] && (v === 2 || (w >= 0 && w !== 2 && w !== v)) && Math.random() < 0.5) continue;   // 律師出面澄清：一半的穿幫消息壓得下來
        if (v === 2) { if ((w === 0 || w === 1) && Math.random() < 0.6) expose(tm, nb, i); }
        else if (w < 0) nb.heard[tm][i] = v;
        else if (w !== 2 && w !== v) { expose(tm, h, i); expose(tm, nb, i); }
      }
    }
    // 最後衝刺：媒體查核。講過兩種立場的隊伍，每次有一半機率被抽中一戶聽過他說法的人家
    if (sprint) for (let tm = 0; tm < E.n; tm++) for (let i = 0; i < NI; i++) if (E.said[tm][i] === 3 && Math.random() < 0.12) {
      const c = E.houses.filter((h) => h.heard[tm][i] === 0 || h.heard[tm][i] === 1);
      if (c.length) expose(tm, c[Math.floor(Math.random() * c.length)], i);
    }
  }
  // 每 5 秒：退燒（知名度掉得快、好感度掉得慢）、誠信慢慢恢復；每 10 秒：募款
  E.tick += dt;
  if (E.tick >= 5) { E.tick = 0; for (let tm = 0; tm < E.n; tm++) E.trust[tm] = Math.min(1, E.trust[tm] + 0.003); if (!sprint) for (const h of E.houses) for (let tm = 0; tm < E.n; tm++) { h.aware[tm] *= 0.97; h.like[tm] *= 0.992; } }
  E.fund += dt;
  if (E.fund >= 10) { E.fund = 0; for (let tm = 0; tm < E.n; tm++) { let n = 0; for (const h of E.houses) if (h.like[tm] > 0.5 && h.like[tm] >= Math.max(...h.like)) n++; if (!E.boo[tm]) E.money[tm] += 2.5 * Math.sqrt(n); } }
  // 電腦對手：每位各自決定。有錢就放，挑「人多、對味、自己還沒經營、別人已經在經營」的地方；偶爾放宣傳車
  for (let tm = 1; tm < E.n; tm++) {
    E.ai[tm] -= dt;
    if (E.ai[tm] > 0) continue;
    E.ai[tm] = E.money[tm] > 200 ? 0.8 : 2 + Math.random() * 3;                         // 錢多就放得勤
    let mine = 0; for (const g of E.groups) if (g.team === tm) mine++;
    if (mine >= 22) continue;                                                             // 場上最多 22 批，免得滿地都是牌子
    const m = E.money[tm], rnd = Math.random();
    let kind = 'walk';
    if (E.boo[tm] > 0 && !E.law[tm] && m >= COST.lawyer) kind = 'lawyer';
    else if (m >= COST.truck && rnd < (m > 300 ? 0.45 : 0.22)) kind = 'truck';
    else if (m >= COST.chief && rnd < 0.32) kind = 'chief';
    else if (m >= COST.dentist && rnd < 0.42 && E.trust[tm] > 0.6) kind = 'dentist';
    else if (m >= COST.teacher && rnd < 0.62) kind = 'teacher';
    if (m < COST[kind]) continue;
    let best = null, bs = -1;
    for (let k = 0; k < 40; k++) { const h = E.houses[Math.floor(Math.random() * E.houses.length)]; if (!h) break; const sc = Math.sqrt(h.pop) * (1 - h.like[tm]) * (0.6 + Math.max(...h.like)); if (sc > bs) { bs = sc; best = h; } }
    if (!best) continue;
    // 先「聽」那一帶的人在意什麼（周圍 80 公尺內各議題的平均），再決定這一批要講哪個議題
    const sum = new Array(NI).fill(0);
    for (const h of E.houses) if (Math.abs(h.x - best.x) < 8 && Math.abs(h.z - best.z) < 8) for (let i = 0; i < NI; i++) sum[i] += h.w[i] * h.pop;
    if (E.hot >= 0) sum[E.hot] *= 1.6;                                                   // 熱門議題優先
    const issue = sum.indexOf(Math.max(...sum));
    // 立場也是聽來的：那一帶多數人偏哪邊就講哪邊。如果跟自己以前講的相反，有四成機率照說（說謊），六成堅持原本的立場
    let a = 0, b = 0;
    for (const h of E.houses) if (Math.abs(h.x - best.x) < 8 && Math.abs(h.z - best.z) < 8) { if (h.pref[issue]) b += h.pop; else a += h.pop; }
    let stance = b > a ? 1 : 0;
    const before = E.said[tm][issue];
    if ((before === 1 || before === 2) && before !== 1 << stance && Math.random() > 0.4 * E.trust[tm] * E.trust[tm]) stance = before === 1 ? 0 : 1;
    if (!spend(tm, kind, best.x, best.z, issue, stance)) spend(tm, 'walk', best.x, best.z, issue, stance);
  }
  // 旗子：好感度明顯領先的那一隊插旗（每兩秒更新一次）
  E.flag += dt;
  if (E.flag >= 2) {
    E.flag = 0;
    for (const h of E.houses) {
      // 第一名要領先第二名一段才插旗
      let a = 0, sec = 0;
      for (let tm = 1; tm < E.n; tm++) if (h.like[tm] > h.like[a]) a = tm;
      for (let tm = 0; tm < E.n; tm++) if (tm !== a) sec = Math.max(sec, h.like[tm]);
      let f = h.like[a] - sec > 0.12 ? a + 1 : 0;
      if (!f && h.burn.some((b) => b)) f = 5;                                              // 抓到騙子又沒有新的支持對象：掛灰旗
      if (f !== h.flag) { h.flag = f; if (f) M.OWN.set(h.key, f); else M.OWN.delete(h.key); M.FLAGS.dirty = true; }
    }
    hud();
  }
  M.ARMY.units = E.units;
  drawTrucks();
  drawLabels();
  drawMarks(rdt);
  if (E.t >= ROUND) startCount();
}

// 目前如果投票，各隊拿幾票。回傳 { votes, cells: Map(格子 -> [票, 票]) }
function tally() {
  const rain = { rain: 0.8, snow: 0.7, overcast: 0.95 }[M.getWeather()] || 1, votes = Z(), cells = new Map();
  for (const h of E.houses) {
    // 票 = 人口 × 投票意願 × 各隊好感度的相對比例；沒聽過你的人不太會投你（知名度打折）。
    // 誠信：信不過的候選人，選民寧可改投別人或乾脆不投（0.35 那一份就是「不投／投廢票」），票不會憑空消失，而是流走
    const a = h.like.map((v, tm) => v * (0.3 + 0.7 * h.aware[tm]) * E.trust[tm]), tot = a.reduce((x, y) => x + y, 0) + 0.35;
    const turnout = h.turnout * (h.old ? 1 - (1 - rain) * 0.4 : rain) * (0.55 + 0.45 * Math.max(...h.aware));
    let c = cells.get(h.cell);
    if (!c) cells.set(h.cell, c = Z());
    for (let tm = 0; tm < E.n; tm++) { const v = h.pop * turnout * a[tm] / tot; votes[tm] += v; c[tm] += v; }
  }
  return { votes, cells };
}
function finish() {
  E.running = false; E.phase = 'done';
  const r = E.final || tally(), won = Z(), lead = (c) => c.indexOf(Math.max(...c));
  let rows = '';
  [...r.cells.values()].filter((c) => c.reduce((x, y) => x + y, 0) > 5).forEach((c, i) => { won[lead(c)]++; rows += '<div><span>第 ' + (i + 1) + ' 里</span>' + c.map((v, tm) => '<b style="color:' + CSS[tm] + '">' + Math.round(v) + '</b>').join(' ： ') + '</div>'; });
  // 贏最多里的當選；同樣多就比總票數
  let w = 0;
  for (let tm = 1; tm < E.n; tm++) if (won[tm] > won[w] || (won[tm] === won[w] && r.votes[tm] > r.votes[w])) w = tm;
  E.log = NAMES[w] + '當選';
  $('elecResult').innerHTML = '<h3 style="color:' + CSS[w] + '">' + NAMES[w] + '當選！</h3><p>贏得的里：' + won.map((v, tm) => '<b style="color:' + CSS[tm] + '">' + NAMES[tm] + ' ' + v + '</b>').join('　') + '</p><p>總票數：' + r.votes.map((v, tm) => '<b style="color:' + CSS[tm] + '">' + Math.round(v) + '</b>').join(' ： ') + '</p><div class="rows">' + rows + '</div><button id="elecAgain">再選一次</button>';
  $('elecResult').style.display = 'block';
  $('elecAgain').addEventListener('click', () => { $('elecResult').style.display = 'none'; setup(); });
  hud();
}

// ---- 畫面 ----
// 每一批助選員、每一輛宣傳車頭上的牌子：底色是隊伍顏色，寫著「議題：立場」。
// 自己的看得到自己在講什麼，對手的也看得到——想戳破他就要留意他在哪裡講了相反的話。
const labelTex = new Map();
const gText = (g) => g.kind === 'dentist' ? ISSUES[g.issue] + '：看人說話' : g.issue >= 0 ? ISSUES[g.issue] + '：' + STANCE[g.issue][g.stance] : g.kind === 'lawyer' ? '危機處理' : '挺' + NAMES[g.team];
function labelFor(g) {
  const key = g.team + '|' + g.kind + '|' + g.issue + '|' + g.stance;
  let t = labelTex.get(key);
  if (!t) {
    const c = document.createElement('canvas'), text = JOB[g.kind] + '｜' + gText(g);
    c.width = 512; c.height = 96;
    const x = c.getContext('2d');
    x.font = '600 50px "Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
    const w = Math.min(500, x.measureText(text).width + 44);
    x.fillStyle = CSS[g.team]; x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 5;
    x.beginPath(); x.roundRect((512 - w) / 2, 8, w, 80, 22); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 50, 470);
    t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    labelTex.set(key, t);
  }
  const sp = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, fog: false, transparent: true }));
  sp.center.set(0.5, 0); sp.renderOrder = 36;
  M.scene.add(sp);
  return sp;
}
function drawLabels() {
  const s = clamp(M.view.dist * 0.14, 2.4, 110), up = clamp(M.view.dist * 0.03, 0.42, 12);
  for (let i = E.groups.length - 1; i >= 0; i--) {
    const g = E.groups[i];
    let x = 0, z = 0, n = 0, life = 0;
    if (g.truck) { if (g.truck.life > 0) { x = g.truck.x; z = g.truck.z; n = 1; life = g.truck.life; } }
    else for (const u of g.units) if (u.hp > 0) { x += u.x; z += u.z; n++; life = u.life; }
    g.life = life;
    if (!n) { if (g.sprite) { M.scene.remove(g.sprite); g.sprite.material.dispose(); } E.groups.splice(i, 1); continue; }
    if (!g.sprite) g.sprite = labelFor(g);
    x /= n; z /= n;
    g.sprite.position.set(x, M.heightAt(x, z) + up * 1.15, z);
    g.sprite.scale.set(s * (g.team ? 0.8 : 1), s * 0.1875 * (g.team ? 0.8 : 1), 1);          // 對手的牌子小一點
    g.sprite.material.color.setScalar(E.boo[g.team] > 0 ? 0.45 : 1);
    g.sprite.material.opacity = life < 10 ? 0.45 + 0.4 * Math.abs(Math.sin(life * 4)) : g.team ? 0.8 : 1;
  }
}
let markTex = null;
function drawMarks(dt) {
  if (!markTex) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const x = c.getContext('2d');
    x.font = '900 64px "Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#fff'; x.strokeText('穿幫！', 128, 50); x.fillStyle = '#e0262b'; x.fillText('穿幫！', 128, 50);
    markTex = new T.CanvasTexture(c); markTex.colorSpace = T.SRGBColorSpace;
  }
  const s = clamp(M.view.dist * 0.2, 3, 150);
  for (let i = E.marks.length - 1; i >= 0; i--) {
    const m = E.marks[i];
    m.t += dt;
    if (!m.sp) { m.sp = new T.Sprite(new T.SpriteMaterial({ map: markTex, depthTest: false, fog: false, transparent: true })); m.sp.center.set(0.5, 0); m.sp.renderOrder = 37; M.scene.add(m.sp); }
    if (m.t > 4) { M.scene.remove(m.sp); m.sp.material.dispose(); E.marks.splice(i, 1); continue; }
    const pop = Math.min(1, m.t * 4);
    m.sp.position.set(m.x, M.heightAt(m.x, m.z) + s * 0.15 + m.t * s * 0.06, m.z);
    m.sp.scale.set(s * pop, s * 0.375 * pop, 1);
    m.sp.material.opacity = m.t > 3 ? 4 - m.t : 1;
  }
}
function clearLabels() { for (const g of E.groups) if (g.sprite) { M.scene.remove(g.sprite); g.sprite.material.dispose(); } E.groups = []; }
// 選區的邊界：沿著地面立一圈半透明的黃色光牆，下緣貼地、往上淡掉，從任何角度都看得到範圍
function drawBorder(show) {
  if (E.border) { M.scene.remove(E.border); E.border.geometry.dispose(); E.border = null; }
  if (!show) return;
  const N = 128, pos = [], al = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, x = E.cx + Math.cos(a) * RADIUS, z = E.cz + Math.sin(a) * RADIUS, y = M.heightAt(x, z);
    pos.push(x, y + 0.03, z, x, y + 7, z); al.push(1, 0);
    if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('aA', new T.Float32BufferAttribute(al, 1));
  g.setIndex(idx);
  E.border = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
    vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(1.0, 0.82, 0.2, vA * vA * 0.7 + 0.08 + step(0.9, vA) * 0.3); }',
  }));
  E.border.frustumCulled = false;
  E.border.renderOrder = 20;
  M.scene.add(E.border);
}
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
// 這位候選人現在場上的人和車在講什麼（最多列兩個議題）
function talking(tm) {
  const c = new Array(NI).fill(0);
  for (const u of E.units) if (u.team === tm && u.hp > 0 && u.issue >= 0) c[u.issue]++;
  for (const t of E.trucks) if (t.team === tm) c[t.issue] += 3;
  const top = c.map((v, i) => [v, i]).filter((e) => e[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 2);
  return top.length ? top.map((e) => ISSUES[e[1]]).join('、') : '（場上沒人）';
}
function hud() {
  if (!E.on) return;
  const mmss = (v) => Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2, '0');
  let r = E.houses.length ? (E.final || tally()) : { votes: Z() };
  if (E.phase === 'count') { const v = Z(); for (const c of E.cells) for (let tm = 0; tm < E.n; tm++) v[tm] += c.rep[tm]; r = { votes: v }; }   // 開票中只看已經開出來的票
  const tot = r.votes.reduce((x, y) => x + y, 0);
  $('elecTime').innerHTML = E.phase === 'count' ? '開票夜　' + mmss(Math.max(0, COUNT - E.ct) / E.cspeed)
    : E.phase === 'camp' ? '第 ' + E.round + ' 回合　' + mmss(Math.max(0, HALF * E.round - E.t) / E.speed) + (E.t > ROUND - 100 ? '　<span style="color:#ff6b6b">最後衝刺！</span>' : '') + '<br><span class="hot">熱門議題：' + ISSUES[E.hot] + '</span>'
    : (E.log || '尚未開始');
  $('elecMoney').textContent = '經費 ' + Math.floor(E.money[0]);
  // 畫面離開選區時提示選區在哪個方向、多遠
  const off = Math.hypot(M.view.x - E.cx, M.view.z - E.cz), DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
  $('elecWhere').textContent = !E.houses.length ? '' : off < RADIUS ? '選區：黃色光牆以內，半徑 800 公尺' : '你在選區外面，選區在' + DIRS[Math.round((Math.atan2(E.cx - M.view.x, -(E.cz - M.view.z)) / (Math.PI * 2) + 1) * 8) % 8] + '方 ' + Math.round((off - RADIUS) * 10 / 10) * 10 + ' 公尺';
  $('elecBack').style.display = E.houses.length && off >= RADIUS ? '' : 'none';
  // 民調：一條依各隊得票比例分段的色條
  let at = 0;
  const stops = [];
  for (let tm = 0; tm < E.n; tm++) { const p = tot > 1 ? r.votes[tm] / tot * 100 : 100 / E.n; stops.push(CSS[tm] + ' ' + at + '% ' + (at + p) + '%'); at += p; }
  $('elecPoll').style.background = tot > 1 ? 'linear-gradient(90deg,' + stops.join(',') + ')' : '#29333f';
  $('elecPoll').textContent = E.phase === 'count' ? '開票中' : E.phase === 'done' ? '開票結果' : tot > 1 ? '民調' : '還沒有人表態';
  // 候選人名單：每一位的主打議題、目前的民調、插了幾支旗、場上有幾個人和幾輛車
  const flags = Z();
  for (const v of M.OWN.values()) flags[v - 1]++;
  $('elecList').innerHTML = NAMES.slice(0, E.n).map((nm, tm) => '<div><i style="background:' + CSS[tm] + '"></i><b>' + nm + (tm ? '' : '（你）') + '</b><span>' + (E.boo[tm] > 0 ? '<em style="color:#ff6b6b;font-style:normal">被嗆中 ' + Math.ceil(E.boo[tm] / E.speed) + ' 秒</em>' : talking(tm)) + '</span><span>' + (tot > 1 ? Math.round(r.votes[tm] / tot * 100) + '%' : '—') + '</span><span title="誠信：說謊被揭穿會下降。信不過的候選人，選民會改投別人或不投">信 ' + Math.round(E.trust[tm] * 100) + '</span><span>旗 ' + flags[tm] + '</span><span>人 ' + E.units.filter((u) => u.team === tm && u.hp > 0).length + ' 車 ' + E.trucks.filter((c) => c.team === tm).length + '</span></div>').join('');
  $('elecMine').innerHTML = E.groups.filter((g) => g.team === 0).map((g) => '<div>' + JOB[g.kind] + '　<b>' + gText(g) + '</b>　<span>剩 ' + Math.ceil(g.life / E.speed) + ' 秒</span></div>').join('') || (E.phase === 'camp' ? '<div><span>你場上現在沒有人</span></div>' : '');
  const two = E.said[0] ? E.said[0].map((v, i) => (v === 3 ? ISSUES[i] : null)).filter(Boolean) : [];
  $('elecLie').textContent = two.length ? '你在「' + two.join('、') + '」上講過兩種立場，兩種說法碰頭就會穿幫' + (E.caught[0] ? '（已被抓到 ' + E.caught[0] + ' 戶）' : '') : (E.caught[0] ? '已被抓到 ' + E.caught[0] + ' 戶' : '');
  for (const k of KINDS) { const b = $('elec_' + k); b.disabled = E.phase !== 'camp' || E.money[0] < COST[k]; b.classList.toggle('on', E.place === k); }
}
function setup() {
  E.cx = M.view.x; E.cz = M.view.z;
  E.n = clamp(+$('elecN').value || 3, 2, 4);
  E.speed = ROUND / 120;
  for (let tm = 0; tm < E.n; tm++) M.TEAM_COL[tm] = COLS[tm].clone();
  M.TEAM_COL[4] = M.col(0.42, 0.42, 0.44);
  // 抽這一場的議題
  const pool = ISSUES.map((n, i) => i);
  for (let i = NI - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)), t = pool[i]; pool[i] = pool[k]; pool[k] = t; }
  E.act = pool.slice(0, PICK).sort((a, b) => a - b);
  E.hot = -1; pickHot();
  E.houses = buildHouses();
  clearLabels();
  E.phase = 'idle'; E.round = 1; E.final = null; E.cells = []; E.law = Z(); E.chiefs = Z().map(() => new Set()); $('elecCount').style.display = 'none'; $('elecResult').style.display = 'none';
  E.units = []; E.trucks = []; E.money = Z().map(() => 100); E.t = 0; E.tick = 0; E.fund = 0; E.ai = [0, 4, 6, 8]; E.place = null; E.log = '';
  E.trust = Z().map(() => 1); E.said = Z().map(() => new Array(NI).fill(0)); E.boo = Z(); for (const m of E.marks) if (m.sp) M.scene.remove(m.sp); E.marks = []; E.caught = Z(); E.outed = Z().map(() => new Array(NI).fill(0)); E.erode = Z().map(() => new Array(NI).fill(0)); E.rumor = 0; E.lastToast = -99;
  M.OWN.clear(); M.CAP.clear(); M.FLAGS.dirty = true;
  M.ARMY.units = E.units;
  if (E.houses.length < 30) { M.toast('這附近房子太少，請拉近到市區再開始'); E.running = false; hud(); return; }
  drawBorder(true);
  E.running = true; E.phase = 'camp';
  M.toast('選區 ' + E.houses.length + ' 戶，' + E.n + ' 位候選人。這一場的議題：' + E.act.map((i) => ISSUES[i]).join('、') + '　｜　第 1 回合熱門議題：「' + ISSUES[E.hot] + '」');
  hud();
}
function toggle(on) {
  E.on = on;
  $('elec').style.display = on ? 'block' : 'none';
  $('army').style.display = on ? 'none' : '';
  $('elecToggle').classList.toggle('on', on);
  M.ARMY.external = on;
  if (on) { E.saved = [M.TEAM_COL[0].clone(), M.TEAM_COL[1].clone(), M.ARMY.units]; for (let tm = 0; tm < 4; tm++) M.TEAM_COL[tm] = COLS[tm].clone(); M.ARMY.units = E.units; hud(); }
  else { $('elecHelpBox').style.display = 'none'; $('elecCount').style.display = 'none'; clearLabels(); E.running = false; E.phase = 'idle'; E.units = []; E.trucks = []; E.houses = []; drawBorder(false); drawTrucks(); $('elecResult').style.display = 'none'; M.TEAM_COL.length = 2; M.TEAM_COL[0] = E.saved[0]; M.TEAM_COL[1] = E.saved[1]; M.ARMY.units = []; M.OWN.clear(); M.FLAGS.dirty = true; }
}
// 點地圖：放兵模式下就放；否則顯示點到的那戶人家在意什麼
M.onClick = (x, z) => {
  if (!E.on) return false;
  if (E.place) { const pick = document.querySelector('#elecIssues input:checked'), st = document.querySelector('#elecStance input:checked'); if (spend(0, E.place, x, z, pick ? +pick.value : 0, st ? +st.value : 0)) hud(); return true; }
  let best = null, bd = 2.5;
  for (const h of E.houses) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; best = h; } }
  if (best) M.toast('約 ' + best.pop + ' 人　' + best.w.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).map((e) => ISSUES[e[1]] + '：想要' + STANCE[e[1]][best.pref[e[1]]] + (best.heard[0][e[1]] === 2 ? '（知道你說謊）' : best.heard[0][e[1]] >= 0 ? '（聽過你說' + STANCE[e[1]][best.heard[0][e[1]]] + '）' : '')).join('　') + '　好感 ' + best.like.map((v, tm) => NAMES[tm][0] + Math.round(v * 100)).join(' '));
  return true;
};
M.onFrame.push(step);
const stanceUi = () => { const i = +(document.querySelector('#elecIssues input:checked') || { value: E.act[0] }).value; $('elecStance').innerHTML = STANCE[i].map((n, k) => '<label><input type="radio" name="elecSt" value="' + k + '"' + (k === 0 ? ' checked' : '') + '>' + n + '</label>').join(''); };
$('elecIssues').addEventListener('change', stanceUi);
function issueUi() {
  const cur = document.querySelector('#elecIssues input:checked'), keep = cur && E.act.includes(+cur.value) ? +cur.value : E.act[0];
  $('elecIssues').innerHTML = E.act.map((i) => '<label><input type="radio" name="elecIssue" value="' + i + '"' + (i === keep ? ' checked' : '') + '>' + ISSUES[i] + (i === E.hot ? '<b class="hot">熱</b>' : '') + '</label>').join('');
  if (!cur || +cur.value !== keep) stanceUi();
}
issueUi();
stanceUi();
$('elecToggle').addEventListener('click', () => { toggle(!E.on); $('elecToggle').blur(); });
$('elecStart').addEventListener('click', () => { setup(); $('elecStart').blur(); });
$('elecHelp').addEventListener('click', () => { $('elecHelpBox').style.display = 'block'; $('elecHelp').blur(); });
$('elecFast').addEventListener('click', () => { E.cspeed = E.cspeed > 1 ? 1 : 4; countHud(); $('elecFast').blur(); });
$('elecHelpClose').addEventListener('click', () => { $('elecHelpBox').style.display = 'none'; });
$('elecBack').addEventListener('click', () => { M.view.x = E.cx; M.view.z = E.cz; M.view.dist = Math.min(M.view.dist, 120); hud(); $('elecBack').blur(); });
for (const k of KINDS) $('elec_' + k).addEventListener('click', () => { E.place = E.place === k ? null : k; hud(); $('elec_' + k).blur(); });
M.election = { E, spend, step, tally, expose, setup, toggle, finish, startCount, ROUND, KINDS };
};
