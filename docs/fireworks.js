/* 101 煙火：按上方的「101 煙火」，鏡頭會轉到台北 101、切成夜晚，然後像跨年那樣從塔身一節一節往外噴，
   周圍再打高空煙火，最後是塔頂的大結尾；一輪約 26 秒，會一直重播到再按一次按鈕為止。
   全部是畫面上的光點（一次最多九千顆），不用任何外部資料。 */
(function () {
'use strict';
function init(M) {
const T = M.T, $ = (id) => document.getElementById(id), btn = $('fwToggle');
if (!btn || !M.onFrame) return;
// 塔的位置（跟 landmarks.js 裡 101 的塔同一個點）與每一節的高度。單位：1 = 10 公尺
const TX = -354.4, TZ = -372.6, TIER0 = 11.48, TIER_H = 3.36, TOP = 44.5, SPIRE = 50.8;
const N = 9000, G = 1.6;
const pos = new Float32Array(N * 3), colr = new Float32Array(N * 3), size = new Float32Array(N);
const vel = new Float32Array(N * 3), base = new Float32Array(N * 3), life = new Float32Array(N), maxLife = new Float32Array(N), drag = new Float32Array(N), grav = new Float32Array(N), bsize = new Float32Array(N), twinkle = new Float32Array(N);
let head = 0, points = null, groundY = 0;
const F = { on: false, t: 0, jets: [], next: [], savedHour: null, savedLift: 0 };

function build() {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('color', new T.BufferAttribute(colr, 3));
  g.setAttribute('aSize', new T.BufferAttribute(size, 1));
  const m = new T.ShaderMaterial({
    uniforms: { uScale: { value: 1000 } },
    vertexShader: 'attribute float aSize; attribute vec3 color; varying vec3 vC; uniform float uScale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * uScale / max(1.0, -mv.z), 0.0, 64.0); }',
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d); gl_FragColor = vec4(vC * a * a, 1.0); }',
    blending: T.AdditiveBlending, depthWrite: false, transparent: true,
  });
  points = new T.Points(g, m);
  points.frustumCulled = false;
  points.renderOrder = 50;
  M.scene.add(points);
}
// 放出一顆光點；滿了就蓋掉最舊的
function spawn(x, y, z, vx, vy, vz, c, lf, sz, dr, gr, tw) {
  const i = head; head = (head + 1) % N;
  pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
  base[i * 3] = c[0]; base[i * 3 + 1] = c[1]; base[i * 3 + 2] = c[2];
  life[i] = maxLife[i] = lf; bsize[i] = sz; drag[i] = dr; grav[i] = gr; twinkle[i] = tw || 0;
}
const R = Math.random, rr = (a, b) => a + (b - a) * R();
const COLORS = [[1.0, 0.78, 0.3], [1.0, 0.25, 0.2], [0.3, 1.0, 0.45], [0.35, 0.6, 1.0], [0.85, 0.4, 1.0], [1.0, 0.5, 0.75], [0.4, 0.95, 1.0], [1.0, 1.0, 0.9]];
const GOLD = COLORS[0], WHITE = COLORS[7];
const pick = () => COLORS[(R() * COLORS.length) | 0];
function dirOnSphere() { const u = rr(-1, 1), a = rr(0, Math.PI * 2), s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; }
// 高空煙火：kind 0 圓球、1 雙色、2 垂柳（金色、拖得久）、3 環
function shell(x, y, z, kind) {
  const c = kind === 2 ? GOLD : pick(), c2 = pick(), n = kind === 2 ? 220 : 170, sp = rr(5.5, 8.5) * (kind === 2 ? 0.8 : 1);
  const tilt = dirOnSphere();
  for (let i = 0; i < n; i++) {
    let d = dirOnSphere();
    if (kind === 3) { const k = d[0] * tilt[0] + d[1] * tilt[1] + d[2] * tilt[2]; d = [d[0] - k * tilt[0], d[1] - k * tilt[1], d[2] - k * tilt[2]]; const l = Math.hypot(d[0], d[1], d[2]) || 1; d = [d[0] / l, d[1] / l, d[2] / l]; }
    const s = sp * (kind === 3 ? 1 : rr(0.82, 1));
    spawn(x, y, z, d[0] * s, d[1] * s, d[2] * s, kind === 1 && i % 2 ? c2 : c, kind === 2 ? rr(2.6, 3.6) : rr(1.5, 2.3), kind === 2 ? 0.85 : 1.05, kind === 2 ? 1.0 : 1.5, kind === 2 ? 1.5 : 0.7, kind === 2 ? 0.6 : 0);
  }
  for (let i = 0; i < 26; i++) { const d = dirOnSphere(); spawn(x, y, z, d[0] * 2, d[1] * 2, d[2] * 2, WHITE, rr(0.25, 0.5), 1.8, 2, 0, 0); }   // 爆開瞬間的白光
}
// 從塔上噴出去的一道火花：持續 dur 秒，每秒 rate 顆
function jet(x, y, z, dx, dy, dz, c, dur, rate, speed) { F.jets.push({ x, y, z, dx, dy, dz, c, t: dur, rate, speed, acc: 0 }); }
// 一節的四個角加四個面，一起往外往上噴
function tierBurst(i, c, dur, speed) {
  const y = TIER0 + i * TIER_H + 3.3, r = 2.75;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a), rad = k % 2 ? r * 1.35 : r;
    jet(TX + dx * rad, groundY + y, TZ + dz * rad, dx, 0.75, dz, c, dur, 90, speed || 5.5);
  }
}
// 一輪的節目表：[開始秒數, 要做的事]
function program() {
  const P = [];
  for (let i = 0; i < 8; i++) P.push([0.6 + i * 0.75, () => tierBurst(i, COLORS[i % 7], 1.5)]);                         // 由下往上一節一節點燃
  for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) P.push([7.2 + k * 2.2 + (k % 2 ? 7 - i : i) * 0.12, () => tierBurst(i, k === 1 ? GOLD : pick(), 0.9, 6.5)]);   // 上下來回掃
  for (let t = 4; t < 20; t += rr(0.22, 0.5)) P.push([t, () => { const a = rr(0, Math.PI * 2), d = rr(5, 15); shell(TX + Math.sin(a) * d, groundY + rr(26, 60), TZ + Math.cos(a) * d, (R() * 4) | 0); }]);   // 周圍的高空煙火
  for (let t = 14; t < 19.5; t += 0.5) P.push([t, () => { const i = (R() * 8) | 0; tierBurst(i, pick(), 0.6, 7.5); }]);
  // 大結尾：全塔同時噴金色，塔頂往四面八方灑，上空連發
  P.push([20, () => { for (let i = 0; i < 8; i++) tierBurst(i, GOLD, 3.2, 7); }]);
  P.push([20, () => { for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; jet(TX, groundY + TOP, TZ, Math.sin(a) * 0.8, 1.3, Math.cos(a) * 0.8, k % 2 ? WHITE : GOLD, 3.4, 120, 8.5); } jet(TX, groundY + SPIRE, TZ, 0, 1, 0, WHITE, 3.4, 150, 7); }]);
  for (let t = 20.2; t < 23.6; t += 0.16) P.push([t, () => { const a = rr(0, Math.PI * 2), d = rr(3, 18); shell(TX + Math.sin(a) * d, groundY + rr(34, 68), TZ + Math.cos(a) * d, R() < 0.4 ? 2 : (R() * 4) | 0); }]);
  P.sort((a, b) => a[0] - b[0]);
  return P;
}
const LOOP = 26.5;

function step(dt) {
  if (!points) return;
  if (F.on) {
    dt = Math.min(dt, 0.05);
    F.t += dt;
    while (F.next.length && F.next[0][0] <= F.t) F.next.shift()[1]();
    if (F.t >= LOOP) { F.t = 0; F.next = program(); }
    for (let j = F.jets.length - 1; j >= 0; j--) {
      const q = F.jets[j];
      q.acc += q.rate * dt;
      while (q.acc >= 1) {
        q.acc -= 1;
        const s = q.speed * rr(0.7, 1.1);
        spawn(q.x, q.y, q.z, (q.dx + rr(-0.22, 0.22)) * s, (q.dy + rr(-0.15, 0.25)) * s, (q.dz + rr(-0.22, 0.22)) * s, q.c, rr(0.8, 1.5), 0.8, 1.3, 1.3, 0.4);
      }
      q.t -= dt;
      if (q.t <= 0) F.jets.splice(j, 1);
    }
  }
  let alive = 0;
  for (let i = 0; i < N; i++) {
    if (life[i] <= 0) continue;
    life[i] -= dt;
    if (life[i] <= 0) { size[i] = 0; continue; }
    alive++;
    const k = Math.max(0, 1 - drag[i] * dt), i3 = i * 3;
    vel[i3] *= k; vel[i3 + 1] = vel[i3 + 1] * k - G * grav[i] * dt; vel[i3 + 2] *= k;
    pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
    const f = life[i] / maxLife[i];
    let b = Math.min(1, f * 2.2) * 0.85;
    if (twinkle[i] > 0 && f < 0.6) b *= 1 - twinkle[i] * (0.5 + 0.5 * Math.sin((i * 12.9898 + life[i] * 40) % 6.283));     // 尾段閃爍
    colr[i3] = base[i3] * b; colr[i3 + 1] = base[i3 + 1] * b; colr[i3 + 2] = base[i3 + 2] * b;
    size[i] = bsize[i] * (0.55 + 0.45 * f);
  }
  const g = points.geometry;
  g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.aSize.needsUpdate = true;
  points.material.uniforms.uScale.value = window.innerHeight * (window.devicePixelRatio || 1) * 1.54;
  points.visible = F.on || alive > 0;
}

function start() {
  if (!points) build();
  groundY = M.heightAt ? M.heightAt(TX, TZ) : 0;
  F.on = true; F.t = 0; F.jets = []; F.next = program();
  // 記下原本的時間與鏡頭，換成夜晚、把鏡頭拉到看得到整座塔的位置
  F.savedHour = M.getHour ? M.getHour() : null;
  if (M.setTime && (F.savedHour == null || (F.savedHour > 6 && F.savedHour < 18.5))) M.setTime(22); else F.savedHour = null;
  const v = M.view;
  F.savedLift = v.lift || 0;
  v.x = TX; v.z = TZ; v.dist = 135; v.pitch = 0.1; v.lift = 33;
  btn.classList.add('on'); btn.textContent = '停止煙火';
  M.toast && M.toast('101 煙火開始：可以拖曳旋轉、滾輪縮放；再按一次按鈕停止');
}
function stop() {
  F.on = false; F.jets = []; F.next = [];
  if (F.savedHour != null && M.setTime) M.setTime(F.savedHour);
  M.view.lift = F.savedLift;
  btn.classList.remove('on'); btn.textContent = '101 煙火';
}
btn.addEventListener('click', () => { if (F.on) stop(); else start(); btn.blur(); });
M.onFrame.push(step);
M.fireworks = { F, start, stop, step };
}
// 等地圖準備好再掛上去
(function wait() { if (window.TTMAP) init(window.TTMAP); else setTimeout(wait, 300); })();
})();
