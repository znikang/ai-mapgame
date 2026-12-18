/* 颱風夜：在實景地圖上守一個社區撐過三分鐘的颱風。
   畫面中央半徑 800 公尺是你的責任區。雨水落在真實的地形上，往低處流、在低窪處積起來；
   下水道每秒排掉一點，排不掉的就淹水。靠河的地方，河水暴漲後會從低的河岸漫進來；山坡地可能土石流。
   玩家只做一件事：花經費把沙包、清水溝、抽水機、撤離巴士、救援隊放到地圖上，其他全部自動。
   這個檔案獨立於 map.js，透過 window.TTMAP 取得地圖資料；不開颱風夜時完全不執行。 */
window.TT_TYPHOON = function (M) {
'use strict';
const T = M.T, $ = (id) => document.getElementById(id), clamp = M.clamp;
const R = 80, CS = 1.5, N = Math.floor(2 * R / CS) + 1;      // 責任區半徑 800 公尺；水的格子 15 公尺見方
const TOTAL = 180;                                          // 一場三分鐘
const RAIN = 0.0085, DRAIN = 0.0065, SURGE = 3.5;           // 尖峰雨量、下水道排水量（公尺／秒，遊戲化的數字）、河水最多漲幾公尺
const TOOLS = {
  sand: { name: '沙包', cost: 10, r: 2, life: 1e9, col: M.col(0.55, 0.42, 0.25) },
  drain: { name: '清水溝', cost: 15, r: 12, life: 60, col: M.col(0.35, 0.38, 0.42) },
  pump: { name: '抽水機', cost: 30, r: 6, life: 50, col: M.col(0.98, 0.78, 0.1) },
  bus: { name: '撤離巴士', cost: 40, r: 10, life: 25, col: M.col(0.2, 0.55, 0.95) },
  rescue: { name: '救援隊', cost: 25, r: 12, life: 40, col: M.col(1, 0.45, 0.1) },
};
const ORDER = ['sand', 'drain', 'pump', 'bus', 'rescue'];
// 屋頂的旗子：紅 = 有人受困、綠 = 已撤離、黃 = 土石流警戒
const FLAG_COL = [M.col(0.92, 0.15, 0.12), M.col(0.2, 0.78, 0.3), M.col(1, 0.82, 0.1)];
const S = { on: false, running: false, t: 0, cx: 0, cz: 0, x0: 0, z0: 0, money: 0, place: null, relief: false, houses: [], tools: [], marks: [], acc: 0, tick: 0,
  g: new Float32Array(N * N), sb: new Float32Array(N * N), w: new Float32Array(N * N), dr: new Float32Array(N * N), river: new Uint8Array(N * N), gmin: 0, gmax: 1,
  st: null, log: '' };

const idx = (x, z) => { const i = Math.round((x - S.x0) / CS), j = Math.round((z - S.z0) / CS); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
function phase(t) {
  if (t < 40) return { name: '外圍環流', rain: 0.25 + 0.5 * t / 40, wind: 0.35 };
  if (t < 130) return { name: '暴風圈', rain: 1, wind: 1 };
  if (t < 160) return { name: '減弱', rain: 1 - (t - 130) / 30 * 0.85, wind: 0.5 };
  return { name: '雨停退水', rain: 0, wind: 0.15 };
}
const ss = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const surge = (t) => t < 150 ? ss(55, 125, t) : Math.max(0, 1 - (t - 150) / 30);

// ---- 地形與房子 ----
function buildGrid() {
  S.x0 = S.cx - R; S.z0 = S.cz - R;
  const hs = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = S.x0 + i * CS, z = S.z0 + j * CS;
    S.g[k] = M.heightAt(x, z) * 10;                           // 公尺
    S.river[k] = M.inWater(x, z) ? 1 : 0;
    S.sb[k] = 0; S.w[k] = 0; S.dr[k] = DRAIN;
    if (!S.river[k] && Math.hypot(x - S.cx, z - S.cz) < R) hs.push(S.g[k]);
  }
  // 地勢圖的色階：用責任區內第 3 到第 90 百分位的高程，平地裡一兩公尺的差別也看得出來
  hs.sort((a, b) => a - b);
  S.gmin = hs.length ? hs[Math.floor(hs.length * 0.03)] : 0; S.gmax = hs.length ? Math.max(S.gmin + 1.5, hs[Math.floor(hs.length * 0.9)]) : 1;
  S.hasRiver = S.river.some((v) => v);
}
function buildHouses() {
  const H = [];
  for (const t of M.tiles.values()) {
    if (!t.b || !t.over) continue;
    const c = M.tileCentres(t);
    for (let i = 0; i < t.b.length; i++) {
      const x = c[i * 4], z = c[i * 4 + 1], hgt = t.b[i][0] / 10, r = c[i * 4 + 2];
      if (t.over[i] === -2 || hgt < 4.5 || Math.hypot(x - S.cx, z - S.cz) > R) continue;
      const cls = t.b[i][1] >> 6, floors = Math.max(1, Math.round(hgt / 3.2)), area = r * r * 400;
      if (cls === 3 || cls === 4 || cls === 7) continue;
      const k = idx(x, z);
      if (k < 0 || S.river[k]) continue;
      const pop = Math.max(2, Math.round(floors * area / 45 * (cls === 2 ? 0.15 : cls === 5 || cls === 6 ? 0.1 : 1)));
      // 淹水時困在一樓、地下室的人：矮房子比例高，大樓的人可以往樓上躲
      const gf = floors <= 2 ? 0.7 : floors <= 4 ? 0.35 : 0.08;
      // 山坡地：周圍 15 公尺內高低差超過 5 公尺、而且不在平地
      const g0 = M.heightAt(x, z) * 10, d = Math.max(Math.abs(M.heightAt(x + CS, z) * 10 - g0), Math.abs(M.heightAt(x - CS, z) * 10 - g0), Math.abs(M.heightAt(x, z + CS) * 10 - g0), Math.abs(M.heightAt(x, z - CS) * 10 - g0));
      H.push({ key: t.key + ':' + i, x, z, r, k, pop, gf, slope: d > 5 && g0 > 25, wet: false, maxd: 0, trap: 0, trapEver: 0, evac: false, slid: false, flag: 0 });
    }
  }
  return H;
}

// ---- 水 ----
// 每一格的水面 = 地面 + 沙包 + 積水。相鄰兩格水面有高低差，就讓水往低的那格流一點
function flow(dt) {
  const g = S.g, sb = S.sb, w = S.w, f = Math.min(0.24, 4 * dt);
  for (let j = 0; j < N; j++) {
    const row = j * N;
    for (let i = 0; i < N; i++) {
      const k = row + i;
      let hk = g[k] + sb[k] + w[k];
      if (i + 1 < N) {
        const m = k + 1, hm = g[m] + sb[m] + w[m];
        let q = (hk - hm) * f;
        if (q > 0) q = Math.min(q, w[k] * 0.25); else q = Math.max(q, -w[m] * 0.25);
        w[k] -= q; w[m] += q; hk -= q;
      }
      if (j + 1 < N) {
        const m = k + N, hm = g[m] + sb[m] + w[m];
        let q = (hk - hm) * f;
        if (q > 0) q = Math.min(q, w[k] * 0.25); else q = Math.max(q, -w[m] * 0.25);
        w[k] -= q; w[m] += q;
      }
    }
  }
}
function water(dt, ph) {
  const w = S.w, rain = RAIN * ph.rain * dt, sg = SURGE * surge(S.t);
  for (let k = 0; k < N * N; k++) {
    if (S.river[k]) { w[k] = sg; continue; }                   // 河道：水位跟著暴漲，多的水也從這裡流走
    w[k] = Math.max(0, w[k] + rain - S.dr[k] * dt);
  }
  // 格子的四邊是責任區外面：水可以流出去
  for (let i = 0; i < N; i++) { w[i] *= 0.9; w[(N - 1) * N + i] *= 0.9; w[i * N] *= 0.9; w[i * N + N - 1] *= 0.9; }
  for (const o of S.tools) if (o.type === 'pump') for (const k of o.cells) w[k] = Math.max(0, w[k] - 0.03 * dt);
  flow(dt * 0.5); flow(dt * 0.5);
}

// ---- 放東西 ----
function cellsIn(x, z, r) {
  const out = [];
  for (let j = Math.floor((z - r - S.z0) / CS); j <= Math.ceil((z + r - S.z0) / CS); j++) for (let i = Math.floor((x - r - S.x0) / CS); i <= Math.ceil((x + r - S.x0) / CS); i++) {
    if (i < 0 || j < 0 || i >= N || j >= N) continue;
    if (Math.hypot(S.x0 + i * CS - x, S.z0 + j * CS - z) <= r) out.push(j * N + i);
  }
  return out;
}
function place(type, x, z) {
  const D = TOOLS[type];
  if (!S.running || S.money < D.cost) return false;
  if (Math.hypot(x - S.cx, z - S.cz) > R) { M.toast('這裡在責任區外面（黃色那一圈以內）'); return false; }
  S.money -= D.cost;
  const o = { type, x, z, life: D.life, cells: cellsIn(x, z, D.r), target: null, work: 0, sprite: null, hx: x, hz: z };
  if (type === 'sand') for (const k of o.cells) { if (!S.river[k]) { S.sb[k] = Math.max(S.sb[k], 1.2); S.w[k] = 0; } }   // 沙包：把這一小塊墊高 1.2 公尺，水過不來
  if (type === 'drain') for (const k of o.cells) S.dr[k] = DRAIN * 2.2;                                              // 清掉落葉垃圾，排水量變兩倍多
  S.tools.push(o);
  return true;
}
function expire(o) {
  if (o.type === 'drain') { for (const k of o.cells) S.dr[k] = DRAIN; for (const p of S.tools) if (p !== o && p.type === 'drain' && p.life > 0) for (const k of p.cells) S.dr[k] = DRAIN * 2.2; }
  if (o.sprite) { M.scene.remove(o.sprite); o.sprite.material.dispose(); }
}

// ---- 每一幀 ----
function setFlag(h, f) { if (h.flag === f) return; h.flag = f; if (f) M.OWN.set(h.key, f); else M.OWN.delete(h.key); M.FLAGS.dirty = true; }
function step(dt) {
  if (!S.on) return;
  drawWater();
  drawTools(dt);
  drawMarks(dt);
  if (!S.running) return;
  dt = Math.min(dt, 0.1);
  S.t += dt;
  const ph = phase(S.t);
  M.rainU.uDense.value = 0.15 + 0.85 * ph.rain; M.rainU.uWind.value = ph.wind;
  S.money += 3 * dt;                                                                         // 災害應變中心撥款
  water(dt, ph);
  // 設備：時效、救援隊與撤離巴士的工作
  for (const o of S.tools) {
    if (o.life <= 0) continue;
    o.life -= dt;
    if (o.life <= 0) { expire(o); continue; }
    if (o.type === 'bus') {
      // 撤離巴士：附近還沒進水太深的房子，一戶一戶把人接走（每秒約 40 人）
      o.work += dt * 40;
      for (const h of S.houses) {
        if (o.work < 1) break;
        if (h.evac || h.trap || Math.hypot(h.x - o.x, h.z - o.z) > TOOLS.bus.r || S.w[h.k] > 0.6) continue;
        if (o.work < h.pop * h.gf) break;
        o.work -= h.pop * h.gf; h.evac = true; S.st.evac += Math.round(h.pop * h.gf); setFlag(h, 2);
      }
      o.work = Math.min(o.work, 200);
    }
    if (o.type === 'rescue') {
      // 救援隊：找範圍內最近的受困戶，划過去，每秒救出 5 人
      if (!o.target || !o.target.trap) {
        o.target = null; let bd = 1e9;
        for (const h of S.houses) if (h.trap > 0) { const d = Math.hypot(h.x - o.x, h.z - o.z); if (d < TOOLS.rescue.r && d < bd) { bd = d; o.target = h; } }
      }
      const h = o.target;
      if (h) {
        const d = Math.hypot(h.x - o.hx, h.z - o.hz);
        if (d > 0.6) { const st = Math.min(d, 2.2 * dt); o.hx += (h.x - o.hx) / d * st; o.hz += (h.z - o.hz) / d * st; }
        else { o.work += dt * 5; const n = Math.min(h.trap, Math.floor(o.work)); if (n > 0) { o.work -= n; h.trap -= n; S.st.saved += n; if (!h.trap) setFlag(h, h.evac ? 2 : 0); } }
      }
    }
  }
  S.tools = S.tools.filter((o) => o.life > 0);
  // 房子：每半秒檢查一次
  S.tick += dt;
  if (S.tick >= 0.5) {
    const k5 = S.tick; S.tick = 0;
    for (const h of S.houses) {
      const d = S.w[h.k];
      h.maxd = Math.max(h.maxd, d);
      if (d > 0.3 && !h.wet) { h.wet = true; S.st.wet++; }
      if (!h.evac && !h.trapEver && d > 0.9) { h.trap = h.trapEver = Math.max(1, Math.round(h.pop * h.gf)); S.st.trapped += h.trap; setFlag(h, 1); }
      if (h.trap && d < 0.25) { S.st.self += h.trap; h.trap = 0; setFlag(h, h.evac ? 2 : 0); }     // 水退了，自己走出來
      if (h.trap) S.st.pmin += h.trap * k5 / 60;
    }
    // 山坡地：雨下得夠久就可能土石流。事先撤離的房子沒事
    if (S.t > 35 && !S.warned) {
      S.warned = true;
      const n = S.houses.filter((h) => h.slope).length;
      if (n) { for (const h of S.houses) if (h.slope && !h.evac) setFlag(h, 3); M.toast('山坡地 ' + n + ' 戶發布土石流警戒（黃旗）：先派撤離巴士'); }
    }
    if (S.t > 80 && S.t < 150 && Math.random() < 0.06 * k5) {
      const c = S.houses.filter((h) => h.slope && !h.slid);
      if (c.length) {
        const h = c[Math.floor(Math.random() * c.length)];
        h.slid = true; S.st.slides++;
        S.marks.push({ x: h.x, z: h.z, t: 0, sp: null });
        if (!h.evac) { h.trap = h.trapEver = Math.max(1, Math.round(h.pop * 0.5)); S.st.trapped += h.trap; setFlag(h, 1); M.toast('土石流！有 ' + h.trap + ' 人受困，快派救援隊'); }
        else M.toast('土石流！還好這一戶已經撤離了');
      }
    }
    // 河水漫過河岸的第一刻提醒一次
    if (S.hasRiver && !S.overflow && surge(S.t) > 0.3) {
      for (const h of S.houses) if (S.w[h.k] > 0.3 && nearRiver(h)) { S.overflow = true; M.toast('河水暴漲，低窪的河岸開始淹水！可以用沙包擋'); break; }
    }
    hud();
  }
  if (S.t >= TOTAL) finish();
}

const nearRiver = (h) => { for (const k of cellsIn(h.x, h.z, 8)) if (S.river[k]) return true; return false; };
// ---- 畫面：水面 ----
function waterMesh() {
  if (S.mesh) return;
  const pos = new Float32Array(N * N * 3), dep = new Float32Array(N * N), gnd = new Float32Array(N * N), id = [];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const k = j * N + i; id.push(k, k + N, k + 1, k + 1, k + N, k + N + 1); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('aD', new T.BufferAttribute(dep, 1));
  g.setAttribute('aG', new T.BufferAttribute(gnd, 1));
  g.setIndex(id);
  S.mesh = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { uTime: { value: 0 }, uRelief: { value: 0 }, uGmin: { value: 0 }, uGmax: { value: 1 }, uLight: { value: 1 } },
    vertexShader: 'attribute float aD; attribute float aG; varying float vD; varying float vG; varying vec2 vP; void main(){ vD = aD; vG = aG; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uRelief; uniform float uGmin; uniform float uGmax; uniform float uLight; varying float vD; varying float vG; varying vec2 vP;
      void main(){
        float a = smoothstep(0.06, 0.3, vD) * 0.85;
        vec3 c = mix(vec3(0.5, 0.42, 0.28), vec3(0.28, 0.34, 0.36), smoothstep(0.3, 1.6, vD));      // 混濁的泥水，越深越暗
        c += 0.05 * sin(vP.x * 3.1 + uTime * 2.3) * sin(vP.y * 2.7 - uTime * 1.7);
        c *= uLight;
        if (uRelief > 0.5 && vG > -900.0) {                                   // 地勢圖：紅 = 低窪、藍 = 高
          float t = clamp((vG - uGmin) / (uGmax - uGmin), 0.0, 1.0);
          vec3 rc = mix(vec3(0.95, 0.2, 0.15), mix(vec3(1.0, 0.85, 0.2), vec3(0.2, 0.55, 0.95), smoothstep(0.3, 1.0, t)), smoothstep(0.0, 0.3, t));
          c = mix(rc * mix(0.55, 1.0, uLight), c, a); a = max(a, 0.5);
        }
        gl_FragColor = vec4(c, a);
      }`,
  }));
  S.mesh.frustumCulled = false; S.mesh.renderOrder = 4;
  M.scene.add(S.mesh);
}
function drawWater() {
  if (!S.mesh) return;
  const g = S.mesh.geometry, pos = g.attributes.position.array, dep = g.attributes.aD.array, gnd = g.attributes.aG.array;
  for (let k = 0; k < N * N; k++) {
    const i = k % N, j = (k / N) | 0, d = S.river[k] ? Math.max(0, S.w[k] - 0.4) : S.w[k];
    pos[k * 3] = S.x0 + i * CS; pos[k * 3 + 2] = S.z0 + j * CS;
    pos[k * 3 + 1] = (S.g[k] + S.sb[k] + d) / 10 + 0.04;
    dep[k] = d; gnd[k] = S.river[k] ? -999 : S.g[k];                                  // 河道不上地勢色
  }
  g.attributes.position.needsUpdate = true; g.attributes.aD.needsUpdate = true; g.attributes.aG.needsUpdate = true;
  const u = S.mesh.material.uniforms, hr = M.getHour();
  u.uTime.value += 0.016; u.uRelief.value = S.relief ? 1 : 0; u.uGmin.value = S.gmin; u.uGmax.value = S.gmax;
  u.uLight.value = hr > 18.5 || hr < 5.5 ? 0.5 : 1;
}

// ---- 畫面：設備、牌子、事件標示 ----
const labelTex = new Map();
function labelFor(type) {
  let t = labelTex.get(type);
  if (!t) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 72;
    const x = c.getContext('2d'), D = TOOLS[type];
    x.font = '600 40px "Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
    const w = Math.min(250, x.measureText(D.name).width + 36);
    x.fillStyle = '#' + D.col.getHexString(); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 4;
    x.beginPath(); x.roundRect((256 - w) / 2, 6, w, 60, 18); x.fill(); x.stroke();
    x.fillStyle = type === 'pump' ? '#3a2a00' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(D.name, 128, 37);
    t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; labelTex.set(type, t);
  }
  const sp = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, fog: false, transparent: true }));
  sp.center.set(0.5, 0); sp.renderOrder = 36; M.scene.add(sp);
  return sp;
}
function drawTools() {
  if (!S.box) {
    S.box = new T.InstancedMesh(new T.BoxGeometry(0.4, 0.3, 0.7), new T.MeshStandardMaterial({ roughness: 0.6 }), 128);
    S.bag = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 20), new T.MeshStandardMaterial({ roughness: 0.95, color: TOOLS.sand.col }), 256);
    S.ring = new T.InstancedMesh(new T.RingGeometry(0.97, 1, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), 128);
    for (const m of [S.box, S.bag, S.ring]) { m.frustumCulled = false; m.count = 0; M.scene.add(m); }
    S.box.setColorAt(0, TOOLS.pump.col); S.ring.setColorAt(0, TOOLS.pump.col);
  }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), s = clamp(M.view.dist * 0.03, 1, 12), up = clamp(M.view.dist * 0.03, 0.42, 12), ls = clamp(M.view.dist * 0.1, 2, 80);
  let nb = 0, ng = 0, nr = 0;
  for (const o of S.tools) {
    const D = TOOLS[o.type], y = M.heightAt(o.hx, o.hz);
    if (o.type === 'sand') {
      if (ng < 256) { m4.compose(new T.Vector3(o.x, M.heightAt(o.x, o.z) + 0.06, o.z), q.identity(), new T.Vector3(D.r, 0.12, D.r)); S.bag.setMatrixAt(ng++, m4); }
      continue;
    }
    const k = idx(o.hx, o.hz), wy = k >= 0 ? (S.g[k] + S.w[k]) / 10 : y;
    if (nb < 128) { m4.compose(new T.Vector3(o.hx, Math.max(y, wy) + 0.15 * s, o.hz), q.identity(), new T.Vector3(s, s, s)); S.box.setMatrixAt(nb, m4); S.box.setColorAt(nb, D.col); nb++; }
    if (nr < 128) { m4.compose(new T.Vector3(o.x, y + 0.08, o.z), q.identity(), new T.Vector3(D.r, 1, D.r)); S.ring.setMatrixAt(nr, m4); S.ring.setColorAt(nr, D.col); nr++; }   // 作用範圍
    if (!o.sprite) o.sprite = labelFor(o.type);
    o.sprite.position.set(o.hx, Math.max(y, wy) + up * 1.3, o.hz);
    o.sprite.scale.set(ls, ls * 0.28, 1);
    o.sprite.material.opacity = o.life < 6 ? 0.4 + 0.5 * Math.abs(Math.sin(o.life * 5)) : 1;
  }
  S.box.count = nb; S.bag.count = ng; S.ring.count = nr;
  for (const m of [S.box, S.bag, S.ring]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
let markTex = null;
function drawMarks(dt) {
  if (!markTex) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 96;
    const x = c.getContext('2d');
    x.font = '900 60px "Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#fff'; x.strokeText('土石流！', 160, 50); x.fillStyle = '#8a4b14'; x.fillText('土石流！', 160, 50);
    markTex = new T.CanvasTexture(c); markTex.colorSpace = T.SRGBColorSpace;
  }
  const s = clamp(M.view.dist * 0.2, 3, 150);
  for (let i = S.marks.length - 1; i >= 0; i--) {
    const m = S.marks[i];
    m.t += dt;
    if (!m.sp) { m.sp = new T.Sprite(new T.SpriteMaterial({ map: markTex, depthTest: false, fog: false, transparent: true })); m.sp.center.set(0.5, 0); m.sp.renderOrder = 37; M.scene.add(m.sp); }
    if (m.t > 5) { M.scene.remove(m.sp); m.sp.material.dispose(); S.marks.splice(i, 1); continue; }
    const pop = Math.min(1, m.t * 4);
    m.sp.position.set(m.x, M.heightAt(m.x, m.z) + s * 0.15 + m.t * s * 0.05, m.z);
    m.sp.scale.set(s * 1.1 * pop, s * 0.33 * pop, 1);
    m.sp.material.opacity = m.t > 4 ? 5 - m.t : 1;
  }
}
function drawBorder(show) {
  if (S.border) { M.scene.remove(S.border); S.border.geometry.dispose(); S.border = null; }
  if (!show) return;
  const n = 128, pos = [], al = [], id = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, x = S.cx + Math.cos(a) * R, z = S.cz + Math.sin(a) * R, y = M.heightAt(x, z);
    pos.push(x, y + 0.03, z, x, y + 7, z); al.push(1, 0);
    if (i < n) { const o = i * 2; id.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('aA', new T.Float32BufferAttribute(al, 1));
  g.setIndex(id);
  S.border = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
    vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(1.0, 0.82, 0.2, vA * vA * 0.7 + 0.08 + step(0.9, vA) * 0.3); }',
  }));
  S.border.frustumCulled = false; S.border.renderOrder = 20;
  M.scene.add(S.border);
}

// ---- 面板 ----
function hud() {
  if (!S.on) return;
  const ph = phase(S.t), left = Math.max(0, TOTAL - S.t), st = S.st;
  $('tyTime').innerHTML = S.running ? ph.name + '　' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0') : (S.log || '尚未開始');
  $('tyMoney').textContent = '經費 ' + Math.floor(S.money);
  $('tyRain').style.width = (S.running ? ph.rain * 100 : 0) + '%';
  $('tyRiver').style.width = (S.running && S.hasRiver ? surge(S.t) * 100 : 0) + '%';
  $('tyRiverNote').textContent = S.houses.length && !S.hasRiver ? '（這區沒有河）' : '';
  if (st) {
    let trap = 0, wetNow = 0;
    for (const h of S.houses) { trap += h.trap; if (S.w[h.k] > 0.3) wetNow++; }
    $('tyStats').innerHTML = '<span>正在淹水 <b>' + wetNow + '</b> 戶</span><span>受困中 <b style="color:#ff6b6b">' + trap + '</b> 人</span><span>已救出 <b>' + st.saved + '</b></span><span>已撤離 <b>' + st.evac + '</b></span><span>土石流 <b>' + st.slides + '</b></span>';
  }
  const off = Math.hypot(M.view.x - S.cx, M.view.z - S.cz);
  $('tyBack').style.display = S.houses.length && off >= R ? '' : 'none';
  $('tyMine').innerHTML = S.tools.filter((o) => o.type !== 'sand').map((o) => '<div>' + TOOLS[o.type].name + '　<span>剩 ' + Math.ceil(o.life) + ' 秒</span></div>').join('');
  for (const k of ORDER) { const b = $('ty_' + k); b.disabled = !S.running || S.money < TOOLS[k].cost; b.classList.toggle('on', S.place === k); }
  $('tyRelief').classList.toggle('on', S.relief);
}
function finish() {
  S.running = false;
  const st = S.st, pop = S.houses.reduce((a, h) => a + h.pop, 0) || 1;
  // 分數：淹水的戶數比例、受困的「人．分鐘」（被困越多人、越久越糟）
  const pen1 = Math.min(50, st.wet / (S.houses.length || 1) * 100 * 1.5), pen2 = Math.min(50, st.pmin / (pop * 0.0004));
  const score = Math.round(100 - pen1 - pen2), grade = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D';
  let left = 0; for (const h of S.houses) left += h.trap;
  S.log = '颱風過境：' + grade + ' 級';
  M.rainU.uDense.value = 0.1; M.rainU.uWind.value = 0;
  $('tyResult').innerHTML = '<h3>颱風過境　<span class="grade g' + grade + '">' + grade + '</span></h3><p>防災分數 <b>' + score + '</b> / 100</p>' +
    '<div class="rows"><div><span>責任區</span>' + S.houses.length + ' 戶、約 ' + pop + ' 人</div><div><span>淹過水</span>' + st.wet + ' 戶</div><div><span>受困過</span>' + st.trapped + ' 人</div><div><span>救援隊救出</span>' + st.saved + ' 人</div><div><span>水退自行脫困</span>' + st.self + ' 人</div><div><span>事先撤離</span>' + st.evac + ' 人</div><div><span>土石流</span>' + st.slides + ' 處</div><div><span>受困人．分鐘</span>' + Math.round(st.pmin) + '</div>' + (left ? '<div><span>結束時仍受困</span>' + left + ' 人</div>' : '') + '</div>' +
    '<p class="hint">淹水戶比例扣最多 50 分，受困的人數乘上時間扣最多 50 分。</p><button id="tyAgain">再來一次</button>';
  $('tyResult').style.display = 'block';
  $('tyAgain').addEventListener('click', () => { $('tyResult').style.display = 'none'; setup(); });
  hud();
}
function setup() {
  S.cx = M.view.x; S.cz = M.view.z;
  for (const o of S.tools) expire(o);
  for (const m of S.marks) if (m.sp) M.scene.remove(m.sp);
  S.tools = []; S.marks = []; S.place = null; S.t = 0; S.tick = 0; S.money = 100; S.warned = false; S.overflow = false; S.log = '';
  S.st = { wet: 0, trapped: 0, saved: 0, self: 0, evac: 0, slides: 0, pmin: 0 };
  M.OWN.clear(); M.FLAGS.dirty = true;
  buildGrid();
  S.houses = buildHouses();
  $('tyResult').style.display = 'none';
  if (S.houses.length < 30) { M.toast('這附近房子太少，請拉近到市區再開始'); S.running = false; hud(); return; }
  waterMesh(); drawBorder(true);
  M.setWeather('typhoon'); M.setTime(19);
  S.running = true;
  const slope = S.houses.filter((h) => h.slope).length, nearRiver = S.river.some((v) => v);
  M.toast('颱風來了！責任區 ' + S.houses.length + ' 戶。' + (nearRiver ? '附近有河，小心河水暴漲。' : '') + (slope ? '有 ' + slope + ' 戶在山坡地。' : '') + '按「看地勢」找低窪的地方');
  hud();
}
function toggle(on) {
  if (on === S.on) return;
  S.on = on;
  $('ty').style.display = on ? 'block' : 'none';
  $('army').style.display = on ? 'none' : '';
  $('tyToggle').classList.toggle('on', on);
  if (on) {
    if (M.election && M.election.E.on) M.election.toggle(false);
    S.saved = { weather: M.getWeather(), hour: M.getHour(), col: M.TEAM_COL.slice(0, 2).map((c) => c.clone()), units: M.ARMY.units };
    for (let i = 0; i < 3; i++) M.TEAM_COL[i] = FLAG_COL[i].clone();
    M.ARMY.external = true; M.ARMY.units = [];
    hud();
  } else {
    $('tyHelpBox').style.display = 'none'; $('tyResult').style.display = 'none';
    S.running = false;
    for (const o of S.tools) expire(o);
    for (const m of S.marks) if (m.sp) M.scene.remove(m.sp);
    S.tools = []; S.marks = []; S.houses = []; S.relief = false;
    drawTools(); drawBorder(false);
    if (S.mesh) { M.scene.remove(S.mesh); S.mesh.geometry.dispose(); S.mesh = null; }
    M.OWN.clear(); M.FLAGS.dirty = true;
    M.TEAM_COL.length = 2; M.TEAM_COL[0] = S.saved.col[0]; M.TEAM_COL[1] = S.saved.col[1];
    M.ARMY.external = false; M.ARMY.units = S.saved.units || [];
    M.setWeather(S.saved.weather); M.setTime(S.saved.hour);
  }
}
// 點地圖：放設備；沒按按鈕時告訴你這戶的狀況
const prevClick = M.onClick;
M.onClick = (x, z) => {
  if (!S.on) return prevClick ? prevClick(x, z) : false;
  if (S.place) { if (place(S.place, x, z)) hud(); return true; }
  let best = null, bd = 2.5;
  for (const h of S.houses) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; best = h; } }
  const k = idx(x, z);
  if (best) M.toast('約 ' + best.pop + ' 人（一樓約 ' + Math.round(best.pop * best.gf) + ' 人）　地面高程 ' + S.g[best.k].toFixed(1) + ' 公尺　積水 ' + Math.round(S.w[best.k] * 100) + ' 公分' + (best.slope ? '　山坡地' : '') + (best.evac ? '　已撤離' : best.trap ? '　' + best.trap + ' 人受困！' : ''));
  else if (k >= 0 && S.houses.length) M.toast('地面高程 ' + S.g[k].toFixed(1) + ' 公尺　積水 ' + Math.round(S.w[k] * 100) + ' 公分');
  return true;
};
M.onFrame.push(step);
// 選舉模式的按鈕被按下時，先把颱風夜關掉（在選舉模式自己的處理之前）
document.addEventListener('click', (e) => { if (e.target && e.target.id === 'elecToggle' && S.on) toggle(false); }, true);
$('tyToggle').addEventListener('click', () => { toggle(!S.on); $('tyToggle').blur(); });
$('tyStart').addEventListener('click', () => { setup(); $('tyStart').blur(); });
$('tyRelief').addEventListener('click', () => { S.relief = !S.relief; hud(); $('tyRelief').blur(); });
$('tyHelp').addEventListener('click', () => { $('tyHelpBox').style.display = 'block'; $('tyHelp').blur(); });
$('tyHelpClose').addEventListener('click', () => { $('tyHelpBox').style.display = 'none'; });
$('tyBack').addEventListener('click', () => { M.view.x = S.cx; M.view.z = S.cz; M.view.dist = Math.min(M.view.dist, 120); hud(); $('tyBack').blur(); });
for (const k of ORDER) $('ty_' + k).addEventListener('click', () => { S.place = S.place === k ? null : k; hud(); $('ty_' + k).blur(); });
M.typhoon = { S, step, setup, toggle, place, finish, TOTAL, N, CS };
};
