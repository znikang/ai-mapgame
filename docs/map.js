// 北北基桃實景地圖 - 分塊載入的 three.js 檢視器
// 資料由 tools/build_tiles.py 產生：<資料夾>/index.js、overview.js、t/<x>_<z>.js
// 座標：x 向東、z 向南、y 向上，1 單位 = 10 公尺，區塊邊長 100 單位（1 公里）。
//
// 地面的做法：道路、綠地、水域這些「平的東西」不直接畫在場景裡，而是先烘焙成一張貼圖，
// 再貼到有高度起伏的地形網格上。這樣它們會完全服貼地形，也不會有圖層互相閃爍的問題。
// 遠景用一張涵蓋全區的貼圖加粗網格；鏡頭附近每個區塊各有一張細貼圖加細網格。
(function () {
'use strict';

const $ = (id) => document.getElementById(id);
const T = window.THREE;
const params = new URLSearchParams(location.search);
const TEST = params.get('test') === '1';
// 地圖分區：每一區是 docs/ 底下一個資料夾（north、central、south、east），各有自己的座標原點
const DATA = (params.get('region') || params.get('data') || 'north').replace(/[^a-z0-9_-]/gi, '');
const IS_NORTH = DATA === 'north';             // 地標、專屬造型的橋都寫死在北區的座標上，別區不能套用
window.TT_REGION = DATA;
// [資料夾, 選單上的名字, 網頁標題, 一開始看哪裡（經度, 緯度）]；做好一區就加一行
const REGIONS = [['north', '北區', '北北基桃實景地圖'], ['central', '中區', '竹苗中彰投實景地圖', [120.685, 24.137]], ['south', '南區', '雲嘉南高屏實景地圖', [120.302, 22.64]], ['east', '東區', '宜花東實景地圖', [121.605, 23.977]]];
const FONT = '"Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
function fail(msg) { const e = $('err'); e.style.display = 'flex'; e.textContent = msg; }
if (!T) { fail('載入失敗：找不到 three.global.js。'); return; }

let INDEX = null, OV = null;
const arrived = [];                // 已下載、等待建立網格的區塊資料
window.TT_INDEX = (d) => { INDEX = d; };
// 資料檔有兩種格式：原始的（build_tiles.py 直接輸出）與壓縮過的 v2（tools/pack_tiles.js）。
// v2 把座標存成「跟前一點的差」，再用可變長度編碼寫成文字；這裡解回原本的結構。
const DEC = new Int8Array(128).fill(-1);
'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.split('').forEach((c, i) => { DEC[c.charCodeAt(0)] = i; });
function dec(str) {
  const out = [];
  let u = 0, mul = 1;
  for (let i = 0; i < str.length; i++) {
    const c = DEC[str.charCodeAt(i)];
    u += (c & 31) * mul;
    if (c & 32) { mul *= 32; continue; }
    out.push(u & 1 ? -(u + 1) / 2 : u / 2);
    u = 0; mul = 1;
  }
  return out;
}
function unpolys(cntStr, xyStr, scale) {
  const cnt = dec(cntStr), xy = dec(xyStr), out = [];
  let k = 0, px = 0, pz = 0;
  for (const n of cnt) {
    const p = new Array(n * 2);
    for (let i = 0; i < n; i++) { px += xy[k++]; pz += xy[k++]; p[i * 2] = px / scale; p[i * 2 + 1] = pz / scale; }
    out.push(p);
  }
  return out;
}
const undelta = (a) => { for (let i = 1; i < a.length; i++) a[i] += a[i - 1]; return a; };
function unpackTile(d) {
  const o = { n: d.n };
  const rk = dec(d.r[0]), rw = dec(d.r[1]), rl = dec(d.r[2]);
  o.r = unpolys(d.r[3], d.r[4], 1).map((p, i) => [rk[i], rw[i], rl[i], p]);
  const bh = dec(d.b[0]), bc = dec(d.b[1]);
  o.b = unpolys(d.b[2], d.b[3], 1).map((p, i) => [bh[i], bc[i], p]);
  const gt = dec(d.g[0]);
  o.g = unpolys(d.g[1], d.g[2], 1).map((p, i) => [gt[i], p]);
  o.w = unpolys(d.w[0], d.w[1], 1);
  const vw = dec(d.rv[0]);
  o.rv = unpolys(d.rv[1], d.rv[2], 1).map((p, i) => [vw[i], p]);
  const tx = undelta(dec(d.t[0])), tz = undelta(dec(d.t[1])), ts = dec(d.t[2]);
  o.t = new Array(tx.length * 3);
  for (let i = 0; i < tx.length; i++) { o.t[i * 3] = tx[i]; o.t[i * 3 + 1] = tz[i]; o.t[i * 3 + 2] = ts[i]; }
  if (d.h) o.h = undelta(dec(d.h));
  return o;
}
function unpackOverview(d) {
  const o = Object.assign({}, d);
  const rk = dec(d.r[0]), rw = dec(d.r[1]);
  o.r = unpolys(d.r[2], d.r[3], 10).map((p, i) => [rk[i], rw[i] / 100, p]);
  o.w = unpolys(d.w[0], d.w[1], 10);
  const gt = dec(d.g[0]);
  o.g = unpolys(d.g[1], d.g[2], 10).map((p, i) => [gt[i], p]);
  const vw = dec(d.rv[0]);
  o.rv = unpolys(d.rv[1], d.rv[2], 10).map((p, i) => [vw[i] / 100, p]);
  const ll = dec(d.rl[0]);
  o.rl = unpolys(d.rl[1], d.rl[2], 10).map((p, i) => [ll[i], p]);
  const mh = dec(d.lm[0]), mc = dec(d.lm[1]);
  o.lm = unpolys(d.lm[2], d.lm[3], 100).map((p, i) => [mh[i] / 100, mc[i], p]);
  o.land = unpolys(d.land[0], d.land[1], 10);
  if (d.terrain) o.terrain = Object.assign({}, d.terrain, { h: undelta(dec(d.terrain.h)) });
  return o;
}
window.TT_OVERVIEW = (d) => { OV = d.v === 2 ? unpackOverview(d) : d; };
window.TT_TILE = (key, d) => { arrived.push([key, d.v === 2 ? unpackTile(d) : d]); };
function loadScript(src, done) {
  const s = document.createElement('script');
  s.src = src;
  s.onload = () => { s.remove(); done(true); };
  s.onerror = () => { s.remove(); done(false); };
  document.head.appendChild(s);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const col = (r, g, b) => new T.Color().setRGB(r, g, b, T.SRGBColorSpace);
// 頂點色以 0-255 的線性值儲存
const c8 = (r, g, b) => { const c = col(r, g, b); return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)]; };

// ---------------------------------------------------------------- 繪圖基礎

const canvas = $('view');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: TEST, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
const MAX_TEX = renderer.capabilities.maxTextureSize;
const QUALITIES = {
  // tex / mid / near：地面貼圖解析度，依區塊離視角中心的遠近分三級
  // det：離視角中心多近的區塊要加上立體的陽台、雨遮（0 表示不加）；full：多近的區塊用完整版的建築網格
  // post：後製（環境光遮蔽與泛光）用的多重取樣數，0 表示不開；soft：陰影邊緣的柔和程度
  // treeNear / treeMid：樹的三級距離（近：完整造型，中：簡化成小球，更遠：不畫）
  high: { label: '高', pr: 2, shadow: 4096, tiles: 80, tex: 1024, mid: 2048, near: 4096, ov: 8192, det: 190, full: 330, post: 4, soft: 2.8, treeNear: 260, treeMid: 520 },
  med: { label: '中', pr: 1.5, shadow: 2048, tiles: 60, tex: 1024, mid: 2048, near: 2048, ov: 8192, det: 130, full: 240, post: 2, soft: 2.2, treeNear: 200, treeMid: 420 },
  low: { label: '低', pr: 1, shadow: 0, tiles: 36, tex: 512, mid: 1024, near: 1024, ov: 4096, det: 0, full: 150, post: 0, soft: 1.6, treeNear: 140, treeMid: 300 },
};
let quality = 'med', qualityChosen = false;
try {
  const q = localStorage.getItem('tt_quality');
  if (q && QUALITIES[q]) { quality = q; qualityChosen = true; }
} catch (e) { /* 無法使用儲存空間時用預設值 */ }
// 手機、平板沒選過畫質時先用「低」，跑得動再自己往上調
if (!qualityChosen && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) quality = 'low';

const scene = new T.Scene();
const DAY = { sky: col(0.76, 0.85, 0.93), top: col(0.2, 0.43, 0.8), sea: col(0.2, 0.44, 0.6) };
const NIGHTC = { sky: col(0.05, 0.07, 0.13), top: col(0.005, 0.01, 0.03) };
scene.background = DAY.sky.clone();
scene.fog = new T.FogExp2(DAY.sky.clone(), 0.0015);
const camera = new T.PerspectiveCamera(36, 1, 2, 4000);
// 天氣：g 是天空往灰色靠的程度，sun / hemi / fog 是陽光、環境光、霧的倍率，cloud 是雲量
const WEATHERS = {
  clear: { label: '晴', g: 0, sun: 1, hemi: 1, fog: 1, cloud: 0.3, rain: 0 },
  cloudy: { label: '多雲', g: 0.35, sun: 0.65, hemi: 1.08, fog: 1.25, cloud: 0.62, rain: 0 },
  overcast: { label: '陰', g: 0.82, sun: 0.2, hemi: 1.3, fog: 1.7, cloud: 1, rain: 0 },
  rain: { label: '雨', g: 0.92, sun: 0.1, hemi: 1.1, fog: 2.6, cloud: 1, rain: 1 },
  fog: { label: '霧', g: 0.75, sun: 0.22, hemi: 1.25, fog: 6, cloud: 0.15, rain: 0 },
  snow: { label: '雪', g: 0.8, sun: 0.3, hemi: 1.4, fog: 2.4, cloud: 1, rain: 0, snow: 1 },
  typhoon: { label: '颱風', g: 1, sun: 0.05, hemi: 0.95, fog: 3.6, cloud: 1, rain: 1, wind: 1 },   // 雨更密、斜著打
};
let weather = 'clear';
const NIGHT_U = { value: 0 };       // 給天空著色器用的日夜值（跟 NIGHT 同步）
let DARK = false;                  // 現在算不算夜晚（決定路燈、車燈、地標打燈要不要開）
const ENV = { drift: { value: new T.Vector2(0.02, 0.008) }, csSun: { value: new T.Vector2(0.7, 0.86) }, csK: { value: 0.35 }, haze: { value: new T.Color(0.6, 0.7, 0.85) }, clear: { value: 1 }, time: { value: 0 }, cover: { value: 0.3 }, cloudCol: { value: col(1, 1, 1) }, fogK: 1, snow: { value: 0 } };   // snow：積雪程度，屋頂、地面、樹的著色器共用
const NOISE_GLSL = `
float hN(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hN(i), hN(i + vec2(1.0, 0.0)), f.x), mix(hN(i + vec2(0.0, 1.0)), hN(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vN(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
`;
// 雲影：跟低空雲層用同一張雜訊圖，沿著陽光方向投到地面，所以影子會跟著雲一起飄。
// 地面、建築、樹的著色器都用這一段，三者的影子才會連成一片。
const CLOUD_GLSL = `
uniform float uCsTime; uniform float uCsCover; uniform vec2 uCsSun; uniform float uCsK; uniform vec2 uCsDrift;
float cloudShade(vec3 wp) {
  if (uCsK <= 0.001) return 1.0;
  vec2 p = (wp.xz + uCsSun * (130.0 - wp.y)) * 0.0045 + uCsTime * uCsDrift;
  return 1.0 - uCsK * smoothstep(0.58 - uCsCover * 0.2, 0.8 - uCsCover * 0.2, fbm(p));
}
`;
function cloudUniforms(sh) { sh.uniforms.uCsTime = ENV.time; sh.uniforms.uCsCover = ENV.cover; sh.uniforms.uCsSun = ENV.csSun; sh.uniforms.uCsK = ENV.csK; sh.uniforms.uCsDrift = ENV.drift; }
const sky = new T.Mesh(
  new T.SphereGeometry(1, 24, 12),
  new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uDrift: ENV.drift, top: { value: DAY.top.clone() }, bottom: { value: DAY.sky.clone() }, uTime: ENV.time, uCover: ENV.cover, uCloud: ENV.cloudCol, uNight: NIGHT_U, uClear: ENV.clear, uHaze: ENV.haze, uSun: { value: new T.Vector3(0.5, 0.72, 0.62).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec2 uDrift; uniform vec3 top; uniform vec3 bottom; uniform float uTime; uniform float uCover; uniform vec3 uCloud; uniform float uNight; uniform float uClear; uniform vec3 uSun; uniform vec3 uHaze; varying vec3 vP;' + NOISE_GLSL + `
      void main(){
        vec3 d = normalize(vP);
        float h = clamp(d.y * 1.6, 0.0, 1.0);
        vec3 c = mix(bottom, top, pow(h, 0.7));
        c = mix(uHaze, c, smoothstep(-0.02, 0.11, d.y));   // 地平線附近融進遠景的霧色，遠山和天空才接得起來
        // 太陽（夜晚是月亮）與周圍的光暈；夜晚再加上星星。天氣越陰越看不到
        float sd = max(dot(d, uSun), 0.0);
        float disc = smoothstep(0.9992, 0.9996, sd);
        c += mix(vec3(1.0, 0.93, 0.75) * (disc * 2.0 + pow(sd, 180.0) * 0.5 + pow(sd, 12.0) * 0.12), vec3(0.9, 0.92, 1.0) * (disc * 0.9 + pow(sd, 300.0) * 0.25), uNight) * uClear;
        if (uNight > 0.5 && d.y > 0.02) {
          vec2 sp = d.xz / (d.y + 0.3) * 110.0;
          float st = step(0.997, hN(floor(sp))) * (0.5 + 0.5 * sin(uTime * 2.0 + hN(floor(sp) + 7.0) * 40.0));
          c += vec3(0.8, 0.85, 1.0) * st * smoothstep(0.02, 0.25, d.y) * uClear;
        }
        if (d.y > 0.015) {
          // 把天球投影到一個平面上畫雲，越靠近地平線越淡
          vec2 uv = d.xz / (d.y + 0.12) * 1.3 + uTime * uDrift * 0.6;
          float n = fbm(uv);
          float a = smoothstep(0.78 - uCover * 0.5, 1.0 - uCover * 0.42, n) * smoothstep(0.015, 0.16, d.y);
          c = mix(c, uCloud * (0.82 + 0.18 * n), a * (0.55 + 0.45 * uCover));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
sky.renderOrder = -10;
sky.frustumCulled = false;
scene.add(sky);
// 低空的雲層：拉遠時從上方看得到一朵朵雲飄過。為了不擋住地圖，再陰的天也只蓋住一部分
const CLOUD_Y = 130;
const cloudLayer = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: T.DoubleSide,
    uniforms: { uDrift: ENV.drift, uTime: ENV.time, uCover: ENV.cover, uCloud: ENV.cloudCol, uFade: { value: 1 } },
    vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec2 uDrift; uniform float uTime; uniform float uCover; uniform vec3 uCloud; uniform float uFade; varying vec3 vW; varying vec2 vU;' + NOISE_GLSL + `
      void main(){
        vec2 p = vW.xz * 0.0045 + uTime * uDrift;
        float n = fbm(p);
        float a = smoothstep(0.58 - uCover * 0.2, 0.8 - uCover * 0.2, n);
        float edge = 1.0 - smoothstep(0.3, 0.5, length(vU - 0.5));
        a *= edge * uFade * (0.5 + 0.3 * uCover);
        if (a < 0.004) discard;
        gl_FragColor = vec4(uCloud * (0.86 + 0.14 * n), a);
      }`,
  }));
cloudLayer.rotation.x = -Math.PI / 2;
cloudLayer.renderOrder = 5;
cloudLayer.frustumCulled = false;
scene.add(cloudLayer);
// 雨：一批短線段在視角中心周圍的方盒裡往下掉，位置全在著色器裡算，不佔 CPU
const RAIN_N = 12000;                // 一般下雨只用其中約四成，颱風全開
const rain = (() => {
  const pos = new Float32Array(RAIN_N * 6), tip = new Float32Array(RAIN_N * 2);
  for (let i = 0; i < RAIN_N; i++) {
    const x = Math.random(), y = Math.random(), z = Math.random();
    pos.set([x, y, z, x, y, z], i * 6);
    tip[i * 2 + 1] = 1;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('aTip', new T.BufferAttribute(tip, 1));
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: ENV.time, uCenter: { value: new T.Vector3() }, uSize: { value: 100 }, uCol: { value: col(0.8, 0.85, 0.92) }, uDense: { value: 0.42 }, uWind: { value: 0 }, uWDir: { value: new T.Vector2(1, 0) }, uMask: { value: null }, uMaskOn: { value: 0 }, uMaskBox: { value: new T.Vector4(0, 0, 1, 1) } },
    vertexShader: `attribute float aTip; uniform float uTime; uniform vec3 uCenter; uniform float uSize; uniform float uDense; uniform float uWind; uniform vec2 uWDir; uniform sampler2D uMask; uniform float uMaskOn; uniform vec4 uMaskBox; varying float vA;
      void main(){
        vec3 p = position;
        float on = step(position.z, uDense);
        p.y = fract(p.y - uTime * (1.1 + p.x * 0.5) * (1.0 + uWind * 0.4));
        p.xz = fract(p.xz + uTime * uWind * 0.35 * uWDir);   // 雨順著風飄
        vec3 w = uCenter + (p - vec3(0.5, 0.0, 0.5)) * vec3(uSize, uSize * 0.8, uSize);
        w.y += aTip * uSize * 0.03; w.xz -= aTip * uSize * (0.006 + uWind * 0.03) * uWDir;
        vA = (0.38 - aTip * 0.28) * on;
        if (uMaskOn > 0.5) {                                   // 雷達回波：只有真的有雨的地方才下
          vec2 mu = vec2((w.x - uMaskBox.x) / (uMaskBox.z - uMaskBox.x), (w.z - uMaskBox.y) / (uMaskBox.w - uMaskBox.y));
          float m = (mu.x < 0.0 || mu.y < 0.0 || mu.x > 1.0 || mu.y > 1.0) ? 0.0 : texture2D(uMask, mu).r;
          vA *= smoothstep(0.02, 0.25, m) * (0.6 + 0.6 * m);
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA); }',
  });
  const l = new T.LineSegments(g, m);
  l.frustumCulled = false;
  l.visible = false;
  l.renderOrder = 6;
  return l;
})();
scene.add(rain);
// 雪：跟雨同一套做法，改成慢慢飄的小白點
const snowfall = (() => {
  const N = 6000, pos = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) pos[i] = Math.random();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: ENV.time, uCenter: { value: new T.Vector3() }, uSize: { value: 100 }, uPx: { value: 3 } },
    vertexShader: `uniform float uTime; uniform vec3 uCenter; uniform float uSize; uniform float uPx;
      void main(){
        vec3 p = position;
        p.y = fract(p.y - uTime * (0.07 + p.z * 0.05));
        p.x = fract(p.x + sin(uTime * 0.6 + position.y * 40.0) * 0.012 + uTime * 0.01);
        vec3 w = uCenter + (p - vec3(0.5, 0.0, 0.5)) * vec3(uSize, uSize * 0.8, uSize);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        gl_PointSize = uPx * (0.6 + position.x * 0.9);
      }`,
    fragmentShader: 'void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, 0.85 * (1.0 - d * 1.4)); }',
  });
  const pts = new T.Points(g, m);
  pts.frustumCulled = false;
  pts.visible = false;
  pts.renderOrder = 6;
  return pts;
})();
scene.add(snowfall);
const hemi = new T.HemisphereLight(col(0.8, 0.88, 1.0), col(0.55, 0.52, 0.48), 1.0);
scene.add(hemi);
const sun = new T.DirectionalLight(col(1.0, 0.95, 0.86), 4.5);
const SUN_DIR = new T.Vector3(0.5, 0.72, 0.62).normalize();   // 目前的光源方向（白天是太陽、夜晚是月亮），由 setTime 更新
sky.material.uniforms.uSun.value = SUN_DIR;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 1400;
sun.shadow.radius = 1.6;
sun.shadow.autoUpdate = false;
scene.add(sun, sun.target);
const shadowState = { x: NaN, z: NaN, ext: -1, dirty: false, last: 0 };
const NIGHT = { value: 0 };        // 0 白天、1 夜晚；所有建築著色器共用這個數值

// 會自動長大的頂點緩衝：位置用 Float32，法線用 Int8，顏色用 Uint8，省記憶體
class Geo {
  constructor(cap, withInfo) {
    this.n = 0; this.ni = 0;
    this.pos = new Float32Array(cap * 3); this.nor = new Int8Array(cap * 3); this.col = new Uint8Array(cap * 3);
    this.idx = new Uint32Array(cap * 2);
    // 建築用：每個頂點帶著該棟的亂數種子、立面樣式與牆頂高度，給著色器畫窗戶
    this.info = withInfo ? new Uint8Array(cap * 2) : null;
    this.hgt = withInfo ? new Float32Array(cap * 2) : null;
    this.seed = 0; this.style = 0; this.base = 0; this.top = 0;
  }
  v(x, y, z, nx, ny, nz, c) {
    if (this.n * 3 >= this.pos.length) {
      const grow = (a, C) => { const b = new C(a.length * 2); b.set(a); return b; };
      this.pos = grow(this.pos, Float32Array); this.nor = grow(this.nor, Int8Array); this.col = grow(this.col, Uint8Array);
      if (this.info) { this.info = grow(this.info, Uint8Array); this.hgt = grow(this.hgt, Float32Array); }
    }
    if (this.info) { this.info[this.n * 2] = this.seed; this.info[this.n * 2 + 1] = this.style; this.hgt[this.n * 2] = this.base; this.hgt[this.n * 2 + 1] = this.top; }
    const o = this.n * 3;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.nor[o] = nx * 127; this.nor[o + 1] = ny * 127; this.nor[o + 2] = nz * 127;
    this.col[o] = c[0]; this.col[o + 1] = c[1]; this.col[o + 2] = c[2];
    return this.n++;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.idx.length) { const b2 = new Uint32Array(this.idx.length * 2); b2.set(this.idx); this.idx = b2; }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  // 朝上的三角形：three.js 以逆時針為正面，從上方看必須是逆時針
  up(a, b, c) {
    const p = this.pos;
    const ny = (p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2]);
    if (ny < 0) this.tri(a, c, b); else this.tri(a, b, c);
  }
  mesh(material) {
    if (!this.ni) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.pos.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new T.BufferAttribute(this.nor.slice(0, this.n * 3), 3, true));
    g.setAttribute('color', new T.BufferAttribute(this.col.slice(0, this.n * 3), 3, true));
    if (this.info) {
      g.setAttribute('aInfo', new T.BufferAttribute(this.info.slice(0, this.n * 2), 2, false));
      g.setAttribute('aH', new T.BufferAttribute(this.hgt.slice(0, this.n * 2), 2));
    }
    g.setIndex(new T.BufferAttribute(this.n > 65535 ? this.idx.slice(0, this.ni) : new Uint16Array(this.idx.subarray(0, this.ni)), 1));
    return new T.Mesh(g, material);
  }
}

// 把折線的轉折修成圓弧：每個轉折點前後各退一段，中間用曲線接起來。
// R 是轉彎半徑的上限；線段太短時會自動縮小，所以不會把路拉離原本的位置太多。
// 道路是烘焙進地面貼圖的，多出來的頂點只在烘焙時用到，不影響執行時的效能。
function smoothLine(p, sc, R) {
  const n = p.length >> 1, out = [p[0] * sc, p[1] * sc];
  for (let i = 1; i < n - 1; i++) {
    const ax = p[i * 2 - 2] * sc, az = p[i * 2 - 1] * sc, bx = p[i * 2] * sc, bz = p[i * 2 + 1] * sc, cx = p[i * 2 + 2] * sc, cz = p[i * 2 + 3] * sc;
    const l1 = Math.hypot(ax - bx, az - bz), l2 = Math.hypot(cx - bx, cz - bz);
    if (l1 < 1e-4 || l2 < 1e-4) { out.push(bx, bz); continue; }
    const d1x = (ax - bx) / l1, d1z = (az - bz) / l1, d2x = (cx - bx) / l2, d2z = (cz - bz) / l2;
    const theta = Math.acos(Math.max(-1, Math.min(1, -(d1x * d2x + d1z * d2z))));   // 轉了多少角度
    const t = theta < 0.1 ? 0 : Math.min(R * Math.tan(Math.min(theta, 2.6) / 2), 0.45 * Math.min(l1, l2));
    if (t < 0.03) { out.push(bx, bz); continue; }
    const p1x = bx + d1x * t, p1z = bz + d1z * t, p2x = bx + d2x * t, p2z = bz + d2z * t, k = theta > 0.9 ? 6 : theta > 0.35 ? 4 : 2;
    for (let j = 0; j <= k; j++) {
      const u = j / k, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
      out.push(w0 * p1x + w1 * bx + w2 * p2x, w0 * p1z + w1 * bz + w2 * p2z);
    }
  }
  if (n > 1) out.push(p[n * 2 - 2] * sc, p[n * 2 - 1] * sc);
  return out;
}
const ROAD_R = [3.0, 2.6, 2.0, 1.3, 0.8, 0.8, 0.5];     // 各級道路的轉彎半徑上限

function discFill(geo, cx, cz, r, y, c) {
  const o = geo.v(cx, y, cz, 0, 1, 0, c);
  let prev = geo.v(cx + r, y, cz, 0, 1, 0, c);
  for (let s = 1; s <= 16; s++) {
    const a = s * Math.PI / 8, cur = geo.v(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, 0, 1, 0, c);
    geo.up(o, prev, cur);
    prev = cur;
  }
}

function ribbon(geo, p, sc, w, y, discs, c) {
  const hw = w * 0.5, cnt = p.length >> 1;
  for (let i = 0; i < cnt - 1; i++) {
    const ax = p[i * 2] * sc, az = p[i * 2 + 1] * sc, bx = p[i * 2 + 2] * sc, bz = p[i * 2 + 3] * sc;
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L < 0.001) continue;
    const nx = -dz / L * hw, nz = dx / L * hw;
    const a = geo.v(ax - nx, y, az - nz, 0, 1, 0, c), b = geo.v(ax + nx, y, az + nz, 0, 1, 0, c);
    const d = geo.v(bx + nx, y, bz + nz, 0, 1, 0, c), e = geo.v(bx - nx, y, bz - nz, 0, 1, 0, c);
    geo.up(a, b, d); geo.up(a, d, e);
  }
  if (discs) {
    for (let i = 0; i < cnt; i++) {
      const cx = p[i * 2] * sc, cz = p[i * 2 + 1] * sc;
      const o = geo.v(cx, y, cz, 0, 1, 0, c);
      let prev = geo.v(cx + hw, y, cz, 0, 1, 0, c);
      for (let s = 1; s <= 10; s++) {
        const a = s * Math.PI / 5, cur = geo.v(cx + Math.cos(a) * hw, y, cz + Math.sin(a) * hw, 0, 1, 0, c);
        geo.up(o, prev, cur);
        prev = cur;
      }
    }
  }
}

function polyFill(geo, p, sc, y, c) {
  const pts = [];
  for (let i = 0; i < p.length; i += 2) pts.push(new T.Vector2(p[i] * sc, p[i + 1] * sc));
  let faces = [];
  try { faces = T.ShapeUtils.triangulateShape(pts, []); } catch (e) { faces = []; }
  const base = geo.n;
  for (const q of pts) geo.v(q.x, y, q.y, 0, 1, 0, c);
  for (const f of faces) geo.up(base + f[0], base + f[1], base + f[2]);
}

function polyFill(geo, p, sc, y, c) {
  const pts = [];
  for (let i = 0; i < p.length; i += 2) pts.push(new T.Vector2(p[i] * sc, p[i + 1] * sc));
  let faces = [];
  try { faces = T.ShapeUtils.triangulateShape(pts, []); } catch (e) { faces = []; }
  const base = geo.n;
  for (const q of pts) geo.v(q.x, y, q.y, 0, 1, 0, c);
  for (const f of faces) geo.up(base + f[0], base + f[1], base + f[2]);
}

// 高架橋面：兩端貼著地面高度，中間取「地面」與「兩端連線」較高者再加上層高，
// 這樣跨河、跨谷的橋不會跟著地形掉下去。topCol 是橋面顏色。
const DECK = c8(0.7, 0.7, 0.68);
// ---- 淡江大橋 ----
// 資料裡橋面只是一般的高架道路。這裡把跨河那一段抬高，並補上主塔、斜拉鋼索與整片橋面。
// A：八里端、B：淡水端（直線跨河段的兩端），TOWER：主塔在這條線上離 A 的距離（主塔偏淡水側）
const DJ = { ax: -1851, az: -1890, bx: -1831, bz: -1966, tower: 52.7, lift: 1.3, deckY: 2.0 };
DJ.len = Math.hypot(DJ.bx - DJ.ax, DJ.bz - DJ.az); DJ.dx = (DJ.bx - DJ.ax) / DJ.len; DJ.dz = (DJ.bz - DJ.az) / DJ.len;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 橋的路線（八里引道 → 彎道 → 跨河直線段 → 淡水引道）與各點的橋面高度。
// 資料裡這一帶的車道分成好幾條、各自標了不同的層數，直接畫會一階一階地斷開；
// 所以路線附近的橋面一律改用這條高度曲線，所有車道就會接成同一片。
const DJ_ROUTE = [[-1940, -1800, 0.7], [-1902, -1832, 1.4], [-1874, -1854.5, 1.8], [-1866, -1861, 1.9], [-1860, -1868, 2], [-1855.5, -1875, 2], [-1852, -1882.5, 2], [-1850.5, -1889, 2], [-1831, -1966, 2], [-1828, -1976, 1.7], [-1822, -1986, 1.4]];
// 回傳 [權重, 橋面高度]：權重 1 表示就在橋上，0 表示跟這座橋無關
const DJ_OUT = [0, 0];
function bridgeTarget(x, z) {
  DJ_OUT[0] = 0;
  if (!IS_NORTH) return DJ_OUT;
  if (x < -1950 || x > -1810 || z < -1996 || z > -1790) return DJ_OUT;
  let best = 1e9, h = 0;
  for (let i = 0; i + 1 < DJ_ROUTE.length; i++) {
    const a = DJ_ROUTE[i], b = DJ_ROUTE[i + 1], ex = b[0] - a[0], ez = b[1] - a[1];
    const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
    if (d < best) { best = d; h = a[2] + (b[2] - a[2]) * t; }
  }
  DJ_OUT[0] = 1 - sstep(3.5, 5.5, best); DJ_OUT[1] = h;
  return DJ_OUT;
}
// 資料裡主塔是一棟方柱狀的「建築」，改用專屬造型後要略過它
// 兩廳院：位置與方向取自資料裡這兩棟的輪廓（first 是輪廓的第一個點，用來認出並略過原本的方塊）
const PALACES = [
  { name: '國家戲劇院', x: -825.06, z: -390.51, hu: 5.38, hv: 5.15, angle: -0.493, first: [-828.63, -395.16], gable: false },
  { name: '國家音樂廳', x: -815, z: -409.11, hu: 5.13, hv: 5.15, angle: 2.65, first: [-817.82, -414.65], gable: true },
];
// 自由廣場牌樓：在紀念堂中軸線的西端（位置取自資料裡牌樓的輪廓），寬約 80 公尺、高約 30 公尺
const GATE = { x: -830.1, z: -405.3, angle: 1.078, first: [-831.55, -402.14] };
// 台北府城的城門（位置取自資料裡的輪廓）。北門保留清代原貌：封閉的紅色城樓、紅瓦歇山頂；
// 東門、南門、小南門是 1966 年改建的北方宮殿式：城台上一圈紅柱、重簷屋頂（西門已在日治時期拆除）
const CITY_GATES = [
  { name: '北門（承恩門）', x: -895.67, z: -527.76, hu: 0.76, hv: 0.57, angle: 1.302 + Math.PI / 2, first: [-896.25, -528.5], palace: false },
  { name: '景福門（東門）', x: -830.56, z: -431.5, hu: 0.88, hv: 0.68, angle: -0.258 + Math.PI / 2, first: [-831.29, -431.16], palace: true },
  // 南門是五座城門裡最大的。位置先用查到的經緯度換算（北緯 25.035119、東經 121.514989），再對到資料裡同一位置的輪廓
  { name: '南門（麗正門）', x: -857.35, z: -388.41, hu: 1.08, hv: 0.62, angle: -0.136, first: [-858.89, -389.6], palace: true, sc: 1.25 },
  { name: '小南門（重熙門）', x: -927.33, z: -408.12, hu: 0.75, hv: 0.62, angle: 2.714, first: [-926.45, -408.41], palace: true, sc: 0.9 },
];
// 有專屬造型、要略過原本方塊的建築（用輪廓的第一個點判斷）
// landmarks.js 另外補上的地標：把資料裡原本那幾棟拿掉
const SITE_SKIP = [];
for (const S of window.TT_LM_SITES || []) if ((S.region || 'north') === DATA && window.TT_LM && window.TT_LM[S.key]) for (const q of S.skip || []) SITE_SKIP.push(q);
const isBridgeTower = (x, z) => {
  for (const q of SITE_SKIP) if (Math.abs(x - q[0]) + Math.abs(z - q[1]) < 0.06) return true;
  if (!IS_NORTH) return false;
  if (Math.hypot(x - (DJ.ax + DJ.dx * DJ.tower), z - (DJ.az + DJ.dz * DJ.tower)) < 4) return true;
  for (const P of PALACES) if (Math.abs(x - P.first[0]) + Math.abs(z - P.first[1]) < 0.3) return true;
  for (const G of CITY_GATES) if (Math.abs(x - G.first[0]) + Math.abs(z - G.first[1]) < 0.3) return true;
  return Math.abs(x - GATE.first[0]) + Math.abs(z - GATE.first[1]) < 0.3;
};
// 中國宮殿式建築：白色台基、一圈紅柱、重簷的黃色琉璃瓦屋頂。
// 戲劇院是四面斜下來的廡殿頂，音樂廳是上半有山牆的歇山頂。
// 細緻版的造型放在 landmarks.js；那邊沒有（或出錯）就回傳 false，改用這裡的簡易版
// 地標離鏡頭太遠（在畫面上只剩幾個點）就不畫，省下繪製次數。r 是地標的大小，高樓看得遠所以算大一點
// 地標佔的範圍（斜的長方形）：裡面不種樹，免得樹從屋頂穿出來
const LM_ZONES = [];
function lmZone(x, z, angle, hu, hv) { LM_ZONES.push({ x, z, cs: Math.cos(angle), sn: Math.sin(angle), hu, hv, r: Math.hypot(hu, hv) }); }
// 森林界線：臺灣高山大約 3,500 公尺以上就只剩箭竹草坡和裸岩，樹越往上越稀，3,650 公尺以上不長樹
function treeLine(TL, hf) {
  let top = false;
  for (let i = 0; i < TL.length; i += 3) if (hf(TL[i] * 0.01, TL[i + 1] * 0.01) > 345) { top = true; break; }
  if (!top) return TL;
  const out = [];
  for (let i = 0; i < TL.length; i += 3) {
    const h = hf(TL[i] * 0.01, TL[i + 1] * 0.01), r = Math.abs(Math.sin(TL[i] * 12.9898 + TL[i + 1] * 78.233) * 43758.5453) % 1;
    if (h < 345 || r > (h - 345) / 20) out.push(TL[i], TL[i + 1], TL[i + 2]);
  }
  return out;
}
function lmClearTrees(TL, ox, oz) {
  const near = LM_ZONES.filter((q) => q.x + q.r > ox && q.x - q.r < ox + TS && q.z + q.r > oz && q.z - q.r < oz + TS);
  if (!near.length) return TL;
  const out = [];
  for (let i = 0; i < TL.length; i += 3) {
    const wx = ox + TL[i] * 0.01, wz = oz + TL[i + 1] * 0.01;
    let hit = false;
    for (const q of near) { const dx = wx - q.x, dz = wz - q.z; if (Math.abs(dx * q.cs - dz * q.sn) < q.hu && Math.abs(dx * q.sn + dz * q.cs) < q.hv) { hit = true; break; } }
    if (!hit) out.push(TL[i], TL[i + 1], TL[i + 2]);
  }
  return out;
}
// ---------------------------------------------------------------- 風力發電機
// 位置來自 OSM（tools/extras.py 產生 <資料夾>/extra.js），陸上、離岸都有。全部用三個 InstancedMesh 畫：塔、機艙、葉片；
// 葉片每一幀改矩陣讓它轉。機頭一律朝東北（冬天的季風方向），大小約為實物：塔高 90 公尺、葉片 50 公尺。
const WIND = { n: 0, rotor: null, pos: null, ph: null, yaw: null, t: 0 };
function mergeGeo(list) {
  const P = [], N = [], I = []; let base = 0;
  for (const g of list) {
    const gp = g.attributes.position, gn = g.attributes.normal, gi = g.index;
    for (let i = 0; i < gp.count; i++) { P.push(gp.getX(i), gp.getY(i), gp.getZ(i)); N.push(gn.getX(i), gn.getY(i), gn.getZ(i)); }
    if (gi) for (let i = 0; i < gi.count; i++) I.push(base + gi.getX(i)); else for (let i = 0; i < gp.count; i++) I.push(base + i);
    base += gp.count;
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setIndex(I);
  return o;
}
function addWind() {
  const L = window.TT_EXTRA && window.TT_EXTRA.wind;
  if (!L || !L.length) return;
  const n = L.length / 2, HUB = 9, BL = 5;
  const white = stdMat(0.93, 0.94, 0.95, { roughness: 0.45 });
  const tower = new T.InstancedMesh(new T.CylinderGeometry(0.16, 0.3, HUB + 1.5, 10).translate(0, (HUB + 1.5) / 2 - 1.5, 0), white, n);
  const nac = new T.InstancedMesh(mergeGeo([new T.BoxGeometry(0.5, 0.45, 1.5).translate(0, HUB, -0.25), new T.SphereGeometry(0.3, 10, 8).scale(1, 1, 1.5).translate(0, HUB, 0.6)]), white, n);
  const blades = [];
  for (let k = 0; k < 3; k++) blades.push(new T.CylinderGeometry(0.05, 0.24, BL, 6).scale(1, 1, 0.3).rotateY(0.25).translate(0, BL / 2 + 0.15, 0).rotateZ(k * Math.PI * 2 / 3));
  const rotor = new T.InstancedMesh(mergeGeo(blades), white, n);
  const m4 = new T.Matrix4();
  WIND.pos = new Float32Array(n * 3); WIND.ph = new Float32Array(n); WIND.yaw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = L[i * 2], z = L[i * 2 + 1], y = Math.max(coarseH(x, z), 0), r = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, yaw = Math.PI * 0.75 + (r - 0.5) * 0.3;
    m4.makeRotationY(yaw).setPosition(x, y, z);
    tower.setMatrixAt(i, m4); nac.setMatrixAt(i, m4);
    WIND.pos[i * 3] = x + Math.sin(yaw) * 0.72; WIND.pos[i * 3 + 1] = y + HUB; WIND.pos[i * 3 + 2] = z + Math.cos(yaw) * 0.72;
    WIND.ph[i] = r * 6.283; WIND.yaw[i] = yaw;
  }
  for (const m of [tower, nac, rotor]) { m.frustumCulled = false; m.castShadow = true; scene.add(m); }
  rotor.instanceMatrix.setUsage(T.DynamicDrawUsage);
  WIND.n = n; WIND.rotor = rotor;
  // 航空警示燈：機艙頂上一顆紅燈，晚上所有風機一起慢慢閃
  const red = [];
  for (let i = 0; i < n; i++) { const x = L[i * 2], z = L[i * 2 + 1]; red.push(x, Math.max(coarseH(x, z), 0) + HUB + 0.32, z); }
  WIND.redMat = new T.PointsMaterial({ map: lampMat.map, color: col(1, 0.12, 0.08), size: 5, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending, fog: false });
  scene.add(lampPoints(red, WIND.redMat));
  windStep(0);
}
const _wm = new T.Matrix4(), _wr = new T.Matrix4();
function windStep(dt) {
  if (!WIND.n) return;
  WIND.t += dt;
  for (let i = 0; i < WIND.n; i++) {
    _wm.makeRotationY(WIND.yaw[i]); _wr.makeRotationZ(WIND.ph[i] + WIND.t * (1.1 + (WIND.ph[i] % 1) * 0.3));
    _wm.multiply(_wr).setPosition(WIND.pos[i * 3], WIND.pos[i * 3 + 1], WIND.pos[i * 3 + 2]);
    WIND.rotor.setMatrixAt(i, _wm);
  }
  WIND.rotor.instanceMatrix.needsUpdate = true;
  if (WIND.redMat) { const ph = (WIND.t * 0.5) % 1; WIND.redMat.opacity = ph < 0.45 ? 0.95 : 0.12; }
}
// 建築密度貼圖（tools/extras.py 算出每個區塊的建築數，存在 <區>/extra.js）：地面著色用來分辨城鎮與鄉間
const DENS = { tex: null, o: new T.Vector2(0, 0), s: new T.Vector2(1, 1) };
function densTex() {
  if (DENS.tex) return DENS.tex;
  const D = window.TT_EXTRA && window.TT_EXTRA.dens;
  let data = new Uint8Array([255]), cols = 1, rows = 1;
  if (D) {
    const bin = atob(D.d); data = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i); cols = D.cols; rows = D.rows; DENS.o.set(D.tx0 * TS, D.tz0 * TS); DENS.s.set(cols * TS, rows * TS);
    // 模糊兩次：一公里一格的密度直接內插會在區塊邊界留下直線，先抹平
    for (let pass = 0; pass < 2; pass++) {
      const o = new Uint8Array(data.length);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        let sm = 0, w = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= cols || jj >= rows) continue; const k = (di || dj) ? 1 : 2; sm += data[jj * cols + ii] * k; w += k; }
        o[j * cols + i] = Math.round(sm / w);
      }
      data = o;
    }
  }
  DENS.tex = new T.DataTexture(data, cols, rows, T.RedFormat, T.UnsignedByteType);
  DENS.tex.magFilter = DENS.tex.minFilter = T.LinearFilter; DENS.tex.wrapS = DENS.tex.wrapT = T.ClampToEdgeWrapping;
  DENS.tex.needsUpdate = true;
  return DENS.tex;
}
const LM_TRACK = [];
function lmTrack(g, r) { LM_TRACK.push([g, r * 130]); }
// 地標一開始用粗網格的高度擺；所在區塊的細地形載入後再貼一次地面（山坡、岬角上的地標才不會埋進地裡或浮在空中）
const SITE_GROUPS = [];
function siteSettle() {
  for (const q of SITE_GROUPS) {
    const has = tileH.has(q.k);
    if (has === !!q.fine) continue;
    q.fine = has;
    q.g.position.y = has ? heightAt(q.S.x, q.S.z) - 0.02 : q.y0;
  }
}
function lmCull() {
  siteLazy();
  siteSettle();
  for (const [g, lim] of LM_TRACK) g.visible = Math.hypot(camera.position.x - g.position.x, camera.position.y - g.position.y, camera.position.z - g.position.z) < lim;
}
function lmDetail(key, g, arg) {
  const f = window.TT_LM && window.TT_LM[key];
  if (!f) return false;
  try { f({ T, g, stdMat, rods, heightAt }, arg); lmTrack(g, arg && arg.far ? 1e6 : arg && arg.hu ? Math.max(arg.hu, arg.hv) * (g.scale.x || 1) + 1 : 5); return true; } catch (e) { console.warn('[MAP] landmark ' + key + ' detail failed: ' + e.message); g.clear(); return false; }
}
function addGate() {
  if (!tileSet.has(Math.floor(GATE.x / TS) + '_' + Math.floor(GATE.z / TS))) return;
  const g = new T.Group(), box = (sx, sy, sz) => new T.BoxGeometry(sx, sy, sz);
  g.position.set(GATE.x, coarseH(GATE.x, GATE.z) - 0.02, GATE.z);
  g.rotation.y = GATE.angle;                             // 牌樓的寬度方向垂直於中軸線
  if (lmDetail('pailou', g)) { lmZone(GATE.x, GATE.z, GATE.angle, 4.4, 0.8); scene.add(g); addSprite('自由廣場', GATE.x, GATE.z, 'place', 2); return; }
  const white = stdMat(0.93, 0.93, 0.9, { roughness: 0.7 }, [0.55, 0.55, 0.5]);
  const blue = stdMat(0.1, 0.2, 0.52, { roughness: 0.4 }, [0.06, 0.12, 0.3]);
  const plaque = stdMat(0.08, 0.14, 0.4, { roughness: 0.5 }, [0.1, 0.16, 0.4]);
  // 五間六柱十一樓：六根柱子、五個門洞各一座屋頂、柱頂之間再夾六座小屋頂；中間最高，往兩邊遞減
  const px = [0.95, 2.4, 3.75], ph = [2.3, 1.85, 1.5];
  const roof = (x, y, hw, d) => { frustum(g, blue, 1, 0.42, 0.3, y, hw, d).position.x = x; part(g, box(hw * 1.1, 0.05, 0.1), blue, x, y + 0.32, 0); };
  for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
    part(g, box(0.34, ph[i], 0.34), white, sd * px[i], ph[i] / 2, 0);
    part(g, box(0.5, 0.2, 0.5), white, sd * px[i], 0.1, 0);              // 柱礎
    roof(sd * px[i], ph[i] + 0.02, 0.42, 0.42);                          // 柱頂的小屋頂
  }
  // 門洞上方：兩道橫樑夾一塊匾額，再蓋上屋頂
  const bays = [[0, 1.9, 2.15], [1.675, 1.45, 1.72], [-1.675, 1.45, 1.72], [3.075, 1.35, 1.38], [-3.075, 1.35, 1.38]];
  for (const [x, w, y] of bays) {
    part(g, box(w, 0.16, 0.26), white, x, y - 0.5, 0);
    part(g, box(w, 0.2, 0.26), white, x, y - 0.1, 0);
    part(g, box(w * 0.45, 0.24, 0.2), plaque, x, y - 0.31, 0);
    roof(x, y + 0.24, w * 0.62, 0.55);
    part(g, box(w * 0.9, 0.24, 0.3), white, x, y + 0.12, 0);
  }
  scene.add(g);
  addSprite('自由廣場', GATE.x, GATE.z, 'place', 2);
}
function addCityGates() {
  for (const G of CITY_GATES) {
    if (!tileSet.has(Math.floor(G.x / TS) + '_' + Math.floor(G.z / TS))) continue;
    const g = new T.Group(), box = (sx, sy, sz) => new T.BoxGeometry(sx, sy, sz), hu = G.hu, hv = G.hv, V = (x, y, z) => new T.Vector3(x, y, z);
    g.position.set(G.x, coarseH(G.x, G.z) - 0.02, G.z);
    g.rotation.y = G.angle;
    g.scale.setScalar(G.sc || 1);
    if (lmDetail('citygate', g, G)) { lmZone(G.x, G.z, G.angle, (G.hu + 0.25) * (G.sc || 1), (G.hv + 0.25) * (G.sc || 1)); scene.add(g); addSprite(G.name, G.x, G.z, 'place', 2); continue; }
    const dark = stdMat(0.05, 0.04, 0.04, { roughness: 0.9 });
    if (!G.palace) {
      // 北門：下層是厚實的城台與門洞，上層是幾乎不開窗的封閉城樓（防禦用），屋頂是單簷歇山
      const brick = stdMat(0.56, 0.2, 0.14, { roughness: 0.85 }, [0.5, 0.2, 0.1]), stone = stdMat(0.6, 0.57, 0.52, { roughness: 0.9 }, [0.25, 0.22, 0.18]);
      const tile = stdMat(0.6, 0.27, 0.17, { roughness: 0.7 }, [0.2, 0.08, 0.04]);   // 紅瓦
      part(g, box(hu * 2, 0.16, hv * 2), stone, 0, 0.08, 0);
      part(g, box(hu * 1.9, 0.5, hv * 1.9), brick, 0, 0.41, 0);
      part(g, box(0.36, 0.42, hv * 1.92), dark, 0, 0.21, 0);                       // 門洞（前後貫通）
      part(g, box(hu * 1.6, 0.34, hv * 1.56), brick, 0, 0.83, 0);
      for (const sd of [-1, 1]) for (const x of [-0.42, 0.42]) part(g, box(0.1, 0.1, 0.03), dark, x * hu, 0.86, sd * hv * 0.79);   // 小小的方窗
      frustum(g, tile, 1.0, 0.56, 0.17, 1.0, hu * 0.9, hv * 0.9);
      const prism = new T.CylinderGeometry(1, 1, 1, 3, 1);
      prism.rotateZ(Math.PI / 2); prism.rotateX(Math.PI * 1.5);
      part(g, prism, tile, 0, 1.17 + 0.07, 0).scale.set(hu * 1.02, 0.2, hv * 0.48);
      part(g, box(hu * 1.06, 0.035, 0.05), tile, 0, 1.44, 0);
    } else {
      // 景福門：石砌城台加門洞，上面是一圈紅柱的殿身與重簷綠瓦屋頂
      const stone = stdMat(0.62, 0.59, 0.54, { roughness: 0.9 }, [0.28, 0.25, 0.2]), red = stdMat(0.62, 0.1, 0.07, { roughness: 0.65 }, [0.5, 0.14, 0.05]);
      const tile = stdMat(0.16, 0.42, 0.3, { roughness: 0.45 }, [0.05, 0.16, 0.1]), trim = stdMat(0.85, 0.62, 0.14, { roughness: 0.5 }, [0.3, 0.2, 0.03]);
      part(g, box(hu * 2, 0.56, hv * 2), stone, 0, 0.28, 0);
      part(g, box(0.4, 0.42, hv * 2.02), dark, 0, 0.21, 0);
      part(g, box(hu * 2.06, 0.05, hv * 2.06), stone, 0, 0.58, 0);
      part(g, box(hu * 1.3, 0.36, hv * 1.2), red, 0, 0.79, 0);
      const cols = [];
      for (let i = 0; i <= 5; i++) for (const sd of [-1, 1]) cols.push([V(-hu * 0.8 + hu * 1.6 * i / 5, 0.6, sd * hv * 0.76), V(-hu * 0.8 + hu * 1.6 * i / 5, 0.97, sd * hv * 0.76), 0.028]);
      for (let i = 1; i < 3; i++) for (const sd of [-1, 1]) cols.push([V(sd * hu * 0.8, 0.6, -hv * 0.76 + hv * 1.52 * i / 3), V(sd * hu * 0.8, 0.97, -hv * 0.76 + hv * 1.52 * i / 3), 0.028]);
      rods(g, cols, red);
      part(g, box(hu * 1.68, 0.04, hv * 1.6), trim, 0, 0.99, 0);
      frustum(g, tile, 1.0, 0.74, 0.12, 1.01, hu * 0.96, hv * 0.96);
      part(g, box(hu * 1.2, 0.1, hv * 1.1), red, 0, 1.18, 0);
      frustum(g, tile, 0.86, 0.5, 0.14, 1.23, hu * 0.9, hv * 0.9);
      const prism = new T.CylinderGeometry(1, 1, 1, 3, 1);
      prism.rotateZ(Math.PI / 2); prism.rotateX(Math.PI * 1.5);
      part(g, prism, tile, 0, 1.37 + 0.06, 0).scale.set(hu * 0.9, 0.18, hv * 0.4);
      part(g, box(hu * 0.94, 0.035, 0.05), trim, 0, 1.61, 0);
    }
    scene.add(g);
    addSprite(G.name, G.x, G.z, 'place', 2);
  }
}
const SITE_LAZY = [];
function siteDone(g, S) {
  SITE_GROUPS.push({ g, S, k: Math.floor(S.x / TS) + '_' + Math.floor(S.z / TS), y0: g.position.y });
  addSprite(S.name, S.x, S.z, 'place', 2);
  if (S.zone) lmZone(S.zone[0], S.zone[1], 0, S.zone[2], S.zone[3]); else lmZone(S.x, S.z, S.angle, S.hu + (S.pad || 0.3), S.hv + (S.pad || 0.3));
}
// 每一幀最多建一個靠近鏡頭的地標，避免一次建很多造成卡頓
function siteLazy() {
  for (let i = 0; i < SITE_LAZY.length; i++) {
    const q = SITE_LAZY[i], g = q.g;
    if (Math.hypot(camera.position.x - g.position.x, camera.position.y - g.position.y, camera.position.z - g.position.z) > q.lim) continue;
    SITE_LAZY.splice(i, 1);
    if (lmDetail(q.S.key, g, q.S)) scene.add(g);
    return;
  }
}
function addSites() {
  for (const S of window.TT_LM_SITES || []) {
    if ((S.region || 'north') !== DATA || !(window.TT_LM && window.TT_LM[S.key]) || !tileSet.has(Math.floor(S.x / TS) + '_' + Math.floor(S.z / TS))) continue;
    const g = new T.Group();
    g.position.set(S.x, coarseH(S.x, S.z) - 0.02, S.z);
    g.rotation.y = S.angle;
    if (S.sc) g.scale.setScalar(S.sc);
    { const cs = Math.cos(S.angle), sn = Math.sin(S.angle), y0 = g.position.y; S.gh = (lx, lz) => coarseH(S.x + lx * cs + lz * sn, S.z - lx * sn + lz * cs) - 0.02 - y0; }   // 斜坡上的園區用：模型座標 → 相對地面高
    // 遠處也要看得到的（far）馬上建；其他等鏡頭靠近才建（lmCull 裡的 siteLazy），啟動時就不用一次建好整區幾十個地標
    if (!S.far && (!TEST || params.get('lazy'))) { SITE_LAZY.push({ g, S, lim: (Math.max(S.hu, S.hv) * (S.sc || 1) + 1) * 130 * 1.2 }); siteDone(g, S); continue; }
    if (lmDetail(S.key, g, S)) { scene.add(g); siteDone(g, S); }
  }
}
function addPalaces() {
  addGate();
  addCityGates();
  for (const P of PALACES) {
    if (!tileSet.has(Math.floor(P.x / TS) + '_' + Math.floor(P.z / TS))) continue;
    const g = new T.Group(), box = (sx, sy, sz) => new T.BoxGeometry(sx, sy, sz);
    g.position.set(P.x, coarseH(P.x, P.z) - 0.05, P.z);
    g.rotation.y = P.angle;
    if (lmDetail('palace', g, P)) { lmZone(P.x, P.z, P.angle, P.hu + 0.2, P.hv + 0.9); scene.add(g); addSprite(P.name, P.x, P.z, 'place', 2); continue; }
    const stone = stdMat(0.9, 0.89, 0.85, { roughness: 0.8 }, [0.3, 0.27, 0.2]);
    const red = stdMat(0.6, 0.09, 0.06, { roughness: 0.65 }, [0.5, 0.14, 0.05]);
    const wall = stdMat(0.5, 0.07, 0.05, { roughness: 0.7 }, [0.4, 0.2, 0.08]);
    const tile = stdMat(0.92, 0.56, 0.1, { roughness: 0.45 }, [0.4, 0.24, 0.03]);
    const trim = stdMat(0.16, 0.36, 0.3, { roughness: 0.6 }, [0.05, 0.12, 0.1]);
    const hu = P.hu * 0.86, hv = P.hv * 0.64;            // 主體比台基小一圈，而且是長方形
    // 兩層台基與正面的大階梯
    part(g, box(P.hu * 2, 0.34, P.hv * 2), stone, 0, 0.17, 0);
    part(g, box(hu * 2.16, 0.3, hv * 2.3), stone, 0, 0.49, 0);
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) part(g, box(hu * 0.9, 0.1, 0.5), stone, 0, 0.05 + i * 0.1, sd * (P.hv + 0.25 + (2 - i) * 0.3));
    // 殿身：內牆在裡面，外面一圈紅柱
    const y0 = 0.64, colH = 1.45;
    part(g, box(hu * 1.74, colH, hv * 1.62), wall, 0, y0 + colH / 2, 0);
    const cols = [], V = (x, y, z) => new T.Vector3(x, y, z);
    const nu = 13, nv = 7;
    for (let i = 0; i <= nu; i++) for (const sd of [-1, 1]) cols.push([V(-hu * 0.96 + hu * 1.92 * i / nu, y0, sd * hv * 0.94), V(-hu * 0.96 + hu * 1.92 * i / nu, y0 + colH, sd * hv * 0.94), 0.07]);
    for (let i = 1; i < nv; i++) for (const sd of [-1, 1]) cols.push([V(sd * hu * 0.96, y0, -hv * 0.94 + hv * 1.88 * i / nv), V(sd * hu * 0.96, y0 + colH, -hv * 0.94 + hv * 1.88 * i / nv), 0.07]);
    rods(g, cols, red);
    // 額枋與下層屋簷
    part(g, box(hu * 2.0, 0.12, hv * 1.98), trim, 0, y0 + colH + 0.06, 0);
    frustum(g, tile, 1.12, 0.86, 0.34, y0 + colH + 0.12, hu, hv);
    // 上層：矮矮一圈牆，再上去是大屋頂
    const y1 = y0 + colH + 0.46;
    part(g, box(hu * 1.6, 0.3, hv * 1.56), red, 0, y1 + 0.15, 0);
    part(g, box(hu * 1.66, 0.07, hv * 1.62), trim, 0, y1 + 0.32, 0);
    const y2 = y1 + 0.36;
    if (!P.gable) {
      // 廡殿頂：四面坡一路收到屋脊
      const m = frustum(g, tile, 0.96, 0.04, 1.2, y2, hu, hv);
      m.scale.set(hu, 1, hv);
      part(g, box(hu * 0.9, 0.08, 0.14), tile, 0, y2 + 1.2, 0);                 // 正脊
    } else {
      // 歇山頂：下半四面坡，上半是兩端有山牆的人字頂
      frustum(g, tile, 0.96, 0.6, 0.5, y2, hu, hv);
      const prism = new T.CylinderGeometry(1, 1, 1, 3, 1);
      prism.rotateZ(Math.PI / 2);                         // 三角柱橫躺，尖端朝上
      prism.rotateX(Math.PI / 2 * 3);
      const pm = part(g, prism, tile, 0, y2 + 0.5 + 0.22, 0);
      pm.scale.set(hu * 1.2, 0.72, hv * 0.69);
      part(g, box(hu * 1.2, 0.08, 0.14), tile, 0, y2 + 0.5 + 0.22 + 0.72, 0);     // 正脊
    }
    scene.add(g);
    addSprite(P.name, P.x, P.z, 'place', 2);
  }
}
let DECK_OX = 0, DECK_OZ = 0;        // 目前正在蓋的區塊原點（deck 用的是區塊內座標）
function addDanjiangBridge() {
  const g = new T.Group(), ang = Math.atan2(DJ.dx, DJ.dz);
  const P = (along, side, y) => new T.Vector3(DJ.ax + DJ.dx * along + DJ.dz * side, y, DJ.az + DJ.dz * along - DJ.dx * side);
  const white = stdMat(0.9, 0.91, 0.92, { roughness: 0.55 }, [0.5, 0.56, 0.7]);
  const road = stdMat(0.2, 0.2, 0.21, { roughness: 0.9 });
  const cableMat = stdMat(0.93, 0.94, 0.95, { roughness: 0.5, side: T.DoubleSide }, [0.45, 0.5, 0.62]);
  // 橋面：一整片白色箱梁，上面一層深色路面。兩端跟著引道的坡度收下去
  const slab = (w, th, yOff, mat) => {
    const N = 40, s0 = -1, s1 = DJ.len + 1, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = s0 + (s1 - s0) * i / N, c = P(a, 0, 0), y = bridgeTarget(c.x, c.z)[1] + yOff;
      for (const [sd, yy] of [[-w / 2, y], [w / 2, y], [w / 2 * 0.8, y - th], [-w / 2 * 0.8, y - th]]) { const q = P(a, sd, yy); pos.push(q.x, q.y, q.z); }
      if (i) { const o = (i - 1) * 4; for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; idx.push(o + k, o + k2, o + 4 + k2, o + k, o + 4 + k2, o + 4 + k); } }
    }
    const bg = new T.BufferGeometry();
    bg.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    bg.setIndex(idx);
    bg.computeVertexNormals();
    mat.side = T.DoubleSide;
    part(g, bg, mat, 0, 0, 0);
  };
  slab(5.4, 0.32, -0.06, white);
  slab(4.5, 0.02, -0.035, road);
  // 主塔：一根修長的曲面塔，從橋面中央穿出，越往上越細（塔頂約海拔 211 公尺）
  const prof = [[1.25, 0], [1.0, 1.2], [0.86, 2.2], [0.74, 5], [0.6, 9], [0.46, 13], [0.32, 17], [0.2, 20], [0.1, 21.1], [0.0, 21.1]].map((v) => new T.Vector2(v[0], v[1]));
  const tower = part(g, new T.LatheGeometry(prof, 16), white, 0, 0, 0);
  const tp = P(DJ.tower, 0, -0.3);
  tower.position.copy(tp);
  tower.rotation.y = ang;
  tower.scale.set(0.75, 1, 1.5);                         // 斷面是順著橋向的長橢圓
  // 斜拉鋼索：八里側（主跨）27 對、淡水側 20 對，在塔上由低到高排開
  const pos = [], idx = [];
  const cable = (a, b, w) => {
    const d = b.clone().sub(a).normalize();
    for (const u of [new T.Vector3(0, 1, 0), new T.Vector3(DJ.dz, 0, -DJ.dx)]) {
      const sd = u.clone().sub(d.clone().multiplyScalar(u.dot(d))).normalize().multiplyScalar(w / 2), o = pos.length / 3;
      for (const q of [a.clone().sub(sd), a.clone().add(sd), b.clone().add(sd), b.clone().sub(sd)]) pos.push(q.x, q.y, q.z);
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  };
  const fan = (n, near, far, dir) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), along = DJ.tower + dir * (near + (far - near) * t), ty = 9.5 + 10.2 * Math.pow(t, 0.9);
      for (const sd of [-1, 1]) { const c = P(along, sd * 0.45, 0); cable(new T.Vector3(c.x, bridgeTarget(c.x, c.z)[1], c.z), P(DJ.tower + dir * 0.1, sd * 0.08, ty), 0.07); }
    }
  };
  fan(27, 4.5, 44.5, -1);
  fan(20, 3.5, 17.2, 1);
  const cg = new T.BufferGeometry();
  cg.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  cg.setIndex(idx);
  cg.computeVertexNormals();
  part(g, cg, cableMat, 0, 0, 0).castShadow = false;
  scene.add(g);
  addSprite('淡江大橋', tp.x, tp.z, 'place', 1);
}

// ---- 其他有專屬造型的橋 ----
// 橋面本身用資料裡的高架道路；這裡只補上讓人一眼認得出來的結構（拱、橋塔、鋼索）。
// a / b：橋面中心線的兩端（取自資料），lev：資料裡的層數（決定橋面高度），hw：結構離中心線多遠
// lean：兩道拱肋往中間靠攏的程度（0 是直立的兩片，越大越像提籃）
const BRIDGES = [
  { name: '關渡大橋', kind: 'arch', a: [-1417.7, -1402.5], b: [-1462.9, -1374.0], lev: 2, hw: 0.85, arches: [0.3, 0.4, 0.3], rise: 0.2, col: [0.72, 0.1, 0.08] },
  { name: '麥帥二橋', kind: 'arch', a: [-272.5, -665.1], b: [-300.6, -606.7], lev: 3, hw: 0.6, arches: [1], rise: 0.17, col: [0.74, 0.12, 0.1] },
  { name: '中正橋', kind: 'arch', a: [-851.8, -198.0], b: [-852.0, -229.0], lev: 2, hw: 1.45, arches: [1], rise: 0.24, lean: 0.6, col: [0.93, 0.94, 0.95] },
  { name: '大直橋', kind: 'stay', a: [-562.5, -807.4], b: [-561.4, -876.5], lev: 2, hw: 0.8, col: [0.92, 0.93, 0.94] },
  { name: '碧潭吊橋', kind: 'susp', a: [-636.1, 481.6], b: [-655.3, 483.3], lev: 1, hw: 0.14, col: [0.9, 0.9, 0.88] },
];
// 橋面中心線上哪一段在水面上：沿線取樣，找出落在大片水域裡最長的一段。回傳 [起點, 終點]（離 a 的距離）
function waterSpan(B, L, dx, dz) {
  const hit = (x, z) => { for (const w of WATER_BB) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && inPoly(x, z, w.q)) return true; return false; };
  let best = null, start = -1;
  const N = Math.ceil(L / 0.25);
  for (let i = 0; i <= N + 1; i++) {
    const s = i / N * L, wet = i <= N && hit(B.a[0] + dx * s, B.a[1] + dz * s);
    if (wet && start < 0) start = s;
    if (!wet && start >= 0) { if (!best || s - start > best[1] - best[0]) best = [start, s]; start = -1; }
  }
  return best && best[1] - best[0] > 3 ? best : [L * 0.2, L * 0.8];
}
let WATER_BB = [];
const rodGeo = new T.CylinderGeometry(1, 1, 1, 6, 1, true);
// 一批細桿（吊索、鋼索、橫撐）合成一次繪製。list：[起點, 終點, 半徑]
function rods(group, list, mat) {
  if (!list.length) return;
  const im = new T.InstancedMesh(rodGeo, mat, list.length), m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), d = new T.Vector3(), mid = new T.Vector3(), sc = new T.Vector3();
  list.forEach(([a, b, r], i) => {
    d.subVectors(b, a);
    const len = d.length() || 1e-6;
    q.setFromUnitVectors(up, d.divideScalar(len));
    m4.compose(mid.addVectors(a, b).multiplyScalar(0.5), q, sc.set(r, len, r));
    im.setMatrixAt(i, m4);
  });
  im.castShadow = true;
  group.add(im);
}
function addBridges() {
  WATER_BB = (OV.w || []).map((q) => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); }
    return { q, x0, z0, x1, z1 };
  });
  for (const B of BRIDGES) {
    if (!tileSet.has(Math.floor(B.a[0] / TS) + '_' + Math.floor(B.a[1] / TS))) continue;
    const g = new T.Group(), L = Math.hypot(B.b[0] - B.a[0], B.b[1] - B.a[1]), dx = (B.b[0] - B.a[0]) / L, dz = (B.b[1] - B.a[1]) / L;
    const hA = Math.max(coarseH(B.a[0], B.a[1]), 0), hB = Math.max(coarseH(B.b[0], B.b[1]), 0);
    const deckY = (s) => hA + (hB - hA) * s / L + B.lev * 0.7 + 0.08;
    const P = (s, side, y) => new T.Vector3(B.a[0] + dx * s + dz * side, y, B.a[1] + dz * s - dx * side);
    const mat = stdMat(B.col[0], B.col[1], B.col[2], { roughness: 0.6 }, [B.col[0] * 0.45, B.col[1] * 0.45 + 0.04, B.col[2] * 0.45 + 0.06]);
    const [s0, s1] = waterSpan(B, L, dx, dz), list = [];
    const tube = (pts, r) => { const m = part(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 3, r, 6), mat, 0, 0, 0); return m; };
    if (B.kind === 'arch') {
      // 鋼拱：橋面兩側各一道拱肋，中間用吊桿吊住橋面，頂上有橫撐
      let at = s0;
      for (const f of B.arches) {
        const span = (s1 - s0) * f, rise = span * B.rise, N = 14;
        const lean = (t) => 1 - (B.lean || 0) * 4 * t * (1 - t);
        for (const side of [-B.hw, B.hw]) tube(Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return P(at + span * t, side * lean(t), deckY(at + span * t) - 0.1 + rise * 4 * t * (1 - t)); }), 0.1);
        for (let i = 1; i < N; i++) {
          const t = i / N, sa = at + span * t, y = deckY(sa) - 0.1 + rise * 4 * t * (1 - t);
          for (const side of [-B.hw, B.hw]) list.push([P(sa, side, deckY(sa)), P(sa, side * lean(t), y), 0.025]);
          if (y - deckY(sa) > 0.75) list.push([P(sa, -B.hw * lean(t), y), P(sa, B.hw * lean(t), y), 0.05]);
        }
        at += span;
      }
    } else if (B.kind === 'stay') {
      // 單塔斜張：橋塔立在水面一端、往岸上後仰，鋼索成扇形拉住橋面
      const base = P(s0, 0, deckY(s0) - 0.6), top = P(s0 - 2.2, 0, deckY(s0) + 7.2);
      const tower = part(g, new T.CylinderGeometry(0.16, 0.42, base.distanceTo(top), 8), mat, 0, 0, 0);
      tower.position.copy(base).add(top).multiplyScalar(0.5);
      tower.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), top.clone().sub(base).normalize());
      for (let i = 0; i < 11; i++) {
        const t = i / 10, s = s0 + 2 + (s1 - s0 - 2.5) * t, anchor = base.clone().lerp(top, 0.5 + 0.48 * t);
        for (const side of [-B.hw, B.hw]) list.push([P(s, side, deckY(s)), anchor, 0.028]);
      }
      for (let i = 0; i < 5; i++) list.push([P(s0 - 2.5 - i * 1.3, 0, deckY(Math.max(s0 - 2.5 - i * 1.3, 0))), base.clone().lerp(top, 0.6 + 0.09 * i), 0.035]);
    } else {
      // 吊橋：兩端各一座門型橋塔，主纜在中間垂下去，再用吊索吊住橋面
      const ta = Math.max(s0 - 0.4, 0.3), tb = Math.min(s1 + 0.4, L - 0.3), th = 1.7;
      for (const s of [ta, tb]) {
        for (const side of [-B.hw - 0.05, B.hw + 0.05]) list.push([P(s, side, deckY(s) - 0.7), P(s, side, deckY(s) + th), 0.06]);
        list.push([P(s, -B.hw - 0.05, deckY(s) + th), P(s, B.hw + 0.05, deckY(s) + th), 0.05]);
      }
      const N = 24;
      for (const side of [-B.hw, B.hw]) {
        const yc = (t) => { const s = ta + (tb - ta) * t; return deckY(s) + 0.22 + (th - 0.22) * (2 * t - 1) * (2 * t - 1); };
        tube(Array.from({ length: N + 1 }, (_, i) => P(ta + (tb - ta) * i / N, side, yc(i / N))), 0.03);
        for (let i = 1; i < N; i++) { const s = ta + (tb - ta) * i / N; list.push([P(s, side, deckY(s)), P(s, side, yc(i / N)), 0.012]); }
        list.push([P(ta, side, deckY(ta) + th), P(Math.max(ta - 2.2, 0), side, deckY(0) - 0.1), 0.03], [P(tb, side, deckY(tb) + th), P(Math.min(tb + 2.2, L), side, deckY(L) - 0.1), 0.03]);
      }
    }
    rods(g, list, mat);
    scene.add(g);
    const c = P((s0 + s1) / 2, 0, 0);
    addSprite(B.name, c.x, c.z, 'place', 2);
  }
}

function deck(geo, p0, sc, w, lev, th, pillars, hf, ox, oz, topCol, offA, offB) {
  if (p0.length < 4) return;
  // 先把太長的直線段切細（每 20 公尺左右一個點）：坡度與貼地都是逐點算的，
  // 點太少的話，一整段幾百公尺的高架會變成一條從頭斜到尾的直線，或直接切過地面的起伏
  const p = [p0[0], p0[1]];
  for (let i = 2; i < p0.length; i += 2) {
    const ax = p0[i - 2], az = p0[i - 1], bx = p0[i], bz = p0[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) * sc / 2));
    for (let k = 1; k <= n; k++) p.push(ax + (bx - ax) * k / n, az + (bz - az) * k / n);
  }
  const hw = w * 0.5, cnt = p.length >> 1;
  const cum = [0];
  for (let i = 1; i < cnt; i++) cum.push(cum[i - 1] + Math.hypot((p[i * 2] - p[i * 2 - 2]) * sc, (p[i * 2 + 1] - p[i * 2 - 1]) * sc));
  const total = cum[cnt - 1] || 1;
  const hA = hf(p[0] * sc, p[1] * sc), hB = hf(p[cnt * 2 - 2] * sc, p[cnt * 2 - 1] * sc);
  // 高度 = 地面 + 離地高。離地高在兩端用接點的值（offA / offB，由 buildTile 依相接的路算出來），
  // 中段回到這一層該有的高度，中間用緩坡過渡；所以相接的高架不會斷開，接回平面道路的地方是斜坡。
  // 寬的橋面再略高一點點：同一層重疊的車道才不會互相閃爍。
  const full = lev * 0.7, o0 = offA === undefined ? full : offA, o1 = offB === undefined ? full : offB, R = Math.min(12, total * 0.4);
  const gAt = new Float32Array(cnt);                     // 每個點的地面高度
  const yAt = (i) => {
    const g = hf(p[i * 2] * sc, p[i * 2 + 1] * sc), sA = cum[i], sB = total - cum[i];
    gAt[i] = g;
    const off = full + (o0 - full) * (1 - sstep(0, R, sA)) + (o1 - full) * (1 - sstep(0, R, sB));
    // 貼近地面時不再墊高（否則落地處會比路面高出一階），只留一點點避免跟地面重疊閃爍
    const y = Math.max(g, hA + (hB - hA) * cum[i] / total) + off + w * 0.05 * clamp(off / 0.3, 0, 1) + 0.012;
    const bt = bridgeTarget(DECK_OX + p[i * 2] * sc, DECK_OZ + p[i * 2 + 1] * sc);
    return bt[0] > 0 ? y + (Math.max(g, 0) + bt[1] + w * 0.05 - y) * bt[0] : y;
  };
  let acc = 1.5;
  for (let i = 0; i < cnt - 1; i++) {
    const ax = p[i * 2] * sc, az = p[i * 2 + 1] * sc, bx = p[i * 2 + 2] * sc, bz = p[i * 2 + 3] * sc;
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L < 0.001) continue;
    const ya = yAt(i), yb = yAt(i + 1);
    const ux = -dz / L, uz = dx / L, nx = ux * hw, nz = uz * hw;
    let a = geo.v(ax - nx, ya, az - nz, 0, 1, 0, topCol), b = geo.v(ax + nx, ya, az + nz, 0, 1, 0, topCol);
    let d = geo.v(bx + nx, yb, bz + nz, 0, 1, 0, topCol), e = geo.v(bx - nx, yb, bz - nz, 0, 1, 0, topCol);
    geo.up(a, b, d); geo.up(a, d, e);
    for (const s of [-1, 1]) {
      const sx = nx * s, sz = nz * s;
      a = geo.v(ax + sx, ya + 0.04, az + sz, ux * s, 0, uz * s, DECK); b = geo.v(bx + sx, yb + 0.04, bz + sz, ux * s, 0, uz * s, DECK);
      // 離地不到 5 公尺的地方，側牆一路封到地面：引道是實心的擋土牆，不是懸空的橋
      const ba = ya - th - gAt[i] < 0.5 ? Math.min(gAt[i], ya - th) - 0.06 : ya - th, bb = yb - th - gAt[i + 1] < 0.5 ? Math.min(gAt[i + 1], yb - th) - 0.06 : yb - th;
      d = geo.v(bx + sx, bb, bz + sz, ux * s, 0, uz * s, DECK); e = geo.v(ax + sx, ba, az + sz, ux * s, 0, uz * s, DECK);
      if (s > 0) { geo.tri(a, d, b); geo.tri(a, e, d); } else { geo.tri(a, b, d); geo.tri(a, d, e); }
    }
    while (acc < L) {
      const t = acc / L, px = ax + dx * t, pz = az + dz * t, top = ya + (yb - ya) * t - th, ground = hf(px, pz);
      const bt = bridgeTarget(DECK_OX + px, DECK_OZ + pz);
      if (top - ground > 0.5 && !(bt[0] > 0.5 && bt[1] > 1.75 && ground < 0.3)) pillars.push(ox + px, ground, oz + pz, top - ground);   // 淡江大橋跨河段靠鋼索吊著，不立橋墩
      acc += 3.5;
    }
    acc -= L;
  }
}

// ---------------------------------------------------------------- 材質與調色

const deckMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide });
// 烘焙地面貼圖用：不打光、不寫深度，依頂點順序一層層疊上去
const bakeMat = new T.MeshBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });

// 遠景網格在「已有細節區塊」的位置要挖掉，否則兩層地形會互相穿插。
// 用一張小貼圖記錄哪些區塊已載入，在片段著色器裡丟棄對應的像素。
const MASK = { tex: null, data: null, cols: 1, rows: 1, tx0: 0, tz0: 0, origin: new T.Vector2(), size: new T.Vector2(1, 1) };
function withMask(sh) {
  sh.uniforms.uMask = { value: MASK.tex };
  sh.uniforms.uMaskO = { value: MASK.origin };
  sh.uniforms.uMaskS = { value: MASK.size };
  sh.vertexShader = 'varying vec3 vMaskP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMaskP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform sampler2D uMask;\nuniform vec2 uMaskO;\nuniform vec2 uMaskS;\nvarying vec3 vMaskP;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>',
    '#include <clipping_planes_fragment>\n if (texture2D(uMask, (vMaskP.xz - uMaskO) / uMaskS).r > 0.5) discard;');
}

// 立面全部在著色器裡畫：依每棟的樣式畫出騎樓與招牌、窗框、陽台、帷幕牆、廟宇的紅柱等等。
// 不用貼圖，所以不佔記憶體；距離遠時淡出成平均色，避免小於一個像素的窗格變成雜訊。
// 夜晚時同一套窗格決定哪些窗戶亮燈。
function makeBuildingMaterial(masked) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = NIGHT;
    sh.uniforms.uSnow = ENV.snow;
    cloudUniforms(sh);
    sh.vertexShader = 'attribute vec2 aInfo;\nattribute vec2 aH;\nvarying vec3 vWp;\nvarying vec3 vWn;\nvarying vec2 vInfo;\nvarying vec2 vH;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n vWn = normal;\n vInfo = aInfo;\n vH = aH;');
    sh.fragmentShader = `uniform float uNight;
uniform float uSnow;
varying vec3 vWp;
varying vec3 vWn;
varying vec2 vInfo;
varying vec2 vH;
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float band(float x, float a, float b) { return step(a, x) * step(x, b); }
` + NOISE_GLSL + CLOUD_GLSL + `
float sN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float winMask = 0.0;
      vec3 nightGlow = vec3(0.0);
      {
        float seed = vInfo.x;
        float style = floor(vInfo.y + 0.5);
        vec3 base = diffuseColor.rgb;
        float fade = clamp(1.0 - (length(vWp - cameraPosition) - 220.0) / 260.0, 0.0, 1.0);
        vec3 warm = vec3(1.0, 0.72, 0.38);
        vec3 cool = vec3(0.7, 0.85, 1.0);
        if (abs(vWn.y) < 0.02) {
          vec3 tang = normalize(cross(vec3(0.0, 1.0, 0.0), vWn));
          float u = dot(vWp, tang) + seed * 0.37;
          float v = vWp.y - vH.x;                              // 相對於該棟地面的高度
          // 依「一個螢幕像素涵蓋多少立面」淡出細節：窗格接近像素大小時改用平均色，消除閃爍與鋸齒
          float pxw = max(fwidth(u), fwidth(vWp.y));
          // 圓角上牆面的切線一直在轉，窗格座標會亂掉：那裡不畫窗、夜晚也不發光
          float pp = length(fwidth(vWp.xz)) + 1e-5;
          float corner = clamp((fwidth(u) - 3.0 * pp) / (3.0 * pp), 0.0, 1.0);
          fade = min(fade, clamp(1.0 - (pxw - 0.06) / 0.11, 0.0, 1.0));
          float fl = floor(v / 0.32);
          float fy = fract(v / 0.32);
          vec3 glass = vec3(0.03, 0.05, 0.08);
          vec3 c = base;
          float win = 0.0;
          vec3 glow = vec3(0.0);                               // 夜晚近看的亮燈
          vec3 avgGlow = vec3(0.0);                            // 夜晚遠看的平均亮度
          if (style > 6.5) {
            c = base;
          } else if (v < 0.0) {
            c = base * 0.6;                                    // 坡地上露出來的基座
          } else if (vWp.y > vH.y - 0.1) {
            c = base * 1.12;                                   // 女兒牆收邊
          } else if (style > 3.5 && style < 4.5) {
            float colm = step(fract(u / 0.36), 0.2);           // 廟宇：紅柱、米牆、金色橫樑
            c = mix(vec3(0.72, 0.66, 0.52), vec3(0.42, 0.04, 0.03), colm);
            float beam = step(0.84, fy);
            c = mix(c, vec3(0.6, 0.38, 0.05), beam);
            glow = vec3(1.0, 0.25, 0.08) * (beam * 0.9 + 0.12);
            avgGlow = vec3(1.0, 0.3, 0.1) * 0.25;
          } else if (fl < 0.5 && style < 2.5) {
            float bi = floor(u / 0.42);                        // 一樓：騎樓柱、店面、招牌
            float bx = fract(u / 0.42);
            float pillar = step(bx, 0.16);
            float sign = step(0.76, fy) * (1.0 - pillar);
            float r = h1(bi + seed);
            vec3 signCol = 0.5 + 0.5 * cos(6.2831 * (r + vec3(0.0, 0.33, 0.67)));
            float colored = step(0.3, h1(bi * 1.7 + seed));
            signCol = mix(vec3(0.75), signCol * signCol, 0.8 * colored);
            float open = step(0.45, h1(bi * 3.1 + seed));
            vec3 shop = mix(vec3(0.015, 0.014, 0.012), vec3(0.22, 0.15, 0.06), open * 0.7);
            c = mix(shop, base * 0.85, pillar);
            c = mix(c, signCol, sign);
            win = (1.0 - pillar) * (1.0 - sign) * 0.4;
            glow = (1.0 - pillar) * mix(warm * (0.25 + open * 1.1), signCol * 1.6 + 0.1, sign);
            avgGlow = warm * 0.55;
          } else if (style < 1.5) {
            float bi = floor(u / 0.3);                         // 公寓：窗框、窗簾、部分開間有陽台
            float bx = fract(u / 0.3);
            float r = h2(vec2(bi, fl) + seed);
            float w = band(bx, 0.16, 0.84) * band(fy, 0.32, 0.76);
            float inner = band(bx, 0.2, 0.8) * band(fy, 0.37, 0.71) * step(0.02, abs(bx - 0.5));
            vec3 g = mix(glass, vec3(0.3, 0.26, 0.2), step(0.72, r) * 0.7);
            g = mix(g, vec3(0.06, 0.12, 0.2), step(r, 0.25));
            c = mix(c, base * 1.25 + 0.02, w);
            c = mix(c, g, inner);
            // 哪些開間有陽台用整數算，近看時立體的陽台（facade()）用同一條規則，位置才會對上
            float balcony = step(mod(bi * 7.0 + floor(seed + 0.5) * 13.0, 11.0), 4.5) * step(fy, 0.3) * band(bx, 0.05, 0.95);
            c = mix(c, base * 0.68, balcony);
            c = mix(c, base * 0.82, step(fy, 0.045) * 0.7);
            win = inner * (1.0 - balcony);
            float r2 = h2(vec2(bi, fl) * 1.7 + seed + 3.0);
            float lit = step(0.58, r2);
            glow = win * lit * mix(warm, cool, step(0.9, r2)) * (0.7 + r * 0.6);
            avgGlow = warm * 0.07;
          } else if (style < 2.5) {
            float bi = floor(u / 0.16);                        // 商辦：玻璃帷幕
            float bx = fract(u / 0.16);
            float mull = max(step(bx, 0.09), step(fy, 0.13));
            float r = h2(vec2(bi, fl) + seed);
            vec3 g = mix(vec3(0.02, 0.05, 0.09), vec3(0.08, 0.17, 0.28), r * 0.7);
            c = mix(g, base * 0.75, mull);
            win = 1.0 - mull;
            // 辦公室常常整層或整區亮著，所以用較大的區塊決定
            float lit = step(0.62, h2(vec2(floor(bi / 3.0), fl) + seed + 5.0));
            glow = win * lit * mix(cool, warm, step(0.8, r)) * 0.75;
            avgGlow = cool * 0.2;
          } else if (style < 3.5) {
            float rib = step(fract(u / 0.12), 0.12);           // 廠房：浪板與高處的帶狀窗
            c = base * (1.0 - rib * 0.14);
            float strip = band(fract(v / 0.64), 0.62, 0.82) * step(0.08, fract(u / 0.9));
            c = mix(c, glass * 2.0, strip * 0.85);
            win = strip;
            glow = strip * step(0.7, h1(floor(u / 0.9) + seed)) * cool * 0.6;
            avgGlow = cool * 0.03;
          } else {
            float bi = floor(u / 0.36);                        // 學校與公共建築：大窗與水平飾帶
            float bx = fract(u / 0.36);
            float w = band(bx, 0.1, 0.9) * band(fy, 0.3, 0.8) * step(0.02, abs(bx - 0.5));
            c = mix(c, glass * 1.6, w);
            c = mix(c, base * 1.15, step(fy, 0.14));
            win = w;
            glow = w * step(0.85, h2(vec2(bi, fl) + seed + 9.0)) * cool * 0.7;
            avgGlow = cool * 0.04;
          }
          c *= mix(0.7, 1.0, smoothstep(0.0, 0.45, max(v, 0.0)));   // 靠近地面略暗，讓建築站得住
          diffuseColor.rgb = mix(base * 0.8, c, fade);
          winMask = win * fade;
          nightGlow = mix(avgGlow, glow, fade) * uNight * (1.0 - corner);
        } else {
          float n = sN(vWp.xz * 0.8) * 0.65 + sN(vWp.xz * 2.6) * 0.35;   // 屋頂：柔和的深淺變化（大塊、沒有格子）
          float pxr = fwidth(vWp.x) + fwidth(vWp.z);
          fade = min(fade, clamp(1.0 - (pxr - 0.06) / 0.12, 0.0, 1.0));
          // 牆頂的倒角（法線介於水平與朝上之間）跟牆頂收邊同色、不加雜點
          if (style < 6.5 && vWn.y < 0.98) diffuseColor.rgb = base * 1.12;
          else diffuseColor.rgb = base * mix(1.0, 0.93 + n * 0.14, fade);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.95), uSnow * smoothstep(0.3, 0.85, vWn.y) * 0.92);   // 積雪：朝上的面變白
        }
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.18, winMask);\n diffuseColor.rgb *= cloudShade(vWp);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += nightGlow;');
    if (masked) withMask(sh);
  };
  // three.js 以 onBeforeCompile 的原始碼當快取鍵；有無遮罩的兩種版本原始碼相同，必須另外給不同的鍵
  m.customProgramCacheKey = () => (masked ? 'building-masked' : 'building');
  return m;
}
const buildingMat = makeBuildingMaterial(false);
let landmarkMat = null;            // 遠景地標用，需要遮罩，等遮罩貼圖建立後才產生

const GREEN = [c8(0.4, 0.62, 0.3), c8(0.5, 0.68, 0.33), c8(0.3, 0.52, 0.26), c8(0.35, 0.6, 0.42), c8(0.6, 0.6, 0.58), c8(0.55, 0.52, 0.47)];   // 後兩個：停機坪、鐵路用地與工地
const WATER = c8(0.12, 0.4, 0.56);        // 跟海的底色要差得夠多：山上的湖（日月潭）才不會被當成「貼到山坡上的海」而畫成樹林
const SIDE = c8(0.48, 0.48, 0.46), RWY_MARK = c8(0.9, 0.9, 0.88), TWY_MARK = c8(0.85, 0.7, 0.2);
const ROAD = [c8(0.15, 0.15, 0.16), c8(0.17, 0.17, 0.18), c8(0.2, 0.2, 0.21), c8(0.25, 0.25, 0.26), c8(0.33, 0.33, 0.33), c8(0.62, 0.57, 0.48), c8(0.68, 0.63, 0.52), c8(0.21, 0.21, 0.23)];   // 最後一個（第 7 級）：機場跑道與滑行道
const RAIL = c8(0.3, 0.26, 0.24);
const WALL_SRC = [[0.8, 0.76, 0.68], [0.7, 0.7, 0.68], [0.84, 0.74, 0.6], [0.62, 0.68, 0.74], [0.76, 0.6, 0.5], [0.86, 0.85, 0.8], [0.6, 0.56, 0.5], [0.72, 0.5, 0.42], [0.66, 0.72, 0.64]];
const WALLS = [];
for (let s = 0; s < 5; s++) for (const w of WALL_SRC) { const k = 1 - s * 0.04; WALLS.push(c8(w[0] * k, w[1] * k, w[2] * k)); }
const TOWER = c8(0.45, 0.58, 0.72);
const ROOFS = [c8(0.5, 0.5, 0.5), c8(0.58, 0.57, 0.55), c8(0.44, 0.45, 0.47), c8(0.56, 0.32, 0.27), c8(0.3, 0.48, 0.4)];

// ---- 建築 ----
// 資料裡每棟有一個編號 c：低 6 位是亂數種子（決定顏色與細節，所以同一棟每次載入都一樣），
// 高位是用途分類：0 不明、1 住宅、2 商辦、3 工業、4 宗教、5 學校、6 公共、7 棚架。
const METAL = [c8(0.55, 0.17, 0.15), c8(0.17, 0.4, 0.31), c8(0.22, 0.36, 0.55), c8(0.7, 0.71, 0.73), c8(0.6, 0.2, 0.17)];
const TILE_ROOF = [c8(0.58, 0.25, 0.18), c8(0.28, 0.29, 0.32), c8(0.5, 0.3, 0.2)];
const TEMPLE_ROOF = c8(0.82, 0.4, 0.1), TEMPLE_WALL = c8(0.8, 0.74, 0.6);
const INDUSTRIAL = [c8(0.72, 0.74, 0.75), c8(0.55, 0.62, 0.68), c8(0.78, 0.75, 0.68)];
const OFFICE = [c8(0.45, 0.58, 0.72), c8(0.3, 0.38, 0.46), c8(0.62, 0.66, 0.68), c8(0.5, 0.56, 0.52)];
const CIVIC = [c8(0.82, 0.78, 0.7), c8(0.74, 0.62, 0.52), c8(0.86, 0.85, 0.82)];
const CONCRETE = c8(0.55, 0.55, 0.54), TANK = c8(0.8, 0.82, 0.85), CROWN = c8(0.3, 0.32, 0.36), SHED = c8(0.45, 0.47, 0.5);

function inPoly(x, z, q) {
  let c = false;
  for (let i = 0, n = q.length >> 1, j = n - 1; i < n; j = i++) {
    const xi = q[i * 2], zi = q[i * 2 + 1], xj = q[j * 2], zj = q[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// 一圈外牆：q 是 [x,z,...]，s 是繞向（+1 表示外法線在邊的右手邊）
function walls(geo, q, s, y0, y1, colr) {
  const cnt = q.length >> 1;
  for (let i = 0; i < cnt; i++) {
    const j = (i + 1) % cnt, ax = q[i * 2], az = q[i * 2 + 1], bx = q[j * 2], bz = q[j * 2 + 1];
    const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez);
    if (L < 0.001) continue;
    const nx = ez / L * s, nz = -ex / L * s;
    const a = geo.v(ax, y0, az, nx, 0, nz, colr), b = geo.v(bx, y0, bz, nx, 0, nz, colr);
    const d = geo.v(bx, y1, bz, nx, 0, nz, colr), e = geo.v(ax, y1, az, nx, 0, nz, colr);
    if (ex * nz - ez * nx > 0) { geo.tri(a, b, d); geo.tri(a, d, e); } else { geo.tri(a, d, b); geo.tri(a, e, d); }
  }
}

// 把輪廓的轉角修圓：每個夠明顯的轉角用一小段曲線取代尖角，法線沿曲線平滑過渡，
// 所以打光時看起來是圓的，輪廓線也真的是圓的。R 是圓角大小的上限（場景單位）；
// skip[i] 為真的轉角保持原樣（跟鄰棟貼在一起的轉角不修，連棟的街面才不會出現一個個缺口）。
// 回傳 { q: 新輪廓 [x,z,...], ni / no: 每個點「進來那段」與「出去那段」用的法線,
//        cc / mi / tt: 每個點所屬的原始轉角、該轉角往內縮的方向、圓角切線長（給 insetOutline 用） }
function roundOutline(q, s, R, skip) {
  const n = q.length >> 1, out = [], ni = [], no = [], cc = [], mi = [], tt = [];
  const enx = new Array(n), enz = new Array(n), len = new Array(n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ex = q[j * 2] - q[i * 2], ez = q[j * 2 + 1] - q[i * 2 + 1], L = Math.hypot(ex, ez) || 1e-9;
    len[i] = L; enx[i] = ez / L * s; enz[i] = -ex / L * s;
  }
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, bx = q[i * 2], bz = q[i * 2 + 1];
    // 兩條邊的方向可由法線轉回來；夾角用法線的內積算
    const dot = Math.max(-1, Math.min(1, enx[p] * enx[i] + enz[p] * enz[i])), theta = Math.acos(dot);
    const mk = 1 / Math.max(1 + dot, 0.25), mx = (enx[p] + enx[i]) * mk, mz = (enz[p] + enz[i]) * mk;
    let t = 0;
    if (R > 0 && !(skip && skip[i]) && theta > 0.35 && theta < 2.6) t = Math.min(R * Math.tan(theta / 2), 0.5 * Math.min(len[p], len[i]));
    if (t < 0.025) {
      out.push(bx, bz); ni.push(enx[p], enz[p]); no.push(enx[i], enz[i]);
      cc.push(bx, bz); mi.push(mx, mz); tt.push(0);
      continue;
    }
    const ax = q[p * 2], az = q[p * 2 + 1], c = (i + 1) % n, cx = q[c * 2], cz = q[c * 2 + 1];
    const p1x = bx + (ax - bx) / len[p] * t, p1z = bz + (az - bz) / len[p] * t, p2x = bx + (cx - bx) / len[i] * t, p2z = bz + (cz - bz) / len[i] * t;
    const k = t < 0.1 ? 2 : t < 0.3 ? 3 : 5;
    for (let j = 0; j <= k; j++) {
      const u = j / k, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
      let nx = enx[p] * (1 - u) + enx[i] * u, nz = enz[p] * (1 - u) + enz[i] * u;
      const L = Math.hypot(nx, nz) || 1;
      nx /= L; nz /= L;
      out.push(w0 * p1x + w1 * bx + w2 * p2x, w0 * p1z + w1 * bz + w2 * p2z);
      ni.push(nx, nz); no.push(nx, nz);
      cc.push(bx, bz); mi.push(mx, mz); tt.push(t);
    }
  }
  return { q: out, ni, no, cc, mi, tt };
}

// 把 roundOutline 的輪廓往內縮 b，點數不變（給屋頂邊緣的倒角用）。
// 圓角比 b 大得多的地方沿法線內縮；尖角與很小的圓角改成整個收到同一點，避免內縮後打結。
function insetOutline(o, b) {
  const n = o.q.length >> 1, out = new Array(n * 2);
  for (let i = 0; i < n; i++) {
    if (o.tt[i] < 1.5 * b) { out[i * 2] = o.cc[i * 2] - o.mi[i * 2] * b; out[i * 2 + 1] = o.cc[i * 2 + 1] - o.mi[i * 2 + 1] * b; }
    else { out[i * 2] = o.q[i * 2] - o.ni[i * 2] * b; out[i * 2 + 1] = o.q[i * 2 + 1] - o.ni[i * 2 + 1] * b; }
  }
  return out;
}

// 用 roundOutline 的結果蓋一圈牆。回傳每一段牆頂兩個頂點的編號，給 chamfer 接著用
function wallsN(geo, o, s, y0, y1, colr) {
  const q = o.q, cnt = q.length >> 1, tops = new Int32Array(cnt * 2).fill(-1);
  for (let i = 0; i < cnt; i++) {
    const j = (i + 1) % cnt, ax = q[i * 2], az = q[i * 2 + 1], bx = q[j * 2], bz = q[j * 2 + 1];
    if (Math.abs(bx - ax) + Math.abs(bz - az) < 0.0005) continue;
    const a = geo.v(ax, y0, az, o.no[i * 2], 0, o.no[i * 2 + 1], colr), b = geo.v(bx, y0, bz, o.ni[j * 2], 0, o.ni[j * 2 + 1], colr);
    const d = geo.v(bx, y1, bz, o.ni[j * 2], 0, o.ni[j * 2 + 1], colr), e = geo.v(ax, y1, az, o.no[i * 2], 0, o.no[i * 2 + 1], colr);
    if (s < 0) { geo.tri(a, b, d); geo.tri(a, d, e); } else { geo.tri(a, d, b); geo.tri(a, e, d); }
    tops[i * 2] = e; tops[i * 2 + 1] = d;
  }
  return tops;
}

// 牆頂到屋面之間的倒角：下緣直接沿用牆頂的頂點（法線水平），上緣是往內縮的一圈（法線朝上），
// 中間由打光內插，所以看起來是一道圓邊而不是一條銳利的折線。每個輪廓點只多一個頂點。
function chamfer(geo, tops, inn, s, y1, colr) {
  const cnt = inn.length >> 1, up = new Int32Array(cnt);
  for (let i = 0; i < cnt; i++) up[i] = geo.v(inn[i * 2], y1, inn[i * 2 + 1], 0, 1, 0, colr);
  for (let i = 0; i < cnt; i++) {
    const a = tops[i * 2], b = tops[i * 2 + 1], j = (i + 1) % cnt;
    if (a < 0) continue;
    if (s < 0) { geo.tri(a, b, up[j]); geo.tri(a, up[j], up[i]); } else { geo.tri(a, up[j], b); geo.tri(a, up[i], up[j]); }
  }
}

// 去掉連續重複的點（內縮後收到同一點的轉角），屋面才能正常切三角形
function dedupe(q) {
  const out = [];
  for (let i = 0; i < q.length; i += 2) {
    const k = out.length;
    if (k && Math.abs(out[k - 2] - q[i]) + Math.abs(out[k - 1] - q[i + 1]) < 1e-4) continue;
    out.push(q[i], q[i + 1]);
  }
  while (out.length >= 4 && Math.abs(out[0] - out[out.length - 2]) + Math.abs(out[1] - out[out.length - 1]) < 1e-4) out.length -= 2;
  return out;
}

function flatRoof(geo, q, y, colr) {
  if (q.length < 6) return;
  const pts = [];
  for (let i = 0; i < q.length; i += 2) pts.push(new T.Vector2(q[i], q[i + 1]));
  let faces = [];
  try { faces = T.ShapeUtils.triangulateShape(pts, []); } catch (e) { faces = []; }
  const base = geo.n;
  for (const p of pts) geo.v(p.x, y, p.y, 0, 1, 0, colr);
  for (const f of faces) geo.up(base + f[0], base + f[1], base + f[2]);
}

// 任意三角形：法線由頂點算出並翻到朝上（或朝向 hint 指定的方向）
function triN(geo, a, b, c, colr, hx, hz) {
  let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
  let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const L = Math.hypot(nx, ny, nz);
  if (L < 1e-9) return;
  nx /= L; ny /= L; nz /= L;
  const flip = hx === undefined ? ny < 0 : nx * hx + nz * hz < 0;
  if (flip) { nx = -nx; ny = -ny; nz = -nz; const t = b; b = c; c = t; }
  geo.tri(geo.v(a[0], a[1], a[2], nx, ny, nz, colr), geo.v(b[0], b[1], b[2], nx, ny, nz, colr), geo.v(c[0], c[1], c[2], nx, ny, nz, colr));
}

// 四邊形基地的雙斜屋頂：屋脊沿長邊方向
function gable(geo, q, y, rise, colr, wallCol) {
  const P = [0, 1, 2, 3].map((i) => [q[i * 2], y, q[i * 2 + 1]]);
  const l0 = Math.hypot(P[1][0] - P[0][0], P[1][2] - P[0][2]), l1 = Math.hypot(P[2][0] - P[1][0], P[2][2] - P[1][2]);
  const o = l0 >= l1 ? 0 : 1, A = P[o], B = P[(o + 1) % 4], C = P[(o + 2) % 4], D = P[(o + 3) % 4];
  const m1 = [(B[0] + C[0]) / 2, y + rise, (B[2] + C[2]) / 2], m2 = [(D[0] + A[0]) / 2, y + rise, (D[2] + A[2]) / 2];
  triN(geo, A, B, m1, colr); triN(geo, A, m1, m2, colr);
  triN(geo, C, D, m2, colr); triN(geo, C, m2, m1, colr);
  const cx = (A[0] + B[0] + C[0] + D[0]) / 4, cz = (A[2] + B[2] + C[2] + D[2]) / 4;
  triN(geo, B, C, m1, wallCol, m1[0] - cx, m1[2] - cz);
  triN(geo, D, A, m2, wallCol, m2[0] - cx, m2[2] - cz);
}

function boxAt(geo, cx, cz, y0, sx, sy, sz, colr) {
  const q = [cx - sx / 2, cz - sz / 2, cx + sx / 2, cz - sz / 2, cx + sx / 2, cz + sz / 2, cx - sx / 2, cz + sz / 2];
  walls(geo, q, 1, y0, y0 + sy, colr);
  const b = geo.n;
  for (let i = 0; i < 4; i++) geo.v(q[i * 2], y0 + sy, q[i * 2 + 1], 0, 1, 0, colr);
  geo.up(b, b + 1, b + 2); geo.up(b, b + 2, b + 3);
}

function scaled(q, cx, cz, k) {
  const out = new Array(q.length);
  for (let i = 0; i < q.length; i += 2) { out[i] = cx + (q[i] - cx) * k; out[i + 1] = cz + (q[i + 1] - cz) * k; }
  return out;
}

// 四邊形：a b c d 依序繞一圈，(nx, ny, nz) 是大致的朝向，用來決定正反面
function quadN(geo, a, b, c, d, nx, ny, nz, colr) {
  const fx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
  const fy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  const fz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const i0 = geo.v(a[0], a[1], a[2], nx, ny, nz, colr), i1 = geo.v(b[0], b[1], b[2], nx, ny, nz, colr);
  const i2 = geo.v(c[0], c[1], c[2], nx, ny, nz, colr), i3 = geo.v(d[0], d[1], d[2], nx, ny, nz, colr);
  if (fx * nx + fy * ny + fz * nz < 0) { geo.tri(i0, i2, i1); geo.tri(i0, i3, i2); } else { geo.tri(i0, i1, i2); geo.tri(i0, i2, i3); }
}

const lite = (c, k) => [Math.min(255, c[0] * k) | 0, Math.min(255, c[1] * k) | 0, Math.min(255, c[2] * k) | 0];
const AWNING = [c8(0.6, 0.15, 0.13), c8(0.15, 0.36, 0.28), c8(0.18, 0.3, 0.5), c8(0.8, 0.68, 0.4), c8(0.74, 0.74, 0.7), c8(0.78, 0.42, 0.14)];
const FLOOR = 0.32, BAY = 0.3;       // 跟立面著色器裡的樓高、公寓開間寬一致

// 一個區塊裡「這個點有沒有落在別棟建築裡」的查詢，用來判斷哪些牆是跟鄰棟貼在一起的
function blockIndex(polys) {
  const C = 2, N = Math.ceil(TS / C), cells = new Array(N * N), bb = new Array(polys.length);
  const cl = (v) => Math.max(0, Math.min(N - 1, Math.floor(v / C)));
  polys.forEach((q, k) => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); }
    bb[k] = [x0, z0, x1, z1];
    for (let j = cl(z0); j <= cl(z1); j++) for (let i = cl(x0); i <= cl(x1); i++) (cells[j * N + i] || (cells[j * N + i] = [])).push(k);
  });
  return (x, z, self) => {
    const list = cells[cl(z) * N + cl(x)];
    if (!list) return false;
    for (const k of list) {
      if (k === self) continue;
      const b = bb[k];
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
      if (inPoly(x, z, polys[k])) return true;
    }
    return false;
  };
}

// 找出「蓋在路上」的建築。資料裡有些建築的位置就在大馬路或高架道路的正中央，
// 實際上它們是跨在路上方的車站、天橋，或是在高架橋下的停車場、店面；全部從地面蓋起來就會像房子擋在路中間。
// 回傳每棟的處理方式：0 照常；正數 = 壓低到這個高度以下（在高架橋下）；-1 = 架高（跨在高架軌道上的車站）；
// -2 = 不畫（整棟落在平面幹道的路面上：多半是資料的位置有誤，或是已經拆掉的建築）
function roadOverlap(d, sc, ox, oz) {
  const C = 4, N = Math.ceil(TS / C), cells = new Array(N * N), segs = [];
  const cl = (v) => Math.max(0, Math.min(N - 1, Math.floor(v / C)));
  for (const r of d.r) {
    if (!(r[2] > 0 ? r[0] <= 4 : r[0] <= 2)) continue;     // 高架道路，以及平面的主要幹道
    const q = r[3], hw = r[1] * sc / 2;
    for (let i = 0; i + 3 < q.length; i += 2) {
      const ax = q[i] * sc, az = q[i + 1] * sc, bx = q[i + 2] * sc, bz = q[i + 3] * sc, k = segs.length;
      segs.push([ax, az, bx, bz, hw, r[2]]);
      for (let j = cl(Math.min(az, bz) - hw); j <= cl(Math.max(az, bz) + hw); j++) for (let x = cl(Math.min(ax, bx) - hw); x <= cl(Math.max(ax, bx) + hw); x++) (cells[j * N + x] || (cells[j * N + x] = [])).push(k);
    }
  }
  // 高架的捷運與鐵路：跨在軌道上的建築是車站，同樣架高（軌道只存在遠景資料裡，座標要換成區塊內的）
  for (const rl of OV.rl || []) {
    if (!(rl[0] > 0)) continue;
    const q = rl[1];
    for (let i = 0; i + 3 < q.length; i += 2) {
      const ax = q[i] - ox, az = q[i + 1] - oz, bx = q[i + 2] - ox, bz = q[i + 3] - oz;
      if (Math.max(ax, bx) < -2 || Math.min(ax, bx) > TS + 2 || Math.max(az, bz) < -2 || Math.min(az, bz) > TS + 2) continue;
      const k = segs.length;
      segs.push([ax, az, bx, bz, 1.3, -2]);
      for (let j = cl(Math.min(az, bz) - 1.3); j <= cl(Math.max(az, bz) + 1.3); j++) for (let x = cl(Math.min(ax, bx) - 1.3); x <= cl(Math.max(ax, bx) + 1.3); x++) (cells[j * N + x] || (cells[j * N + x] = [])).push(k);
    }
  }
  const out = new Float32Array(d.b.length);
  if (!segs.length) return out;
  // 幹道的中心線有多長一段是從建築的輪廓裡穿過去的：沿著每條平面幹道每 5 公尺取一點，
  // 看它落在哪一棟裡。路邊的房子不會被中心線穿過；被穿過一長段的，就是整棟壓在路上。
  const B = 4, BN = Math.ceil(TS / B), bcells = new Array(BN * BN), bcl = (v) => Math.max(0, Math.min(BN - 1, Math.floor(v / B)));
  const polys = d.b.map((b) => b[2].map((v) => v * sc)), bb = polys.map((q, k) => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); }
    for (let j = bcl(z0); j <= bcl(z1); j++) for (let i = bcl(x0); i <= bcl(x1); i++) (bcells[j * BN + i] || (bcells[j * BN + i] = [])).push(k);
    return [x0, z0, x1, z1];
  });
  const through = new Float32Array(d.b.length);
  for (const g of segs) {
    if (g[5] !== 0) continue;
    const L = Math.hypot(g[2] - g[0], g[3] - g[1]), n = Math.max(1, Math.round(L / 0.5));
    for (let k = 0; k < n; k++) {
      const x = g[0] + (g[2] - g[0]) * (k + 0.5) / n, z = g[1] + (g[3] - g[1]) * (k + 0.5) / n, list = bcells[bcl(z) * BN + bcl(x)];
      if (list) for (const bi of list) { const q = bb[bi]; if (x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3] && inPoly(x, z, polys[bi])) through[bi] += L / n; }
    }
  }
  d.b.forEach((b, bi) => {
    const p = b[2], n = p.length / 2;
    let cx = 0, cz = 0;
    for (let i = 0; i < p.length; i += 2) { cx += p[i]; cz += p[i + 1]; }
    cx = cx / n * sc; cz = cz / n * sc;
    const list = cells[cl(cz) * N + cl(cx)];
    let lev = -1, rail = false;
    if (list) for (const k of list) {
      const g = segs[k], ex = g[2] - g[0], ez = g[3] - g[1], t = clamp(((cx - g[0]) * ex + (cz - g[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      // 建築的中心要落在路面上才算：高架橋下只要在橋面範圍內，平面道路則要在路中間那一段（只是貼著路邊的不算）
      const dist = Math.hypot(cx - g[0] - ex * t, cz - g[1] - ez * t);
      if (g[5] === -2) { if (dist < 0.75) rail = true; }
      else if (dist < g[4] * (g[5] > 0 ? 0.92 : 0.6)) lev = Math.max(lev, g[5]);
    }
    // 幹道的中心線從輪廓裡穿過一長段（至少 15 公尺，而且超過建築長邊的三分之一），就當成整棟在路上
    const longDim = Math.max(bb[bi][2] - bb[bi][0], bb[bi][3] - bb[bi][1]);
    let span = false;
    if (lev < 0 && !rail && through[bi] >= Math.max(1.5, 0.35 * longDim)) {
      lev = 0;
      // 很大的建築只被路穿過一部分：比較可能是真的跨在路上的大樓（商場、轉運站），改成架高而不是拿掉
      let A = 0;
      for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; A += p[i] * p[j + 1] - p[j] * p[i + 1]; }
      span = Math.abs(A) / 2 * sc * sc * 100 >= 3500 && through[bi] < 0.7 * longDim;
    }
    if (rail) out[bi] = -1;
    else if (lev > 0) out[bi] = lev * 0.7 - 0.22;
    else if (lev === 0) out[bi] = span ? -1 : -2;
  });
  return out;
}

// 立體的立面細節：真的凸出牆面的陽台、窗上的雨遮、一樓店面的遮雨棚、學校的走廊。
// 位置跟著色器畫的窗格對齊（同樣的 u 座標、樓高與開間），所以陽台會剛好在窗戶下方。
// 只給離視角近的區塊用（見 detailStep），遠處仍然只用畫的。
// o：roundOutline 的輪廓；vLo ~ vHi：這一段牆相對於地面 g0 的高度範圍；blocked：鄰棟查詢
function facade(det, o, s, g0, vLo, vHi, style, seed, wall, blocked, OX, OZ, ground) {
  const q = o.q, cnt = q.length >> 1;
  det.seed = seed; det.style = 7; det.base = g0; det.top = 1e6;
  const f0 = Math.max(1, Math.ceil(vLo / FLOOR - 1e-6)), f1 = Math.floor(vHi / FLOOR + 1e-6) - 1;   // 可以放東西的樓層
  const canopy = ground && style <= 2 && vHi >= FLOOR && (seed * 5) % 8 < 5;
  if (f1 < f0 && !canopy) return;
  const front = lite(wall, 1.1), floorC = lite(wall, 0.45), eave = lite(wall, 1.18), awn = AWNING[seed % AWNING.length];
  for (let i = 0; i < cnt; i++) {
    const j = (i + 1) % cnt, ax = q[i * 2], az = q[i * 2 + 1], ex = q[j * 2] - ax, ez = q[j * 2 + 1] - az, L = Math.hypot(ex, ez);
    if (L < 0.34) continue;
    const nx = ez / L * s, nz = -ex / L * s;
    // 只處理平直的牆面（圓角上的小段不放）
    if (o.no[i * 2] * nx + o.no[i * 2 + 1] * nz < 0.995 || o.ni[j * 2] * nx + o.ni[j * 2 + 1] * nz < 0.995) continue;
    if (blocked) {
      let hit = false;
      for (let k = 1; k <= 3 && !hit; k++) hit = blocked(ax + ex * k / 4 + nx * 0.06, az + ez * k / 4 + nz * 0.06);
      if (hit) continue;                                  // 貼著鄰棟的牆
    }
    // 著色器的橫向座標：u = dot(世界座標, 牆面切線) + seed * 0.37
    const uA = (ax + OX) * nz - (az + OZ) * nx + seed * 0.37, du = ((ax + ex + OX) * nz - (az + ez + OZ) * nx + seed * 0.37) - uA;
    const dx = ex / du, dz = ez / du, lo = Math.min(uA, uA + du) + 0.03, hi = Math.max(uA, uA + du) - 0.03;
    const P = (u, out, y) => [ax + (u - uA) * dx + nx * out, y, az + (u - uA) * dz + nz * out];
    const box = (u0, u1, y0, y1, dep, cf, ct) => {
      quadN(det, P(u0, dep, y0), P(u1, dep, y0), P(u1, dep, y1), P(u0, dep, y1), nx, 0, nz, cf);
      quadN(det, P(u0, 0, y1), P(u1, 0, y1), P(u1, dep, y1), P(u0, dep, y1), 0, 1, 0, ct);
      quadN(det, P(u0, 0, y0), P(u0, dep, y0), P(u0, dep, y1), P(u0, 0, y1), -dx, 0, -dz, cf);
      quadN(det, P(u1, 0, y0), P(u1, dep, y0), P(u1, dep, y1), P(u1, 0, y1), dx, 0, dz, cf);
    };
    if (canopy) {
      // 一樓店面的遮雨棚：斜斜一片，前緣垂下一小段，招牌還露在上方
      const ya = g0 + FLOOR * 0.75, yb = g0 + FLOOR * 0.64, d = 0.11;
      quadN(det, P(lo, 0, ya), P(hi, 0, ya), P(hi, d, yb), P(lo, d, yb), nx * 0.3, 0.95, nz * 0.3, awn);
      quadN(det, P(lo, d, yb), P(hi, d, yb), P(hi, d, yb - 0.025), P(lo, d, yb - 0.025), nx, 0, nz, lite(awn, 0.8));
    }
    if (f1 < f0) continue;
    if (style <= 1) {
      // 公寓：相鄰的同類開間併成一段，少畫很多面
      const b0 = Math.floor(lo / BAY), b1 = Math.floor(hi / BAY);
      let kind = 0, from = 0;
      for (let bi = b0; bi <= b1 + 1; bi++) {
        let k = 0;
        if (bi <= b1 && bi * BAY + 0.015 >= lo && (bi + 1) * BAY - 0.015 <= hi) k = (((bi * 7 + seed * 13) % 11) + 11) % 11 < 5 ? 1 : 2;
        if (k === kind) continue;
        if (kind) {
          for (let fl = f0; fl <= f1; fl++) {
            const y = g0 + fl * FLOOR;
            if (kind === 1) box(from * BAY + 0.015, bi * BAY - 0.015, y - 0.012, y + FLOOR * 0.3, 0.09, front, floorC);                 // 陽台
            else {                                                                                                                  // 窗上的雨遮
              const u0 = from * BAY + 0.03, u1 = bi * BAY - 0.03, ye = y + FLOOR * 0.8;
              quadN(det, P(u0, 0, ye), P(u1, 0, ye), P(u1, 0.05, ye - 0.014), P(u0, 0.05, ye - 0.014), nx * 0.25, 0.97, nz * 0.25, eave);
            }
          }
        }
        kind = k; from = bi;
      }
    } else if (style === 5) {
      // 學校與公共建築：每層一道連續的走廊女兒牆
      for (let fl = f0; fl <= f1; fl++) box(lo, hi, g0 + fl * FLOOR - 0.008, g0 + fl * FLOOR + FLOOR * 0.14, 0.05, front, lite(wall, 0.8));
    }
  }
}

// hf(x, z) 回傳地面高度：牆從最低點蓋起，樓層以平均地面高度為準。
// ctx（可省略）：{ self, blocked(x, z, self) } 提供鄰棟查詢；再加上 { det, OX, OZ } 時
// 不蓋建築本體，只把立體的立面細節加進 det。
function addBuilding(geo, h, c, p, sc, ox, oz, hf, ctx) {
  const cnt = p.length >> 1, over = ctx && ctx.over ? ctx.over : 0;
  if (over === -2) return;
  if (over) {
    if (ctx.det) return;                                 // 路上的建築不加陽台
    if (over > 0) h = Math.min(h, over);                 // 高架橋下：壓到橋面以下
    else h = Math.max(h, 1.3);                           // 跨在路上：至少要高過底下的淨空
  }
  const LIFT = over < 0 ? 0.56 : 0;                      // 架高時牆從這個高度開始，底下留給車走
  let q = new Array(cnt * 2);
  let sa = 0, cx = 0, cz = 0, perim = 0;
  for (let i = 0; i < cnt; i++) { q[i * 2] = p[i * 2] * sc + ox; q[i * 2 + 1] = p[i * 2 + 1] * sc + oz; cx += q[i * 2]; cz += q[i * 2 + 1]; }
  cx /= cnt; cz /= cnt;
  let gmin = 1e9, g0 = 0;
  for (let i = 0; i < cnt; i++) { const gh = hf ? hf(q[i * 2], q[i * 2 + 1]) : 0; g0 += gh; if (gh < gmin) gmin = gh; }
  g0 /= cnt;
  const Y = g0 + h;                                    // 屋頂面的高度
  for (let i = 0; i < cnt; i++) { const j = (i + 1) % cnt; sa += q[i * 2] * q[j * 2 + 1] - q[j * 2] * q[i * 2 + 1]; perim += Math.hypot(q[j * 2] - q[i * 2], q[j * 2 + 1] - q[i * 2 + 1]); }
  const s = sa < 0 ? -1 : 1, area = Math.abs(sa) * 50, seed = c & 63, cls = c >> 6;   // area 單位：平方公尺
  const rnd = (k) => ((seed * 37 + k * 101) % 64) / 64;
  // 立面樣式：有用途分類就照分類，沒有就從高度與面積猜
  let style = 0, wall, roofCol = ROOFS[seed % 3];
  if (cls === 7 || (h < 0.5 && area < 30)) { style = 7; wall = SHED; }
  else if (cls === 4) { style = 4; wall = TEMPLE_WALL; }
  else if (cls === 3 || (cls === 0 && area >= 2500 && h <= 1.6)) { style = 3; wall = INDUSTRIAL[seed % 3]; roofCol = METAL[3]; }
  else if (cls === 2 || (cls === 0 && h > 4.5 && (seed & 1))) { style = 2; wall = OFFICE[seed % 4]; }
  else if (cls === 5 || cls === 6) { style = 5; wall = CIVIC[seed % 3]; }
  else { style = cls === 1 ? 1 : 0; wall = WALLS[seed % 9 + ((seed >> 2) % 5) * 9]; }
  const templeRoof = style === 4 && cnt === 4 && area < 3000;
  const houseRoof = !over && cnt === 4 && h <= 1.0 && area < 260 && style <= 1 && rnd(1) < 0.75;
  const flat = !templeRoof && !houseRoof;
  const parapet = flat && (style <= 2 || style === 5) && h > 0.5 ? 0.1 : 0;
  const Yt = Y + parapet;                              // 牆頂（平屋頂的屋面也在這個高度）
  // 圓角大小：整體偏圓潤、帶點卡通感。商辦大樓最明顯，其中一部分接近圓潤的方柱
  const simple = !!(ctx && ctx.simple);
  let R = 0;
  if (flat && style !== 7 && style !== 4 && !simple) {
    R = style === 2 ? ((seed % 3 === 0 && cnt === 4) ? 9 : 0.6 + rnd(7) * 0.5) : style === 5 ? 0.45 : style === 3 ? 0.25 : 0.32;
  }
  // 跟鄰棟貼在一起的轉角不修圓：在轉角兩側的牆外各取一點，落在別棟裡就表示那面牆是共用的
  let skip = null;
  const blocked = ctx && ctx.blocked ? (x, z) => ctx.blocked(x, z, ctx.self) : null;
  if (blocked && R > 0) {
    skip = new Array(cnt);
    for (let i = 0; i < cnt; i++) {
      const a = (i + cnt - 1) % cnt, b2 = (i + 1) % cnt, bx = q[i * 2], bz = q[i * 2 + 1];
      let hit = false;
      for (const o of [a, b2]) {
        const dx = q[o * 2] - bx, dz = q[o * 2 + 1] - bz, L = Math.hypot(dx, dz) || 1e-9, back = Math.min(0.12, L / 3);
        // 這條邊的外法線：邊的方向是 a→i 或 i→b2
        const ex = o === a ? -dx : dx, ez = o === a ? -dz : dz;
        if (blocked(bx + dx / L * back + ez / L * s * 0.04, bz + dz / L * back - ex / L * s * 0.04)) { hit = true; break; }
      }
      skip[i] = hit;
    }
  }
  // 屋頂邊緣倒角的大小：小房子、窄房子自動縮小
  let bev = flat && style !== 7 ? Math.min(style === 2 ? 0.1 : 0.07, 0.35 * Math.abs(sa) / 2 / Math.max(perim, 1e-6), h * 0.25) : 0;
  if (bev < 0.012 || simple) bev = 0;
  // 高樓上段內縮一圈，天際線才不會是一根根直筒
  const tiers = [{ o: roundOutline(q, s, R, skip), y0: LIFT ? g0 + LIFT : gmin - 0.1, y1: Yt, bev, q }];
  if (h >= 4.5 && area >= 600 && cnt <= 8 && style <= 2) {
    const q2 = scaled(q, cx, cz, 0.8);
    let ok = true;
    for (let i = 0; i < q2.length; i += 2) if (!inPoly(q2[i], q2[i + 1], q)) { ok = false; break; }
    if (ok) {
      tiers[0].y1 = g0 + h * (0.6 + rnd(8) * 0.15);
      tiers.push({ o: roundOutline(q2, s, R * 0.8), y0: tiers[0].y1, y1: Yt, bev: bev * 0.8, q: q2 });
    }
  }
  const last = tiers.length - 1;
  if (ctx && ctx.det) {
    if (style <= 2 || style === 5) {
      tiers.forEach((t, k) => facade(ctx.det, t.o, s, g0, k ? t.y0 - g0 : 0, t.y1 - g0 - 0.1, style, seed, wall, k ? null : blocked, ctx.OX, ctx.OZ, k === 0));
    }
    return;
  }
  geo.seed = seed; geo.base = g0;
  tiers.forEach((t, k) => {
    geo.style = style;
    geo.top = t.y1;                                    // 著色器把牆頂往下 1 公尺畫成收邊，倒角的下半也落在這一段
    const tops = wallsN(geo, t.o, s, t.y0, t.y1 - t.bev, wall);
    let rim = t.o.q;
    if (t.bev > 0) { rim = insetOutline(t.o, t.bev); chamfer(geo, tops, rim, s, t.y1, wall); rim = dedupe(rim); }
    geo.style = 7;                                     // 屋面不畫窗
    if (flat) flatRoof(geo, rim, t.y1, style === 2 ? CROWN : roofCol);
  });
  if (LIFT) {
    // 架高的建築：四個角落各一根柱子撐著，底面補一片板
    geo.style = 7;
    for (let i = 0; i < cnt; i += Math.max(1, Math.floor(cnt / 4))) boxAt(geo, cx + (q[i * 2] - cx) * 0.86, cz + (q[i * 2 + 1] - cz) * 0.86, gmin - 0.1, 0.12, g0 + LIFT - gmin + 0.1, 0.12, CONCRETE);
  }
  // 屋頂以上的東西一律不畫窗
  geo.style = 7;
  if (templeRoof) {
    gable(geo, scaled(q, cx, cz, 1.12), Y, 0.2 + Math.sqrt(area) * 0.012, TEMPLE_ROOF, TEMPLE_WALL);   // 廟：出簷的橘色大屋頂
  } else if (houseRoof) {
    gable(geo, scaled(q, cx, cz, 1.05), Y, 0.16 + rnd(2) * 0.12, TILE_ROOF[seed % 3], wall);          // 透天與老房子：斜屋頂，稍微出簷
  } else {
    q = tiers[last].q;                                   // 屋頂上的東西以最上層的輪廓為準
    if (!simple && area >= 70 && cnt <= 14 && inPoly(cx, cz, q)) {
      if (style <= 1 && h >= 0.9 && h <= 2.4 && rnd(3) < 0.42) {
        // 頂樓加蓋的鐵皮屋：台灣公寓屋頂最常見的東西
        const r2 = scaled(q, cx, cz, 0.78);
        let ok = true;
        for (let i = 0; i < r2.length; i += 2) if (!inPoly(r2[i], r2[i + 1], q)) { ok = false; break; }
        if (ok) {
          const mc = METAL[seed % 5];
          walls(geo, r2, s, Yt, Yt + 0.2, c8(0.8, 0.79, 0.74));
          if (cnt === 4) gable(geo, r2, Yt + 0.2, 0.09, mc, mc); else flatRoof(geo, r2, Yt + 0.2, mc);
        }
      } else if (style <= 2 || style === 5) {
        // 樓梯間與水塔
        const bx = cx + (rnd(4) - 0.5) * 0.3, bz = cz + (rnd(5) - 0.5) * 0.3;
        if (inPoly(bx - 0.2, bz - 0.2, q) && inPoly(bx + 0.2, bz + 0.2, q) && inPoly(bx - 0.2, bz + 0.2, q) && inPoly(bx + 0.2, bz - 0.2, q)) {
          boxAt(geo, bx, bz, Yt, 0.34, 0.3, 0.3, CONCRETE);
          if (style <= 1) boxAt(geo, bx, bz, Yt + 0.3, 0.13, 0.14, 0.13, TANK);
        }
      }
      if (h >= 3.8 && area >= 350) {
        // 高樓：屋頂機房，更高的再加一根天線
        const r3 = scaled(q, cx, cz, 0.5);
        let ok = true;
        for (let i = 0; i < r3.length; i += 2) if (!inPoly(r3[i], r3[i + 1], q)) { ok = false; break; }
        if (ok) {
          walls(geo, r3, s, Yt, Yt + 0.45, CROWN);
          flatRoof(geo, r3, Yt + 0.45, CROWN);
          if (h >= 8) boxAt(geo, cx, cz, Yt + 0.45, 0.05, 0.9 + rnd(6), 0.05, TANK);
        }
      }
    }
  }
}

// ---- 樹 ----
// 樹冠是一顆捏過的球：表面有點凹凸、底部壓平，頂點顏色由下往上變亮（樹冠底下比較暗），
// 法線用球面的，所以打光很柔和。三種樹形共用同一套做法，每棵只有 42 個頂點。
function icoSphere() {
  const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const norm = (p) => { const L = Math.hypot(p[0], p[1], p[2]); return [p[0] / L, p[1] / L, p[2] / L]; };
  const verts = v.map(norm), mids = new Map(), idx = [];
  const mid = (a, b) => {
    const key = a < b ? a + '_' + b : b + '_' + a;
    if (!mids.has(key)) { mids.set(key, verts.length); verts.push(norm([verts[a][0] + verts[b][0], verts[a][1] + verts[b][1], verts[a][2] + verts[b][2]])); }
    return mids.get(key);
  };
  for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); idx.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
  return { verts, idx, base: v.map(norm), faces: f };
}
// 樹冠由幾種零件拼成：捏過的球（blob）、圓錐（cone）、葉片（frond）。
// 拼完後依高度上色（下暗上亮），所以每種樹都只有一個網格、可以大量複製。
function treeGeo(build, lo = 0.5) {
  const ico = icoSphere(), pos = [], nor = [], idx = [];
  const api = {
    blob(cx, cy, cz, sx, sy, sz, lump, ph) {
      const base = pos.length / 3;
      for (const p of ico.verts) {
        const r = 1 + lump * (Math.sin(p[0] * 3.1 + ph) * Math.sin(p[2] * 2.7 + ph * 1.7) + 0.6 * Math.sin(p[1] * 4.3 + ph * 0.6));
        let y = p[1] * r;
        if (y < -0.3) y = -0.3 + (y + 0.3) * 0.35;         // 底部壓平
        pos.push(cx + p[0] * r * sx, cy + y * sy, cz + p[2] * r * sz);
        nor.push(p[0], p[1], p[2]);
      }
      for (const i of ico.idx) idx.push(base + i);
    },
    // 小顆的球（12 個頂點），給一棵樹上有很多團的樹種用
    small(cx, cy, cz, r) {
      const base = pos.length / 3;
      for (const p of ico.base) { pos.push(cx + p[0] * r, cy + p[1] * r, cz + p[2] * r); nor.push(p[0], p[1], p[2]); }
      for (const t of ico.faces) idx.push(base + t[0], base + t[1], base + t[2]);
    },
    cone(y0, r, h, seg) {
      const base = pos.length / 3, L = Math.hypot(r, h);
      for (let i = 0; i < seg; i++) {
        const a = i / seg * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        pos.push(c * r, y0, sn * r); nor.push(c * h / L, r / L, sn * h / L);
      }
      pos.push(0, y0 + h, 0); nor.push(0, 1, 0);
      for (let i = 0; i < seg; i++) idx.push(base + i, base + seg, base + (i + 1) % seg);
    },
    frond(ang, len, rise, droop, width) {
      const base = pos.length / 3, c = Math.cos(ang), sn = Math.sin(ang), N = 4;
      for (let k = 0; k <= N; k++) {
        const t = k / N, d = len * t, y = rise * Math.sin(t * 2.2) - droop * t * t, w = width * (1 - t * 0.75) * (k ? 1 : 0.4);
        pos.push(c * d - sn * w, y, sn * d + c * w, c * d + sn * w, y, sn * d - c * w);
        nor.push(c * 0.35, 0.94, sn * 0.35, c * 0.35, 0.94, sn * 0.35);
      }
      for (let k = 0; k < N; k++) { const o = base + k * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    },
  };
  build(api);
  let y0 = 1e9, y1 = -1e9;
  for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]); }
  const colr = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const k = lo + (1.12 - lo) * Math.pow((pos[i + 1] - y0) / (y1 - y0 || 1), 0.8);
    colr[i] = k; colr[i + 1] = k; colr[i + 2] = k * 0.96;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new T.BufferAttribute(colr, 3));
  g.setIndex(idx);
  return g;
}
const GREENS = [col(0.2, 0.45, 0.18), col(0.26, 0.52, 0.2), col(0.17, 0.4, 0.2), col(0.34, 0.55, 0.2), col(0.22, 0.48, 0.26), col(0.3, 0.5, 0.16)];
const DARKS = [col(0.1, 0.3, 0.17), col(0.13, 0.34, 0.2), col(0.09, 0.27, 0.2)];
const PALMS = [col(0.3, 0.56, 0.2), col(0.36, 0.62, 0.22), col(0.26, 0.52, 0.26)];
const PINKS = [col(0.86, 0.5, 0.6), col(0.9, 0.62, 0.7), col(0.8, 0.36, 0.5), col(0.3, 0.52, 0.22)];
const GOLDS = [col(0.88, 0.72, 0.2), col(0.3, 0.5, 0.16), col(0.36, 0.56, 0.2), col(0.8, 0.45, 0.14)];
const BAMBOO = [col(0.42, 0.58, 0.2), col(0.36, 0.54, 0.22), col(0.48, 0.6, 0.24)];
const BLUEGREEN = [col(0.12, 0.3, 0.24), col(0.15, 0.34, 0.26), col(0.1, 0.27, 0.22)];
const MAPLE = [col(0.74, 0.26, 0.12), col(0.84, 0.46, 0.12), col(0.8, 0.62, 0.16), col(0.4, 0.52, 0.18)];
const KAPOK = [col(0.86, 0.34, 0.1), col(0.8, 0.26, 0.1), col(0.3, 0.5, 0.2)];
const GREY = [col(0.3, 0.42, 0.3), col(0.26, 0.38, 0.28), col(0.34, 0.45, 0.3)];
const AZALEA = [col(0.84, 0.3, 0.55), col(0.9, 0.5, 0.66), col(0.88, 0.84, 0.82), col(0.7, 0.2, 0.42), col(0.28, 0.5, 0.22)];
const ring = (g, n, rad, y, r, a0) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; g.small(Math.cos(a) * rad, y, Math.sin(a) * rad, r); } };
// 二十種樹。th：樹幹高、tr：樹幹粗細倍率、cy：樹冠中心高度（都會再乘上每棵的大小）。
// w：出現的比重，依序是 [盆地平地, 北海岸, 南邊丘陵地帶, 海拔 300 公尺左右的山坡, 海拔 900 公尺以上]，
// 實際比重依每棵樹所在的緯度與海拔在這幾組之間內插（見 treeWeights）。
const TREES = [
  { name: '圓形行道樹', w: [20, 14, 16, 10, 2], th: 0.4, tr: 1, cy: 0.52, cols: GREENS, geo: treeGeo((g) => g.blob(0, 0, 0, 0.36, 0.34, 0.36, 0.13, 0.4)) },
  { name: '瘦高的樹', w: [9, 6, 8, 6, 2], th: 0.4, tr: 0.9, cy: 0.62, cols: GREENS, geo: treeGeo((g) => g.blob(0, 0, 0, 0.26, 0.48, 0.26, 0.1, 2.1)) },
  { name: '榕樹', w: [11, 8, 9, 2, 0], th: 0.36, tr: 1.8, cy: 0.5, cols: DARKS.concat(GREENS[0], GREENS[2]), geo: treeGeo((g) => g.blob(0, 0, 0, 0.5, 0.27, 0.5, 0.15, 4.2)) },
  { name: '樟樹（一團一團）', w: [13, 8, 14, 14, 4], th: 0.42, tr: 1.2, cy: 0.56, cols: GREENS, geo: treeGeo((g) => { g.blob(-0.17, -0.03, 0.05, 0.25, 0.22, 0.25, 0.1, 1); g.blob(0.17, 0, -0.07, 0.24, 0.21, 0.24, 0.1, 2.5); g.blob(0, 0.17, 0.03, 0.26, 0.22, 0.26, 0.1, 4); }) },
  { name: '南洋杉', w: [4, 4, 3, 2, 2], th: 0.2, tr: 0.9, cy: 0.5, cols: DARKS, geo: treeGeo((g) => { g.cone(-0.32, 0.3, 0.4, 8); g.cone(-0.06, 0.23, 0.38, 8); g.cone(0.2, 0.15, 0.36, 8); }) },
  { name: '龍柏（細長柱狀）', w: [4, 3, 3, 2, 1], th: 0.12, tr: 0.8, cy: 0.55, cols: DARKS, geo: treeGeo((g) => g.blob(0, 0, 0, 0.13, 0.52, 0.13, 0.06, 3.3)) },
  { name: '大王椰子', w: [8, 2, 10, 0, 0], th: 1.1, tr: 0.55, cy: 1.1, cols: PALMS, geo: treeGeo((g) => { for (let i = 0; i < 9; i++) g.frond(i * 0.698 + (i % 2) * 0.15, 0.46, i % 2 ? 0.1 : 0.17, i % 2 ? 0.28 : 0.18, 0.1); g.blob(0, 0, 0, 0.07, 0.07, 0.07, 0, 0); }, 0.9) },
  { name: '小葉欖仁（一層一層）', w: [11, 5, 10, 1, 0], th: 0.86, tr: 0.6, cy: 0.42, cols: GREENS.slice(1, 5), geo: treeGeo((g) => { g.blob(0, 0, 0, 0.42, 0.075, 0.42, 0.12, 0.7); g.blob(0, 0.2, 0, 0.31, 0.065, 0.31, 0.12, 2.9); g.blob(0, 0.38, 0, 0.2, 0.06, 0.2, 0.1, 5.1); g.blob(0, 0.52, 0, 0.1, 0.05, 0.1, 0.05, 1.3); }) },
  { name: '櫻花', w: [4, 6, 2, 6, 6], th: 0.34, tr: 1, cy: 0.5, cols: PINKS, geo: treeGeo((g) => { g.blob(0, 0.06, 0, 0.42, 0.23, 0.42, 0.17, 5.5); g.blob(0.04, -0.1, -0.03, 0.26, 0.2, 0.26, 0.1, 0.9); }) },
  { name: '風鈴木', w: [4, 1, 7, 1, 0], th: 0.5, tr: 0.8, cy: 0.66, cols: GOLDS, geo: treeGeo((g) => { g.blob(-0.1, 0, 0.06, 0.24, 0.26, 0.24, 0.14, 2); g.blob(0.12, 0.08, -0.05, 0.22, 0.28, 0.22, 0.14, 4.4); }) },
  { name: '灌木', w: [5, 6, 5, 6, 6], th: 0.06, tr: 1, cy: 0.16, cols: GREENS, geo: treeGeo((g) => { g.blob(-0.1, 0, 0, 0.26, 0.2, 0.24, 0.16, 1.6); g.blob(0.14, -0.02, 0.05, 0.2, 0.16, 0.2, 0.14, 3.7); }) },
  { name: '竹叢', w: [2, 2, 8, 12, 4], th: 0.1, tr: 0.7, cy: 0.5, cols: BAMBOO, geo: treeGeo((g) => { g.blob(0, 0.04, 0, 0.09, 0.46, 0.09, 0.08, 1); g.blob(0.14, -0.04, 0.05, 0.08, 0.38, 0.08, 0.08, 2); g.blob(-0.12, -0.02, 0.09, 0.08, 0.4, 0.08, 0.08, 3); g.blob(-0.05, -0.08, -0.14, 0.08, 0.34, 0.08, 0.08, 4); g.blob(0.1, -0.1, -0.1, 0.07, 0.3, 0.07, 0.08, 5); }, 0.7) },
  { name: '柳杉', w: [0, 1, 0, 8, 30], th: 0.25, tr: 1, cy: 0.72, cols: BLUEGREEN, geo: treeGeo((g) => { g.cone(-0.46, 0.24, 0.62, 8); g.cone(-0.12, 0.17, 0.78, 8); }) },
  { name: '黑松', w: [1, 12, 0, 4, 10], th: 0.72, tr: 1.1, cy: 0.74, cols: BLUEGREEN, geo: treeGeo((g) => { g.blob(-0.13, 0, 0.05, 0.3, 0.1, 0.26, 0.14, 1.2); g.blob(0.15, 0.1, -0.07, 0.26, 0.09, 0.23, 0.14, 3.4); g.blob(-0.02, 0.2, 0.03, 0.18, 0.08, 0.18, 0.1, 5.2); }) },
  { name: '楓香', w: [3, 3, 2, 6, 8], th: 0.44, tr: 1, cy: 0.6, cols: MAPLE, geo: treeGeo((g) => g.blob(0, 0, 0, 0.36, 0.4, 0.36, 0.2, 1.1)) },
  { name: '木棉', w: [4, 1, 6, 0, 0], th: 0.95, tr: 1.1, cy: 0.5, cols: KAPOK, geo: treeGeo((g) => { ring(g, 4, 0.3, 0, 0.11, 0.3); ring(g, 4, 0.23, 0.2, 0.1, 1.1); ring(g, 3, 0.13, 0.4, 0.09, 0.2); g.small(0, 0.52, 0, 0.08); }, 0.75) },
  { name: '檳榔', w: [0, 0, 9, 6, 0], th: 1.3, tr: 0.4, cy: 1.3, cols: PALMS, geo: treeGeo((g) => { for (let i = 0; i < 7; i++) g.frond(i * 0.898, 0.24, 0.1, 0.16, 0.07); g.small(0, -0.03, 0, 0.05); }, 0.9) },
  { name: '筆筒樹（樹蕨）', w: [0, 2, 1, 10, 10], th: 0.45, tr: 1.3, cy: 0.46, cols: PALMS.concat(GREENS[1]), geo: treeGeo((g) => { for (let i = 0; i < 9; i++) g.frond(i * 0.698, 0.44, 0.07, 0.1, 0.11); }, 0.9) },
  { name: '木麻黃', w: [1, 16, 0, 0, 0], th: 0.3, tr: 0.9, cy: 0.7, cols: GREY, geo: treeGeo((g) => { g.blob(0, 0, 0, 0.2, 0.46, 0.2, 0.22, 2.7); g.blob(0.05, 0.3, 0, 0.12, 0.26, 0.12, 0.2, 1); }) },
  { name: '杜鵑', w: [3, 6, 1, 4, 5], th: 0.05, tr: 1, cy: 0.14, cols: AZALEA, geo: treeGeo((g) => { g.blob(0, 0, 0, 0.3, 0.18, 0.28, 0.16, 0.8); g.blob(0.2, -0.03, 0.1, 0.17, 0.13, 0.17, 0.12, 2.2); }) },
];
const KZ_LAT = 11057;               // 每一度緯度的場景單位數（原點在北緯 25.0 度）
// 某個緯度（由 z 換算）下各樹種在平地與山上的比重。偏北往北海岸那組靠，偏南往南邊丘陵那組靠
function treeWeights(z) {
  const lat = 25.0 - z / KZ_LAT, t = clamp((lat - 24.98) / 0.2, -1, 1);
  return TREES.map((tr) => { const w = tr.w; return t > 0 ? w[0] + (w[1] - w[0]) * t : w[0] + (w[2] - w[0]) * -t; });
}
// wl：treeWeights 的結果；hm：這棵樹所在的海拔（公尺）；r：0~1 的亂數
// 森林範圍（遠景資料裡的大片樹林與灌叢）
let FOREST = [];
function initForest() {
  FOREST = (OV.g || []).filter((g) => g[0] === 2).map((g) => {
    const q = g[1];
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); }
    return { q, x0, z0, x1, z1 };
  });
}
const inForest = (x, z, list) => { for (const f of list) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && inPoly(x, z, f.q)) return true; return false; };
// 沒有資料檔的區塊（純山林）只要有森林也要建立，否則山上永遠沒有樹
const forestTileCache = new Map();
function isForestTile(key) {
  let v = forestTileCache.get(key);
  if (v === undefined) {
    const [tx, tz] = key.split('_').map(Number), ox = tx * TS, oz = tz * TS;
    v = false;
    for (const [fx, fz] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) if (inForest(ox + fx * TS, oz + fz * TS, FOREST)) { v = true; break; }
    forestTileCache.set(key, v);
  }
  return v;
}
// 回傳 [x, z, 大小, ...]（區塊內座標、單位公分，跟資料檔裡的樹同格式）
function forestTrees(ox, oz, blk) {
  const list = FOREST.filter((f) => f.x1 >= ox && f.x0 <= ox + TS && f.z1 >= oz && f.z0 <= oz + TS), out = [];
  if (!list.length) return out;
  const step = quality === 'high' ? 2.94 : quality === 'med' ? 3.5 : 4.75, n = Math.floor(TS / step);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const hh = (Math.imul(Math.round(ox) + i * 31 + 5, 73856093) ^ Math.imul(Math.round(oz) + j * 17 + 3, 19349663)) >>> 0;
    const x = (i + 0.15 + ((hh >>> 4) % 100) / 143) * step, z = (j + 0.15 + ((hh >>> 12) % 100) / 143) * step;
    if (!inForest(ox + x, oz + z, list) || (blk && blk(x, z, -1))) continue;
    out.push(Math.round(x * 100), Math.round(z * 100), 215 + (hh >>> 20) % 125);
  }
  return out;
}
// 森林裡的樹種比重（依 TREES 的順序）：以一般的闊葉樹為主，山上換成柳杉；花樹只是點綴
const FOREST_LOW = [22, 14, 4, 26, 0, 0, 0, 0, 1, 0, 6, 10, 2, 2, 3, 0, 3, 6, 1, 0];
const FOREST_HIGH = [12, 12, 0, 14, 0, 0, 0, 0, 2, 0, 6, 5, 30, 6, 6, 0, 0, 5, 0, 2];
function pickTree(wl, hm, r, forest) {
  const a = clamp((hm - 80) / 250, 0, 1), b = clamp((hm - 500) / 400, 0, 1);
  let tot = 0;
  const w = TREE_TMP;
  if (forest) {
    for (let k = 0; k < TREES.length; k++) { w[k] = FOREST_LOW[k] + (FOREST_HIGH[k] - FOREST_LOW[k]) * b; tot += w[k]; }
    let x = r * tot;
    for (let k = 0; k < TREES.length; k++) { x -= w[k]; if (x < 0) return k; }
    return 0;
  }
  for (let k = 0; k < TREES.length; k++) { const v = wl[k] + (TREES[k].w[3] - wl[k]) * a; w[k] = v + (TREES[k].w[4] - v) * b; tot += w[k]; }
  let x = r * tot;
  for (let k = 0; k < TREES.length; k++) { x -= w[k]; if (x < 0) return k; }
  return 0;
}
const TREE_TMP = new Float32Array(TREES.length);
const WILD = GREENS.concat(DARKS, [col(0.16, 0.36, 0.16), col(0.24, 0.44, 0.2)]);
const treeTrunk = new T.CylinderGeometry(0.035, 0.06, 0.4, 5, 1, true);
const sharedGeo = new Set([...TREES.map((t) => t.geo), treeTrunk]);   // 所有區塊共用，卸載區塊時不能釋放
const treeMat = new T.MeshStandardMaterial({ roughness: 0.95, vertexColors: true, side: T.DoubleSide });   // 椰子葉是薄片，兩面都要畫
treeMat.onBeforeCompile = (sh) => {
  sh.uniforms.uSnow = ENV.snow;
  cloudUniforms(sh);
  sh.vertexShader = 'varying vec3 vTreeW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTreeW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform float uSnow;\nvarying vec3 vTreeW;\n' + NOISE_GLSL + CLOUD_GLSL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.96), uSnow * 0.6) * cloudShade(vTreeW);');
};
const trunkMat = new T.MeshStandardMaterial({ color: col(0.36, 0.26, 0.17), roughness: 0.9 });
const pillarGeo = new T.BoxGeometry(0.22, 1, 0.22);
const pillarMat = new T.MeshStandardMaterial({ color: col(0.66, 0.66, 0.64), roughness: 0.9 });

// 路燈光點（夜晚才顯示）
function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(cv);
}
const lampMat = new T.PointsMaterial({ map: glowTexture(), color: col(1.0, 0.74, 0.4), size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending, fog: false });
const lampFarMat = new T.PointsMaterial({ map: lampMat.map, color: col(1.0, 0.72, 0.38), size: 3, sizeAttenuation: false, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending, fog: false });
function lampPoints(pos, material) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const pts = new T.Points(g, material);
  pts.visible = DARK;
  pts.userData.lamp = true;
  return pts;
}

// 夜晚的車流：主要道路上一顆顆移動的光點，一個方向是白色車頭燈、另一個方向是紅色車尾燈。
// 每顆光點記住所在路段的兩端，位置在著色器裡隨時間算，不佔 CPU。
const trafficMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending,
  uniforms: { uTime: ENV.time, uPx: { value: 1 } },
  vertexShader: `attribute vec3 aB; attribute vec3 aInfo; uniform float uTime; uniform float uPx; varying vec3 vC;
    void main(){
      float len = aInfo.x, dir = aInfo.z;
      float t = fract(aInfo.y + uTime * 1.3 / len);
      vec3 a = dir > 0.0 ? position : aB, b = dir > 0.0 ? aB : position;
      vec3 p = mix(a, b, t);
      vec3 fw = normalize(b - a);
      p += vec3(-fw.z, 0.0, fw.x) * 0.14;                // 靠右行駛
      vC = dir > 0.0 ? vec3(1.0, 0.95, 0.8) : vec3(1.0, 0.12, 0.08);
      vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uPx * 22.0 / -mv.z, 1.5, 5.0 * uPx);
    }`,
  fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vC * (1.0 - d * 1.6), 1.0); }',
});
function trafficPoints(d, sc, hf) {
  const A = [], B = [], I = [];
  d.r.forEach((r, ri) => {
    if (r[2] !== 0 || r[0] > 2) return;
    const q = r[3], gap = r[0] === 0 ? 3.5 : r[0] === 1 ? 5 : 8;
    for (let i = 0; i + 3 < q.length; i += 2) {
      const ax = q[i] * sc, az = q[i + 1] * sc, bx = q[i + 2] * sc, bz = q[i + 3] * sc, L = Math.hypot(bx - ax, bz - az);
      if (L < 0.3) continue;
      const ya = hf(ax, az) + 0.08, yb = hf(bx, bz) + 0.08;
      for (const dir of [1, -1]) {
        // 路段比車距短時，用固定的亂數決定這一段有沒有車，整條路的密度才會一致
        let n = Math.floor(L / gap);
        const seed = (Math.imul(q[i] + ri * 7 + (dir > 0 ? 0 : 911), 73856093) ^ Math.imul(q[i + 1], 19349663)) >>> 0;
        if ((seed % 1000) / 1000 < L / gap - n) n++;
        for (let k = 0; k < n; k++) { A.push(ax, ya, az); B.push(bx, yb, bz); I.push(L, (k + ((seed >>> 10) % 100) / 100) / n, dir); }
      }
    }
  });
  if (!A.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(A, 3));
  g.setAttribute('aB', new T.Float32BufferAttribute(B, 3));
  g.setAttribute('aInfo', new T.Float32BufferAttribute(I, 3));
  const pts = new T.Points(g, trafficMat);
  pts.frustumCulled = false;
  pts.visible = DARK;
  pts.userData.lamp = true;
  return pts;
}

function textCanvas(text, size, fill) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), font = '600 ' + size + 'px ' + FONT;
  ctx.font = font;
  const pad = Math.ceil(size * 0.3);
  cv.width = Math.ceil(ctx.measureText(text).width) + pad * 2;
  cv.height = Math.ceil(size * 1.25) + pad;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.22;
  ctx.strokeStyle = 'rgba(13,20,31,0.88)';
  ctx.fillStyle = fill;
  ctx.strokeText(text, cv.width / 2, cv.height / 2);
  ctx.fillText(text, cv.width / 2, cv.height / 2);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return { tex, aspect: cv.width / cv.height };
}

// ---------------------------------------------------------------- 地形高度

let TERR = null;                   // 全區粗網格 { x0, z0, step, cols, rows, h }
const tileH = new Map();           // 已載入區塊的細網格：key -> Float32Array(NH*NH)
const NH = 21;
let TS = 100;
function coarseH(x, z) {
  if (!TERR) return 0;
  const fx = clamp((x - TERR.x0) / TERR.step, 0, TERR.cols - 1.001), fz = clamp((z - TERR.z0) / TERR.step, 0, TERR.rows - 1.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, h = TERR.h, o = iz * TERR.cols + ix;
  return (h[o] * (1 - tx) + h[o + 1] * tx) * (1 - tz) + (h[o + TERR.cols] * (1 - tx) + h[o + TERR.cols + 1] * tx) * tz;
}
// 區塊內的雙線性取樣；lx、lz 是區塊內座標（0 到 TS），超出範圍會夾住
function sampleTile(h, lx, lz) {
  const fx = clamp(lx / TS * (NH - 1), 0, NH - 1.001), fz = clamp(lz / TS * (NH - 1), 0, NH - 1.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, o = iz * NH + ix;
  return (h[o] * (1 - tx) + h[o + 1] * tx) * (1 - tz) + (h[o + NH] * (1 - tx) + h[o + NH + 1] * tx) * tz;
}
function heightAt(x, z) {
  const tx = Math.floor(x / TS), tz = Math.floor(z / TS), h = tileH.get(tx + '_' + tz);
  return h ? sampleTile(h, x - tx * TS, z - tz * TS) : coarseH(x, z);
}

// ---------------------------------------------------------------- 小人
// 一個自己在馬路邊走的小人，地圖上有標記，想看他就自己找過去（沒有輸贏，他就只是一直走）。路線用遠景資料裡的主要道路（整張圖隨時都在，
// 不必等區塊載入）：走到路口有機會轉彎，走到盡頭或水邊就回頭。為了看得到，他比真人大，約 4 公尺高。
const MIN_DIST = 8;
const WALKER = { on: false, group: null, mark: null, parts: {}, ri: 0, vi: 0, dir: 1, t: 0, x: 0, z: 0, y: 0, yaw: 0, phase: 0, caught: 0, follow: false, nodes: null, speed: 0.42, rest: 0 };
const inWater = (x, z) => { for (const w of WATER_BB) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && inPoly(x, z, w.q)) return true; return false; };
function walkerInit() {
  if (!OV.r || !OV.r.length) return;
  // 每個路上的點記下有哪些路經過，走到這個點時才知道能轉到哪條路
  const nodes = new Map();
  OV.r.forEach((r, ri) => { const q = r[2]; for (let i = 0; i < q.length; i += 2) { const k = q[i] + ',' + q[i + 1]; let e = nodes.get(k); if (!e) nodes.set(k, e = []); e.push(ri, i >> 1); } });
  WALKER.nodes = nodes;
  const g = new T.Group(), mat = (r, gr, b) => new T.MeshStandardMaterial({ color: col(r, gr, b), roughness: 0.75 });
  const add = (geo, m, x, y, z, parent) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); (parent || g).add(o); return o; };
  const skin = mat(0.96, 0.78, 0.62), coat = mat(0.9, 0.22, 0.16), pants = mat(0.16, 0.24, 0.5), hair = mat(0.16, 0.1, 0.07), bag = mat(0.95, 0.75, 0.15);
  // 身高 1 的小人：圓頭、紅外套、藍褲子、黃背包；手腳各自掛在一個會擺動的節點上
  add(new T.CapsuleGeometry(0.17, 0.2, 4, 10), coat, 0, 0.56, 0);
  add(new T.SphereGeometry(0.19, 14, 10), skin, 0, 0.9, 0);
  add(new T.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.92, -0.01);
  add(new T.BoxGeometry(0.2, 0.24, 0.1), bag, 0, 0.58, -0.19);
  for (const sd of [-1, 1]) {
    add(new T.SphereGeometry(0.025, 6, 4), hair, sd * 0.07, 0.92, 0.17);                    // 眼睛
    const leg = new T.Group(); leg.position.set(sd * 0.08, 0.36, 0); g.add(leg);
    add(new T.CapsuleGeometry(0.06, 0.2, 3, 8), pants, 0, -0.17, 0, leg);
    const arm = new T.Group(); arm.position.set(sd * 0.2, 0.68, 0); g.add(arm);
    add(new T.CapsuleGeometry(0.045, 0.18, 3, 8), coat, 0, -0.13, 0, arm);
    WALKER.parts['leg' + sd] = leg; WALKER.parts['arm' + sd] = arm;
  }
  const blob = add(new T.CircleGeometry(0.26, 16), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }), 0, 0.02, 0);
  blob.rotation.x = -Math.PI / 2;                        // 腳下的影子（陰影貼圖是靜態的，會動的東西要自己畫）
  g.scale.setScalar(0.42);
  scene.add(g);
  WALKER.group = g;
  // 頭上的標記：隔著建築也看得到，大小跟著縮放調整
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#ffcf33'; x.strokeStyle = '#3a2a00'; x.lineWidth = 8; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(64, 150); x.lineTo(22, 78); x.arc(64, 58, 48, Math.PI * 0.83, Math.PI * 0.17); x.closePath(); x.stroke(); x.fill();
  x.fillStyle = '#3a2a00'; x.beginPath(); x.arc(64, 58, 20, 0, Math.PI * 2); x.fill();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const mk = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, fog: false, transparent: true }));
  mk.center.set(0.5, 0);
  mk.renderOrder = 40;
  scene.add(mk);
  WALKER.mark = mk;
  WALKER.on = true;
  walkerSpawn(view.x, view.z, 25, 60);
}
// 在 (cx, cz) 周圍 r0 ~ r1 的距離內找一條路當起點
function walkerSpawn(cx, cz, r0, r1) {
  let best = -1, bi = 0, bd = 1e9;
  const a = Math.random() * Math.PI * 2, d = r0 + Math.random() * (r1 - r0), tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d;
  OV.r.forEach((r, ri) => {
    const q = r[2];
    for (let i = 0; i < q.length; i += 2) { const dd = Math.abs(q[i] - tx) + Math.abs(q[i + 1] - tz); if (dd < bd && !inWater(q[i], q[i + 1])) { bd = dd; best = ri; bi = i >> 1; } }
  });
  if (best < 0) return;
  const n = OV.r[best][2].length >> 1;
  WALKER.ri = best; WALKER.vi = Math.min(bi, n - 2); WALKER.dir = 1; WALKER.t = 0; WALKER.rest = 0;
}
function walkerStep(dt) {
  const W = WALKER;
  if (!W.on) return;
  let move = W.rest > 0 ? 0 : W.speed * dt;
  W.rest = Math.max(0, W.rest - dt);
  for (let guard = 0; guard < 8; guard++) {
    const q = OV.r[W.ri][2], n = q.length >> 1, a = W.vi, b = W.vi + W.dir;
    if (b < 0 || b >= n) { W.dir = -W.dir; continue; }
    const ax = q[a * 2], az = q[a * 2 + 1], bx = q[b * 2], bz = q[b * 2 + 1], L = Math.hypot(bx - ax, bz - az) || 1e-6;
    if (inWater((ax + bx) / 2, (az + bz) / 2)) { W.dir = -W.dir; W.t = 0; if (guard > 2) break; continue; }   // 前面是水就回頭
    W.t += move / L;
    move = 0;
    if (W.t < 1) {
      // 走在路的右邊（人行道的位置）
      const side = OV.r[W.ri][1] / 2 + 0.12, ux = (bx - ax) / L, uz = (bz - az) / L;
      W.x = ax + (bx - ax) * W.t - uz * side; W.z = az + (bz - az) * W.t + ux * side;
      W.yaw = Math.atan2(ux, uz);
      break;
    }
    // 到了下一個點：有別的路經過就有機會轉過去，走到盡頭一定要轉（或回頭）
    move = (W.t - 1) * L; W.t = 0; W.vi = b;
    const opts = W.nodes.get(q[b * 2] + ',' + q[b * 2 + 1]) || [], atEnd = b + W.dir < 0 || b + W.dir >= n;
    if (opts.length > 2 && (atEnd || Math.random() < 0.4)) {
      const k = Math.floor(Math.random() * (opts.length / 2)) * 2, ri = opts[k], vi = opts[k + 1], n2 = OV.r[ri][2].length >> 1;
      if (ri !== W.ri) { W.ri = ri; W.vi = vi; W.dir = vi === 0 ? 1 : vi === n2 - 1 ? -1 : (Math.random() < 0.5 ? 1 : -1); }
    }
  }
  W.y = heightAt(W.x, W.z);
  const g = W.group;
  W.phase += dt * (W.rest > 0 ? 0 : 9);
  const sw = Math.sin(W.phase) * 0.7;
  W.parts['leg-1'].rotation.x = sw; W.parts.leg1.rotation.x = -sw;
  W.parts['arm-1'].rotation.x = -sw * 0.8; W.parts.arm1.rotation.x = sw * 0.8;
  g.position.set(W.x, W.y + Math.abs(Math.sin(W.phase)) * 0.015, W.z);
  // 轉身慢慢轉，不要瞬間換方向
  let dy = W.yaw - g.rotation.y;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  g.rotation.y += dy * Math.min(1, dt * 8 + (dt === 0 ? 1 : 0));
  const ms = clamp(view.dist * 0.045, 0.5, 60);
  W.mark.position.set(W.x, W.y + 0.5 + ms * 0.15 + Math.abs(Math.sin(ENV.time.value * 3)) * ms * 0.12, W.z);
  W.mark.scale.set(ms, ms * 1.25, 1);
  const dist = Math.hypot(W.x - view.x, W.z - view.z);
  if (W.follow) { view.x += (W.x - view.x) * Math.min(1, dt * 4 + (dt === 0 ? 1 : 0)); view.z += (W.z - view.z) * Math.min(1, dt * 4 + (dt === 0 ? 1 : 0)); }
  // 畫面上的提示：他在哪個方向、多遠
  const el = $('walkInfo');
  if (el) {
    const DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'], bearing = Math.atan2(W.x - view.x, -(W.z - view.z));
    const m = dist * 10, far = m >= 1000 ? (m / 1000).toFixed(1) + ' 公里' : Math.round(m / 10) * 10 + ' 公尺';
    el.textContent = W.follow ? '跟著小人走' : dist < 2 ? '小人就在這附近' : '小人在' + DIRS[Math.round(((bearing / (Math.PI * 2)) + 1) * 8) % 8] + '方 ' + far;
  }
}
// ---------------------------------------------------------------- 小人打仗
// 玩家只負責把小人放到地圖上（選紅隊或藍隊，點一下放一小隊），之後全部自動：
// 每個小人沿著馬路去找最近的敵人，靠近了就打，血量歸零就倒下；一隊全滅就分出勝負。
// 為了同時畫幾百個，小人簡化成「豆豆人」：一顆身體加一顆頭，全部合成兩次繪製。
const ARMY = { units: [], drop: 0, max: 600, body: null, head: null, placed: [0, 0], over: false, think: 0 };
const TEAM_COL = [col(0.9, 0.2, 0.15), col(0.15, 0.4, 0.92)], TEAM_NAME = ['紅隊', '藍隊'];
function armyInit() {
  if (!WALKER.nodes) return;
  const body = new T.InstancedMesh(new T.CapsuleGeometry(0.17, 0.22, 4, 10), new T.MeshStandardMaterial({ roughness: 0.7 }), ARMY.max);
  const head = new T.InstancedMesh(new T.SphereGeometry(0.16, 12, 8), new T.MeshStandardMaterial({ color: col(0.96, 0.78, 0.62), roughness: 0.75 }), ARMY.max);
  for (const m of [body, head]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
  // 路上所有點的格網（每格 20 公尺），用來把離開馬路的小人接回最近的路上
  const grid = new Map();
  OV.r.forEach((r, ri) => { const q = r[2]; for (let i = 0; i < q.length; i += 2) { const k = Math.floor(q[i] / 2) + ',' + Math.floor(q[i + 1] / 2); let e = grid.get(k); if (!e) grid.set(k, e = []); e.push(ri, i >> 1); } });
  ARMY.grid = grid;
  body.setColorAt(0, TEAM_COL[0]);                       // 先建立每個實例的顏色緩衝
  ARMY.body = body; ARMY.head = head;
  flagsInit();
}
// ---- 搶房子 ----
// 小人附近沒有敵人時會去佔領最近一棟不是自己的房子：走到房子旁邊站幾秒，房子就歸他那一隊，屋頂插上隊旗。
// 佔到的房子每隔一陣子會補出新的小人，所以地盤越大兵越多。
// OWN 記錄每棟房子的主人（鍵是「區塊:第幾棟」），區塊卸載再載入後旗子還在。
const OWN = new Map(), CAP = new Map(), FLAGS = { pole: null, cloth: null, dirty: true, zoom: 0, max: 4000 };
function flagsInit() {
  const pole = new T.InstancedMesh(new T.BoxGeometry(0.035, 1, 0.035), new T.MeshStandardMaterial({ color: col(0.85, 0.85, 0.82), roughness: 0.6 }), FLAGS.max);
  const cg = new T.PlaneGeometry(0.5, 0.32);
  cg.translate(0.25, 0, 0);                              // 旗面從旗桿往一邊伸出去
  const cloth = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide }), FLAGS.max);
  for (const m of [pole, cloth]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
  cloth.setColorAt(0, TEAM_COL[0]);
  FLAGS.pole = pole; FLAGS.cloth = cloth;
}
// 區塊裡每棟房子的中心、半徑與屋頂高度（第一次用到時才算）
function tileCentres(t) {
  if (t.cen) return t.cen;
  const n = t.b.length, c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = t.b[i][2];
    let x = 0, z = 0, A = 0;
    for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; x += p[k]; z += p[k + 1]; A += p[k] * p[j + 1] - p[j] * p[k + 1]; }
    x = x / (p.length / 2) * 0.01; z = z / (p.length / 2) * 0.01;
    c[i * 4] = t.ox + x; c[i * 4 + 1] = t.oz + z; c[i * 4 + 2] = Math.sqrt(Math.abs(A) / 2) * 0.01 * 0.5; c[i * 4 + 3] = t.hf(x, z) + t.b[i][0] * 0.01;
  }
  return (t.cen = c);
}
function flagsUpdate() {
  const F = FLAGS;
  if (!F.pole) return;
  const s = clamp(view.dist * 0.04, 1, 12);
  if (!F.dirty && Math.abs(s - F.zoom) < F.zoom * 0.06) return;
  F.dirty = false; F.zoom = s;
  const m4 = new T.Matrix4(), q = new T.Quaternion(), pos = new T.Vector3(), scl = new T.Vector3();
  let n = 0;
  for (const [key, team] of OWN) {
    if (n >= F.max) break;
    const k = key.lastIndexOf(':'), t = tiles.get(key.slice(0, k));
    if (!t || !t.b) continue;
    const c = tileCentres(t), i = +key.slice(k + 1), x = c[i * 4], z = c[i * 4 + 1], y = c[i * 4 + 3];
    m4.compose(pos.set(x, y + 0.5 * s, z), q, scl.set(s, s, s));
    F.pole.setMatrixAt(n, m4);
    m4.compose(pos.set(x, y + 0.82 * s, z), q, scl.set(s, s, s));
    F.cloth.setMatrixAt(n, m4);
    F.cloth.setColorAt(n, TEAM_COL[team - 1]);
    n++;
  }
  F.pole.count = n; F.cloth.count = n;
  F.pole.instanceMatrix.needsUpdate = true; F.cloth.instanceMatrix.needsUpdate = true;
  if (F.cloth.instanceColor) F.cloth.instanceColor.needsUpdate = true;
}
// 替一個小人找下一棟要佔的房子：他所在的區塊（找不到再看周圍八塊）裡最近、不是自己人的、還沒被兩個以上隊友盯上的
function pickHouse(u) {
  const tx = Math.floor(u.x / TS), tz = Math.floor(u.z / TS);
  let best = null, bd = 1e9;
  for (let ring = 0; ring <= 1 && !best; ring++) for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
    if (ring && !i && !j) continue;
    const t = tiles.get((tx + i) + '_' + (tz + j));
    if (!t || !t.b || !t.over) continue;
    const c = tileCentres(t);
    for (let k = 0; k < t.b.length; k++) {
      if (t.over[k] === -2 || t.b[k][0] < 45) continue;                                  // 不畫的、太矮的（棚子、圍牆）不算
      const key = t.key + ':' + k;
      if (OWN.get(key) === u.team + 1) continue;
      const d = (c[k * 4] - u.x) * (c[k * 4] - u.x) + (c[k * 4 + 1] - u.z) * (c[k * 4 + 1] - u.z);
      if (d >= bd) continue;
      const cp = CAP.get(key);
      if (cp && cp.n[u.team] >= 2) continue;
      bd = d; best = { key, x: c[k * 4], z: c[k * 4 + 1], r: c[k * 4 + 2] };
    }
  }
  return best;
}

// 螢幕上的一點對到地面的哪裡：沿視線找出與地面等高的位置（地面有起伏，所以多修正幾次）
function screenToGround(cx, cy) {
  const r = canvas.getBoundingClientRect(), ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  if (d.y > -0.02) return null;
  let h = view.y, x = 0, z = 0;
  for (let i = 0; i < 4; i++) { const t = (h - o.y) / d.y; x = o.x + d.x * t; z = o.z + d.z * t; h = heightAt(x, z); }
  return [x, z];
}
// 在點到的位置放下一小隊（就放在點的地方，之後他們自己會走上最近的馬路）
function armyDrop(team, wx, wz) {
  for (let k = 0; k < 6 && ARMY.units.length < ARMY.max; k++) {
    const a = k / 6 * Math.PI * 2;
    ARMY.units.push({ team, ri: 0, vi: 0, dir: 1, t: 0, x: wx + Math.cos(a) * 0.35, z: wz + Math.sin(a) * 0.35, y: 0, yaw: 0, hp: 3, cd: Math.random(), foe: null, side: (k - 2.5) * 0.09, hit: 0, bob: Math.random() * 6, die: 0, off: true });
  }
  ARMY.placed[team]++; ARMY.over = false; ARMY.think = 0;
}
function armyStep(dt) {
  const A = ARMY, U = A.units;
  if (!A.body) return;
  if (A.external) { armyRender(); flagsUpdate(); return; }   // 選舉模式：小人由 election.js 控制，這裡只負責畫
  // 每 0.4 秒重新找一次最近的敵人（幾百個單位兩兩比對還很快）
  A.think -= dt;
  if (A.think <= 0) {
    A.think = 0.4;
    for (const u of U) {
      u.foe = null;
      let bd = 1e9;
      for (const v of U) if (v.team !== u.team && v.hp > 0) { const d = (v.x - u.x) * (v.x - u.x) + (v.z - u.z) * (v.z - u.z); if (d < bd) { bd = d; u.foe = v; } }
    }
  }
  for (const u of U) {
    if (u.hp <= 0) { u.die += dt; continue; }
    u.hit = Math.max(0, u.hit - dt * 4);
    const f = u.foe && u.foe.hp > 0 ? u.foe : null, fd = f ? Math.hypot(f.x - u.x, f.z - u.z) : 1e9;
    if (f && fd < 0.75) {
      // 開打：面向對方，每隔一小段時間出手一次，七成機率打中
      u.yaw = Math.atan2(f.x - u.x, f.z - u.z);
      u.cd -= dt;
      if (u.cd <= 0) { u.cd = 0.55 + Math.random() * 0.3; u.bob += 2; if (Math.random() < 0.7) { f.hp--; f.hit = 1; } }
      continue;
    }
    // 敵人已經不遠（300 公尺內），或沿著路繞了半天都沒有更接近：離開馬路直接走過去
    if (f) {
      // 「有沒有更接近」看的是離最近敵人的距離，不管最近的是不是同一個人
      if (u.bestD === undefined) { u.bestD = fd; u.stuck = 0; }
      u.stuck += dt;
      if (fd < u.bestD - 1) { u.bestD = fd; u.stuck = 0; }
      if (fd < 14 || (!u.goal && (fd < 30 || u.stuck > 5))) {
        const a = u.side * 9, tx = f.x + Math.cos(a) * 0.3, tz = f.z + Math.sin(a) * 0.3, dd = Math.hypot(tx - u.x, tz - u.z) || 1e-6, st = Math.min(0.9 * dt, dd);
        u.x += (tx - u.x) / dd * st; u.z += (tz - u.z) / dd * st;
        u.yaw = Math.atan2(tx - u.x, tz - u.z);
        u.off = true; u.join = null; u.bob += dt * 10;
        continue;
      }
    }
    // 附近沒有敵人：去佔房子。每隔一小段時間看一次有沒有房子可佔
    u.gt = (u.gt || 0) - dt;
    if (!u.goal && u.gt <= 0) {
      u.gt = 1 + Math.random();
      u.goal = pickHouse(u);
      if (u.goal) { let cp = CAP.get(u.goal.key); if (!cp) CAP.set(u.goal.key, cp = { p: [0, 0], n: [0, 0] }); cp.n[u.team]++; }
    }
    if (u.goal) {
      const g = u.goal, cp = CAP.get(g.key), dd = Math.hypot(g.x - u.x, g.z - u.z), reach = g.r + 0.45;
      if (OWN.get(g.key) === u.team + 1 || !cp) { if (cp) cp.n[u.team]--; u.goal = null; continue; }   // 已經被隊友佔下了
      u.off = true; u.join = null;
      u.yaw = Math.atan2(g.x - u.x, g.z - u.z);
      if (dd > reach) { const st = Math.min(0.9 * dt, dd - reach); u.x += (g.x - u.x) / dd * st; u.z += (g.z - u.z) / dd * st; u.bob += dt * 10; continue; }
      // 站在房子旁邊：累積佔領進度（多人一起比較快；搶別隊的房子要花兩倍時間）
      cp.p[u.team] += dt;
      cp.p[1 - u.team] = Math.max(0, cp.p[1 - u.team] - dt);
      u.bob += dt * 5;
      if (cp.p[u.team] >= (OWN.get(g.key) ? 5 : 2.5)) {
        OWN.set(g.key, u.team + 1);
        CAP.delete(g.key);
        FLAGS.dirty = true;
        u.goal = null;
      }
      continue;
    }
    if (u.off) {
      // 回到路上：找附近最近的一個路上的點，用走的走過去（不能直接跳過去），到了才開始沿路走
      if (!u.join) {
        let bd = 1e9, bi = -1, bv = 0;
        const gx = Math.floor(u.x / 2), gz = Math.floor(u.z / 2);
        for (let R = 1; R <= 13 && bi < 0; R += 3) for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
          const e = A.grid.get((gx + i) + ',' + (gz + j));
          if (e) for (let k = 0; k < e.length; k += 2) { const q = OV.r[e[k]][2], d = Math.abs(q[e[k + 1] * 2] - u.x) + Math.abs(q[e[k + 1] * 2 + 1] - u.z); if (d < bd) { bd = d; bi = e[k]; bv = e[k + 1]; } }
        }
        if (bi < 0) { u.bob += dt * 3; continue; }           // 附近完全沒有路：原地等
        const q = OV.r[bi][2], n = q.length >> 1;
        u.join = [bi, Math.min(bv, n - 2), q[bv * 2], q[bv * 2 + 1], bv >= n - 1 ? -1 : 1];
      }
      const dd = Math.hypot(u.join[2] - u.x, u.join[3] - u.z);
      if (dd > 0.25) {
        const st = Math.min(0.9 * dt, dd);
        u.yaw = Math.atan2(u.join[2] - u.x, u.join[3] - u.z);
        u.x += (u.join[2] - u.x) / dd * st; u.z += (u.join[3] - u.z) / dd * st;
        u.bob += dt * 10;
        continue;
      }
      u.ri = u.join[0]; u.vi = u.join[4] < 0 ? u.join[1] + 1 : u.join[1]; u.dir = u.join[4]; u.t = 0;
      u.off = false; u.join = null;
    }
    // 沿著路走。走到每個點都重新選方向：有敵人就選離敵人最近的那條，沒有就隨便走
    let move = 0.9 * dt;
    for (let guard = 0; guard < 6 && move > 0; guard++) {
      const q = OV.r[u.ri][2], n = q.length >> 1, b = u.vi + u.dir;
      if (b < 0 || b >= n) { u.dir = -u.dir; u.t = 0; continue; }
      const ax = q[u.vi * 2], az = q[u.vi * 2 + 1], bx = q[b * 2], bz = q[b * 2 + 1], L = Math.hypot(bx - ax, bz - az) || 1e-6;
      u.t += move / L;
      if (u.t < 1) {
        const ux = (bx - ax) / L, uz = (bz - az) / L, sd = u.side;
        u.x = ax + (bx - ax) * u.t - uz * sd; u.z = az + (bz - az) * u.t + ux * sd;
        u.yaw = Math.atan2(ux, uz);
        move = 0;
        break;
      }
      move = (u.t - 1) * L; u.t = 0; u.vi = b;
      const opts = WALKER.nodes.get(q[b * 2] + ',' + q[b * 2 + 1]) || [];
      let best = null, bs = 1e18;
      for (let k = 0; k < opts.length; k += 2) {
        const ri = opts[k], vi = opts[k + 1], q2 = OV.r[ri][2], n2 = q2.length >> 1;
        for (const dir of [-1, 1]) {
          const c = vi + dir;
          if (c < 0 || c >= n2) continue;
          const back = ri === u.ri && dir === -u.dir;
          let sc2 = f ? Math.hypot(q2[c * 2] - f.x, q2[c * 2 + 1] - f.z) : Math.random() * 100;
          sc2 += Math.random() * (f ? 6 : 0) + (back ? 40 : 0);                          // 一點隨機，免得卡在死巷；盡量不要原路折返
          if (sc2 < bs) { bs = sc2; best = [ri, vi, dir]; }
        }
      }
      if (best) { u.ri = best[0]; u.vi = best[1]; u.dir = best[2]; }
    }
    u.bob += dt * 10;
  }
  // 倒下一秒後移除（順便放掉他盯著的房子）
  for (let i = U.length - 1; i >= 0; i--) if (U[i].hp <= 0 && U[i].die > 1) { const g = U[i].goal, cp = g && CAP.get(g.key); if (cp) cp.n[U[i].team]--; U.splice(i, 1); }
  // 補兵：每 8 秒，每隊每 4 棟房子補 1 個人（一次最多 8 個），從自己隨機一棟房子門口出來
  A.spawn = (A.spawn || 0) + dt;
  if (A.spawn >= 8) {
    A.spawn = 0;
    const mine = [[], []];
    for (const [key, team] of OWN) mine[team - 1].push(key);
    A.houses = [mine[0].length, mine[1].length];
    for (let tm = 0; tm < 2; tm++) for (let k = Math.min(8, Math.floor(mine[tm].length / 4)); k > 0 && U.length < A.max; k--) {
      const key = mine[tm][Math.floor(Math.random() * mine[tm].length)], c = key.lastIndexOf(':'), t = tiles.get(key.slice(0, c));
      if (!t || !t.b) continue;
      const cen = tileCentres(t), i = +key.slice(c + 1), a = Math.random() * Math.PI * 2, r = cen[i * 4 + 2] + 0.4;
      U.push({ team: tm, ri: 0, vi: 0, dir: 1, t: 0, x: cen[i * 4] + Math.cos(a) * r, z: cen[i * 4 + 1] + Math.sin(a) * r, y: 0, yaw: 0, hp: 3, cd: Math.random(), foe: null, side: (Math.random() - 0.5) * 0.5, hit: 0, bob: 0, die: 0, off: true });
    }
  }
  flagsUpdate();
  const cnt = armyRender();
  const el = $('armyInfo');
  const hs = A.houses || [0, 0];
  if (el) el.textContent = '紅 ' + cnt[0] + ' 人 ' + hs[0] + ' 屋　藍 ' + cnt[1] + ' 人 ' + hs[1] + ' 屋';
  if (!A.over && A.placed[0] && A.placed[1] && ((cnt[0] === 0 && hs[0] < 4) || (cnt[1] === 0 && hs[1] < 4)) && cnt[0] + cnt[1] > 0) { A.over = true; toast(TEAM_NAME[cnt[0] ? 0 : 1] + '獲勝！還剩 ' + (cnt[0] + cnt[1]) + ' 人'); A.placed = [0, 0]; }
}
function armyRender() {
  const A = ARMY, U = A.units;
  // 畫出來：拉遠時自動放大成棋子，整個戰場的分布才看得到
  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), up = new T.Vector3(0, 1, 0), pos = new T.Vector3(), scl = new T.Vector3(), tc = new T.Color(), s = clamp(view.dist * 0.03, 0.42, 12);
  let n = 0;
  const cnt = [0, 0];
  for (const u of U) {
    if (u.hp > 0) cnt[u.team]++;
    u.y = heightAt(u.x, u.z) + (inWater(u.x, u.z) ? 1.42 : 0);                             // 在水面上表示正在過橋，抬到橋面的高度
    const fall = u.hp <= 0 ? Math.min(1, u.die * 2.5) : 0, hop = u.hp > 0 ? Math.abs(Math.sin(u.bob)) * 0.05 * s : 0;
    q4.setFromAxisAngle(up, u.yaw);
    if (fall) q4.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -fall * 1.5));
    const k = s * (1 - Math.max(0, u.die - 0.6) * 2.4);
    m4.compose(pos.set(u.x, u.y + (0.3 * (1 - fall) + 0.08) * s + hop, u.z), q4, scl.set(k, k, k));
    A.body.setMatrixAt(n, m4);
    A.body.setColorAt(n, tc.copy(TEAM_COL[u.team]).lerp(tc.clone().set(1, 1, 1), u.hit * 0.8));
    m4.compose(pos.set(u.x, u.y + (0.62 * (1 - fall) + 0.1) * s + hop, u.z - fall * 0.3 * s * Math.cos(u.yaw)), q4, scl);
    A.head.setMatrixAt(n, m4);
    n++;
  }
  A.body.count = n; A.head.count = n;
  A.body.instanceMatrix.needsUpdate = true; A.head.instanceMatrix.needsUpdate = true;
  if (A.body.instanceColor) A.body.instanceColor.needsUpdate = true;
  return cnt;
}
function armySetDrop(team) {
  ARMY.drop = ARMY.drop === team ? 0 : team;
  $('dropRed').classList.toggle('on', ARMY.drop === 1);
  $('dropBlue').classList.toggle('on', ARMY.drop === 2);
  canvas.style.cursor = ARMY.drop ? 'crosshair' : '';
}
function armyClick(cx, cy) {
  if (window.TTMAP && window.TTMAP.onClick) { const g0 = screenToGround(cx, cy); if (g0 && window.TTMAP.onClick(g0[0], g0[1])) return; }
  if (!ARMY.drop) return;
  const g = screenToGround(cx, cy);
  if (g) armyDrop(ARMY.drop - 1, g[0], g[1]);
}

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = 0; }, 2600);
}

// ---------------------------------------------------------------- 視角與狀態

const view = { x: 0, z: 0, yaw: 0.5, pitch: 0.8, dist: 140, y: 0 };
const mouse = { drag: 0 };
const keys = new Set();
let MAX_DIST = 2000;
const tiles = new Map();           // key -> { group, rt, names, x, z }
const loading = new Set();
const failed = new Set();          // 載入失敗的區塊不再重試
let tileSet = new Set();
const labels = new Map();          // 路名：key -> [mesh]
const sprites = [];                // 地名與車站
const nightMats = [];              // 夜晚要發光的材質：[material, 發光顏色]
let ovGroup = null, ovFlatMesh = null, ovTerrainMat = null, farLamps = null;
const bakeScene = new T.Scene();
const bakeCam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1000);
bakeCam.up.set(0, 0, -1);

function bake(rt, x0, z0, x1, z1) {
  // 從正上方把 bakeScene 畫進貼圖：畫面上方是北（-z）、右邊是東（+x）
  bakeCam.left = -(x1 - x0) / 2; bakeCam.right = (x1 - x0) / 2; bakeCam.top = (z1 - z0) / 2; bakeCam.bottom = -(z1 - z0) / 2;
  bakeCam.position.set((x0 + x1) / 2, 500, (z0 + z1) / 2);
  bakeCam.lookAt((x0 + x1) / 2, 0, (z0 + z1) / 2);
  bakeCam.updateProjectionMatrix();
  const prev = renderer.getClearColor(new T.Color()), prevA = renderer.getClearAlpha();
  renderer.setRenderTarget(rt);
  renderer.setClearColor(bakeScene.userData.clear, 1);
  renderer.clear();
  renderer.render(bakeScene, bakeCam);
  renderer.setRenderTarget(null);
  renderer.setClearColor(prev, prevA);
}

function makeRT(size) {
  const rt = new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
  rt.texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  return rt;
}

// 反鋸齒烘焙：先畫進一張共用的多重取樣緩衝，再複製到區塊自己的貼圖。
// 多重取樣緩衝很吃記憶體，所以每種尺寸只留一張共用；4096 的就直接畫（那時貼圖已比螢幕細）。
const msaaRTs = new Map();
const blitScene = new T.Scene(), blitCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
blitCam.position.z = 0.5;
// 複製到區塊貼圖時順手「補縫」：分開畫的車道之間常夾著幾公尺寬的人行道色（圓環的內外圈之間、
// 雙向車道中間、路口的小碎塊），看起來坑坑巴巴。這裡把「人行道色、而且相對的兩側幾公尺內都是路面」的像素改成路面色；
// 一般的路緣只有一側是路面，不受影響。uR 是往兩側找多遠（貼圖座標），太小（遠景）時等於不處理。
const blitMat = new T.ShaderMaterial({
  toneMapped: false, depthTest: false, depthWrite: false, fog: false,
  uniforms: { map: { value: null }, uR: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D map; uniform float uR; varying vec2 vUv;
    bool isRoad(vec3 c) { float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); return mx - mn < 0.02 && mx > 0.012 && mx < 0.1; }
    bool isSide(vec3 c) { float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); return mx - mn < 0.035 && mx >= 0.1 && mx < 0.22; }
    void main(){
      vec4 c = texture2D(map, vUv);
      if (uR > 0.0005 && isSide(c.rgb)) {
        for (int a = 0; a < 4; a++) {
          float ang = float(a) * 0.7853982;
          vec2 d = vec2(cos(ang), sin(ang)) * uR;
          vec3 ra = vec3(-1.0), rb = vec3(-1.0);
          for (int k = 1; k <= 5; k++) {
            float t = float(k) / 5.0;
            vec3 p = texture2D(map, vUv + d * t).rgb, q = texture2D(map, vUv - d * t).rgb;
            if (ra.r < 0.0 && isRoad(p)) ra = p;
            if (rb.r < 0.0 && isRoad(q)) rb = q;
          }
          if (ra.r >= 0.0 && rb.r >= 0.0) { c.rgb = min(ra, rb); break; }
        }
      }
      gl_FragColor = c;
    }`,
});
blitScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), blitMat));
function bakeAA(rt, x0, z0, x1, z1) {
  const size = rt.width;
  if (size > 2048) { bake(rt, x0, z0, x1, z1); return; }
  let m = msaaRTs.get(size);
  if (!m) { m = new T.WebGLRenderTarget(size, size, { depthBuffer: false, samples: 4 }); msaaRTs.set(size, m); }
  bake(m, x0, z0, x1, z1);
  blitMat.uniforms.map.value = m.texture;
  blitMat.uniforms.uR.value = 0.34 / Math.abs(x1 - x0);   // 兩側各找 3.4 公尺，所以 7 公尺以內的縫會被補起來
  renderer.setRenderTarget(rt);
  renderer.render(blitScene, blitCam);
  renderer.setRenderTarget(null);
}

// 近景地面：區塊的地面貼圖每個像素約 50 公分，拉近到看得見行人的距離時，路緣會又糊又有鋸齒。
// 所以另外準備一張跟著鏡頭走的貼圖，只涵蓋畫面中央那一小塊（範圍隨縮放收放），
// 拉到最近時每個像素約 1 公分。地面的著色器在這個範圍內改用這張圖，邊緣淡出回原本的貼圖。
const DET = { rt: null, tex: { value: null }, o: { value: new T.Vector2() }, s: { value: 1 }, on: { value: 0 }, cx: 0, cz: 0, sz: 0, dirty: true, last: 0 };
function detailPatch(now) {
  if (quality === 'low' || view.dist > 130) { DET.on.value = 0; return; }
  const size = clamp(view.dist * 3.2, 26, 300);
  const ok = DET.on.value && !DET.dirty && Math.abs(view.x - DET.cx) < DET.sz * 0.16 && Math.abs(view.z - DET.cz) < DET.sz * 0.16 && size > DET.sz * 0.72 && size < DET.sz * 1.35;
  if (ok || now - DET.last < 90) return;
  if (!DET.rt) { DET.rt = makeRT(2048); DET.tex.value = DET.rt.texture; }
  const x0 = view.x - size / 2, z0 = view.z - size / 2, added = [];
  for (const t of tiles.values()) if (t.flat && t.ox < x0 + size && t.ox + TS > x0 && t.oz < z0 + size && t.oz + TS > z0) { bakeScene.add(t.flat); added.push(t.flat); }
  bakeAA(DET.rt, x0, z0, x0 + size, z0 + size);
  for (const f of added) bakeScene.remove(f);
  DET.cx = view.x; DET.cz = view.z; DET.sz = size; DET.dirty = false; DET.last = now;
  DET.o.value.set(x0, z0); DET.s.value = size; DET.on.value = 1;
}

// 區塊的地面貼圖該用多大：越靠近視角中心、拉得越近，解析度越高
function wantRes(cx, cz) {
  const Q = QUALITIES[quality], d = Math.hypot(cx - view.x, cz - view.z);
  const r = view.dist < 130 && d < TS * 0.8 ? Q.near : view.dist < 330 && d < TS * 1.7 ? Q.mid : Q.tex;
  return Math.min(r, MAX_TEX);
}
function bakeTile(t, res) {
  if (t.rt) t.rt.dispose();
  t.rt = makeRT(res);
  if (t.flat) bakeScene.add(t.flat);
  bakeAA(t.rt, t.ox, t.oz, t.ox + TS, t.oz + TS);
  if (t.flat) bakeScene.remove(t.flat);
  if (t.groundMat) { t.groundMat.map = t.rt.texture; t.groundMat.emissiveMap = t.rt.texture; }
}
// 每一幀最多重烤一塊：視角移動後，把離得最近、解析度不對的區塊換成該有的解析度
function retexOne() {
  let best = null, bd = 1e9, bres = 0;
  for (const t of tiles.values()) {
    const res = wantRes(t.x, t.z);
    if (res === t.rt.width) continue;
    const d = Math.hypot(t.x - view.x, t.z - view.z);
    if (d < bd) { bd = d; best = t; bres = res; }
  }
  if (best) bakeTile(best, bres);
}

// 水面：地面貼圖裡的河、湖、海是烘焙進去的顏色，這裡在著色器裡認出水的顏色，
// 加上會動的波紋（擾動法線）、低粗糙度（太陽的反光）、依視角反射天空的顏色，岸邊再加一圈浪花。
// mode：'tex' 從貼圖顏色判斷哪裡是水；'all' 整片都是水（範圍外的大海）
const WATER_REF = col(0.18, 0.43, 0.59);
function withWater(sh, mode) {
  sh.uniforms.uTime = ENV.time;
  sh.uniforms.uWaterRef = { value: WATER_REF };
  sh.uniforms.uSnow = ENV.snow;
  sh.uniforms.uDetTex = DET.tex; sh.uniforms.uDetO = DET.o; sh.uniforms.uDetS = DET.s; sh.uniforms.uDetOn = DET.on;
  cloudUniforms(sh);
  sh.uniforms.uNight = NIGHT;
  sh.uniforms.uSeaRef = { value: DAY.sea };
  sh.uniforms.uHill = { value: col(0.3, 0.52, 0.26) };
  sh.uniforms.uLand = { value: col(0.62, 0.61, 0.56) };
  sh.uniforms.uDensTex = { value: densTex() }; sh.uniforms.uDensO = { value: DENS.o }; sh.uniforms.uDensS = { value: DENS.s };
  sh.uniforms.uFarm = { value: col(0.47, 0.6, 0.32) };
  sh.uniforms.uSkyTop = sky.material.uniforms.top;
  sh.uniforms.uSkyBot = sky.material.uniforms.bottom;
  sh.vertexShader = 'varying vec3 vWaterP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWaterP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform float uTime;\nuniform sampler2D uDetTex;\nuniform vec2 uDetO;\nuniform float uDetS;\nuniform float uDetOn;\nuniform float uSnow;\nuniform float uNight;\nuniform vec3 uSeaRef;\nuniform vec3 uHill;\nuniform vec3 uLand;\nuniform vec3 uFarm;\nuniform sampler2D uDensTex;\nuniform vec2 uDensO;\nuniform vec2 uDensS;\nfloat roadGlow = 0.0;\nuniform vec3 uWaterRef;\nuniform vec3 uSkyTop;\nuniform vec3 uSkyBot;\nvarying vec3 vWaterP;\nfloat waterMask = 0.0;\nvec3 waterN = vec3(0.0, 1.0, 0.0);\n' + NOISE_GLSL + CLOUD_GLSL + `
float waveH(vec2 p) {
  return vN(p * 1.3 + vec2(uTime * 0.32, uTime * 0.18)) * 0.6 + vN(p * 3.4 - vec2(uTime * 0.45, -uTime * 0.3)) * 0.3 + vN(p * 8.0 + vec2(-uTime * 0.6, uTime * 0.7)) * 0.1;
}
` + sh.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      {
        ${mode === 'all' ? '' : `
        // 近景：畫面中央改用高解析度的地面貼圖
        if (uDetOn > 0.5) {
          vec2 duv = (vWaterP.xz - uDetO) / uDetS;
          float edge = min(min(duv.x, duv.y), min(1.0 - duv.x, 1.0 - duv.y));
          if (edge > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uDetTex, vec2(duv.x, 1.0 - duv.y)).rgb, smoothstep(0.0, 0.07, edge));
        }`}
        ${mode === 'all' ? 'waterMask = 1.0;' : 'waterMask = 1.0 - smoothstep(0.035, 0.1, distance(diffuseColor.rgb, uWaterRef));'}
        ${mode === 'all' ? '' : `
        // 海的底色被貼到山坡上的地方（海岸線資料缺了一塊陸地）：有高度的「海」改畫成山坡的綠色
        float seaK = 1.0 - smoothstep(0.01, 0.022, distance(diffuseColor.rgb, uSeaRef));
        if (seaK > 0.0 && vWaterP.y > 0.35) {
          float hk = seaK * smoothstep(0.35, 0.8, vWaterP.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, uHill, hk);
          waterMask *= 1.0 - hk;
        }
        // 水的顏色出現在陡坡上（水域範圍的資料畫過了山頭）：水不可能掛在陡坡上，改畫成山坡
        float wny = dot(vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2]), normalize(vNormal));   // 法線在世界座標的 y（viewMatrix 的第二「欄」才是世界的上方向）
        float steep = (1.0 - smoothstep(0.7, 0.82, wny)) * smoothstep(0.3, 0.6, vWaterP.y) * waterMask;
        if (steep > 0.0) { diffuseColor.rgb = mix(diffuseColor.rgb, uHill, steep); waterMask *= 1.0 - steep; }
        // 沒有土地使用資料的地面（預設的米色），在約 100 公尺以上多半是農地或山林：緩坡畫成農地的淺綠，陡坡與更高處畫成森林（例如佛光山一帶的丘陵）
        float landK = 1.0 - smoothstep(0.015, 0.045, distance(diffuseColor.rgb, uLand));
        if (landK > 0.0) {
          float dens = texture2D(uDensTex, (vWaterP.xz - uDensO) / uDensS).r + (vN(vWaterP.xz * 0.045) - 0.5) * 0.08;  // 每平方公里的建築數 / 8 / 255（加一點雜訊，邊界才不會是直線）
          float rural = 1.0 - smoothstep(0.05, 0.2, dens);                       // 約 100 棟以下是鄉間，400 棟以上是城鎮
          float sl = 1.0 - smoothstep(0.93, 0.99, wny);
          float hi = smoothstep(50.0, 70.0, vWaterP.y);                          // 600 公尺以上的山區一律是山林
          float k = max(max(rural * smoothstep(0.2, 0.8, vWaterP.y), sl * smoothstep(1.0, 3.0, vWaterP.y) * (0.4 + 0.6 * rural)), hi);
          float sl2 = 1.0 - smoothstep(0.972, 0.993, wny);                      // 緩坡也算（丘陵多半是林地、果園）
          vec3 veg = mix(uFarm, uHill, clamp(sl * 1.4 + sl2 * 0.8 + hi + smoothstep(8.0, 30.0, vWaterP.y) * 0.6, 0.0, 1.0)) * (0.92 + 0.16 * vN(vWaterP.xz * 0.35));
          diffuseColor.rgb = mix(diffuseColor.rgb, veg, landK * k);
        }
        // 森林的地面：畫上一團團深淺不一的樹冠紋理，遠處不畫樹的時候山看起來仍然是樹林
        float forest = 1.0 - smoothstep(0.02, 0.06, distance(diffuseColor.rgb, uHill));
        if (forest > 0.0) {
          vec2 fp = vWaterP.xz;
          float fpx = length(fwidth(fp));
          float clump = vN(fp * 0.55) * 0.55 + vN(fp * 1.7 + 9.0) * 0.45;
          float fine = clamp(1.0 - (fpx - 0.25) / 1.2, 0.0, 1.0);
          diffuseColor.rgb *= mix(1.0, 0.66 + 0.62 * mix(0.5, clump, 0.35 + 0.65 * fine), forest);
        }
        // 高山：3,400 公尺以上慢慢變成黃綠色的箭竹草坡，陡的地方露出灰色裸岩（玉山、雪山一帶）
        float alp = smoothstep(340.0, 372.0, vWaterP.y) * (1.0 - waterMask);
        if (alp > 0.0) {
          float rk = smoothstep(0.35, 0.65, 1.0 - wny + 0.3 * vN(vWaterP.xz * 0.9));
          vec3 alpC = mix(vec3(0.36, 0.42, 0.2), vec3(0.4, 0.39, 0.37), rk) * (0.86 + 0.28 * vN(vWaterP.xz * 2.3));
          diffuseColor.rgb = mix(diffuseColor.rgb, alpC, alp);
        }
        // 夜晚的街道：路面（深灰色）被路燈照成暖色，從空中看是一張發亮的路網
        float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        roadGlow = (1.0 - smoothstep(0.008, 0.025, mx - mn)) * (1.0 - smoothstep(0.1, 0.14, mx)) * step(0.012, mx) * uNight;`}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.9, 0.93), uSnow * (1.0 - waterMask) * (0.55 + 0.3 * vN(vWaterP.xz * 0.8)));   // 積雪：水面以外的地面變白，路面透出一點底色
        if (waterMask > 0.01) {
          vec2 p = vWaterP.xz;
          // 波紋小於一個像素時淡掉，拉遠才不會閃
          float px = length(fwidth(p));
          float amp = clamp(1.0 - (px - 0.15) / 0.6, 0.0, 1.0);
          float h0 = waveH(p), e = 0.12;
          vec2 g = vec2(waveH(p + vec2(e, 0.0)) - h0, waveH(p + vec2(0.0, e)) - h0) / e;
          waterN = normalize(vec3(-g.x * 0.22 * amp, 1.0, -g.y * 0.22 * amp));
          // 水色有深有淺，緩慢流動
          float big = vN(p * 0.22 + vec2(uTime * 0.03, 0.0));
          diffuseColor.rgb *= 0.86 + 0.26 * big + (h0 - 0.5) * 0.25 * amp;
          // 岸邊的浪花：水與陸地交界的那一圈
          float shore = smoothstep(0.08, 0.5, waterMask) * (1.0 - smoothstep(0.6, 0.97, waterMask));
          float foam = shore * (0.35 + 0.65 * vN(p * 5.0 + vec2(uTime * 0.5, -uTime * 0.35))) * (0.5 + 0.5 * amp);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.95), foam * 0.6);
        }
      }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.22, waterMask);\n diffuseColor.rgb *= cloudShade(vWaterP);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += roadGlow * vec3(1.0, 0.6, 0.26) * (0.16 + 0.08 * vN(vWaterP.xz * 0.35));')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (waterMask > 0.01) normal = normalize(mix(normal, normalize(mat3(viewMatrix) * waterN), waterMask));')
    .replace('#include <opaque_fragment>', `if (waterMask > 0.01) {
        // 視線越貼近水面，反射的天空越多（菲涅耳效應）；反射方向朝上的部分取天頂色，貼近地平線取天邊色
        vec3 vd = normalize(vViewPosition);
        float fres = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 4.0);
        vec3 r = reflect(-vd, normal);
        float ry = dot(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), r);
        vec3 skyC = mix(uSkyBot, uSkyTop, pow(clamp(ry * 1.6, 0.0, 1.0), 0.7));
        outgoingLight = mix(outgoingLight, skyC * 0.9, waterMask * clamp(0.06 + 0.8 * fres, 0.0, 0.85));
      }
      #include <opaque_fragment>`);
}

function groundMaterial(tex, masked) {
  // 夜晚用同一張貼圖當微弱的自發光，地面才不會全黑
  const m = new T.MeshStandardMaterial({ map: tex, roughness: 1, emissiveMap: tex, emissive: new T.Color(0, 0, 0) });
  if (DARK) m.emissive.setRGB(0.05, 0.055, 0.08);
  m.userData.ground = true;
  m.onBeforeCompile = (sh) => { withWater(sh, 'tex'); if (masked) withMask(sh); };
  m.customProgramCacheKey = () => (masked ? 'ground-masked' : 'ground');
  return m;
}

function applyQuality(q, save) {
  quality = q;
  const Q = QUALITIES[q];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
  sun.castShadow = Q.shadow > 0;
  if (Q.shadow > 0 && sun.shadow.mapSize.x !== Q.shadow) {
    sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  sun.shadow.radius = Q.soft;
  shadowState.ext = -1;
  resize();
  $('quality').value = q;
  if (save) {
    qualityChosen = true;
    try { localStorage.setItem('tt_quality', q); } catch (e) { /* 忽略 */ }
  }
}

// 日夜與天氣一起決定天空、光線、霧與雲的顏色
const GREY_DAY = col(0.62, 0.66, 0.7), GREY_NIGHT = col(0.06, 0.07, 0.09), FOG_DAY = col(0.8, 0.82, 0.84), tmpC = new T.Color();
// 時間（0~24 時）決定太陽的位置與高度，再由太陽高度決定是白天、黃昏還是夜晚。
// 太陽從東邊升起、經過南方的天空、在西邊落下；日出日落固定在 6 點與 18 點。
let HOUR = 13.5, SUN_E = 1, PLAY = false;
const DUSK = { sky: col(0.98, 0.64, 0.4), top: col(0.3, 0.37, 0.62) }, MOON_DIR = new T.Vector3(-0.45, 0.7, 0.55).normalize();
const HAZE_DAY = col(0.56, 0.67, 0.82), tmpD = new T.Color();
function applyEnv() {
  const W = WEATHERS[weather], e = SUN_E;
  const n = 1 - sstep(-0.16, 0.05, e);                  // 夜晚的程度
  const dk = (1 - sstep(0.06, 0.42, e)) * (1 - n);      // 黃昏／清晨的程度（太陽貼近地平線）
  NIGHT.value = n; NIGHT_U.value = n;
  const grey = tmpD.copy(weather === 'fog' ? FOG_DAY : GREY_DAY).lerp(GREY_NIGHT, n).clone();
  scene.background.copy(DAY.sky).lerp(DUSK.sky, dk).lerp(NIGHTC.sky, n).lerp(grey, W.g);
  sky.material.uniforms.top.value.copy(DAY.top).lerp(DUSK.top, dk).lerp(NIGHTC.top, n).lerp(tmpC.copy(grey).multiplyScalar(0.82 - 0.22 * n), W.g);
  sky.material.uniforms.bottom.value.copy(scene.background);
  // 遠景的霧色：晴天偏藍灰，遠山一層層淡進去；黃昏帶暖色，陰天與夜晚就跟天空同色
  const hz = (1 - W.g) * (1 - n);
  scene.fog.color.copy(scene.background).lerp(tmpC.copy(HAZE_DAY).lerp(DUSK.sky, dk * 0.6), 0.55 * hz);
  ENV.haze.value.copy(scene.fog.color);
  hemi.intensity = (1.0 - 0.3 * dk + (0.21 - 1.0) * n) * W.hemi;
  hemi.color.copy(col(0.8, 0.88, 1.0)).lerp(col(0.95, 0.8, 0.72), dk * 0.6).lerp(col(0.35, 0.45, 0.8), n).lerp(tmpC.copy(col(0.86, 0.88, 0.9)).lerp(col(0.4, 0.45, 0.6), n), W.g);
  // 太陽越低越弱、越偏橘；入夜後改成微弱的月光
  sun.intensity = (4.5 * (0.3 + 0.7 * sstep(0.0, 0.32, e)) * (1 - n) + 0.35 * n) * W.sun;
  sun.color.copy(col(1.0, 0.95, 0.86)).lerp(col(1.0, 0.56, 0.26), dk).lerp(col(0.6, 0.72, 1.0), n);
  ENV.cover.value = W.cloud;
  ENV.clear.value = 1 - W.g;
  ENV.fogK = W.fog;
  ENV.csK.value = 0.42 * (1 - W.g) * (1 - n);           // 雲影只在有直射陽光時明顯
  ENV.csSun.value.set(SUN_DIR.x / SUN_DIR.y, SUN_DIR.z / SUN_DIR.y).clampLength(0, 3.5);
  // 雲的顏色：晴天是白的，黃昏染上暖色，越陰越灰；夜晚只剩一點點亮度
  ENV.cloudCol.value.copy(col(1, 1, 1)).lerp(col(1.0, 0.78, 0.62), dk * 0.7).lerp(col(0.1, 0.11, 0.15), n).lerp(tmpC.copy(col(0.5, 0.53, 0.57)).lerp(col(0.05, 0.055, 0.07), n), W.g * 0.85);
  rain.visible = W.rain > 0;
  rain.material.uniforms.uDense.value = W.wind ? 1 : 0.42;
  rain.material.uniforms.uWind.value = W.wind || 0;
  snowfall.visible = !!W.snow;
  ENV.snow.value = W.snow ? 1 : 0;
  rain.material.uniforms.uCol.value.copy(col(0.8, 0.85, 0.92)).lerp(col(0.4, 0.45, 0.55), n);
  // 跨過白天與夜晚的分界時，開關路燈、車燈、地標的燈
  const dark = n > 0.5;
  if (dark !== DARK) {
    DARK = dark;
    scene.traverse((o) => {
      if (o.userData.lamp) o.visible = dark && (o !== farLamps);
      if (o.material && o.material.userData && o.material.userData.ground) o.material.emissive.setRGB(dark ? 0.05 : 0, dark ? 0.055 : 0, dark ? 0.08 : 0);
    });
    for (const [m, c] of nightMats) m.emissive.copy(dark ? c : new T.Color(0, 0, 0));
    $('night').textContent = dark ? '切換為白天' : '切換為夜景';
    $('night').classList.toggle('on', dark);
  }
}
function setTime(h) {
  HOUR = ((h % 24) + 24) % 24;
  const a = Math.PI * (HOUR - 6) / 12, e = Math.sin(a);
  SUN_E = e;
  if (e > -0.1) {
    // 仰角最高約 67 度；貼近地平線時不讓它低於 4 度左右，影子才不會無限長
    const y = clamp(e * 0.92, 0.07, 1), hx = Math.cos(a), hz = 0.5, k = Math.sqrt(1 - y * y) / Math.hypot(hx, hz);
    SUN_DIR.set(hx * k, y, hz * k);
  } else SUN_DIR.copy(MOON_DIR);
  shadowState.dirty = true;
  applyEnv();
  if ($('time')) {
    $('time').value = HOUR;
    const hh = Math.floor(HOUR), mm = Math.floor((HOUR - hh) * 60 + 0.5) % 60;
    $('clock').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }
}
function setWeather(w) {
  if (!WEATHERS[w]) return;
  weather = w;
  applyEnv();
  if ($('weather')) $('weather').value = w;
}
function setNight(on) { setTime(on ? 21 : 13.5); }

// ---------------------------------------------------------------- 後製：環境光遮蔽與泛光
// 場景先畫進一張高動態範圍的貼圖（連同深度），再做兩件事：
// 1. 環境光遮蔽：從深度看出哪些地方被周圍擋住（牆角、巷弄、屋簷下），把那裡壓暗一點，立體感會強很多。
// 2. 泛光：把很亮的地方（夜晚的窗戶、路燈、白天水面的反光、太陽）抽出來模糊後疊回去，形成光暈。
// 最後才做色調對應輸出到畫面。「低」畫質不開，直接畫到畫面上。
const POST = { on: false, w: 0, h: 0, rt: null, ao: null, lv: [], enabled: params.get('post') !== '0' };
const postScene = new T.Scene(), postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postQuad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
postQuad.frustumCulled = false;
postScene.add(postQuad);
const POST_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const postMat = (fs, uniforms, tone) => new T.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: !!tone, fog: false });
const aoMat = postMat(`uniform sampler2D tDepth; uniform mat4 uProjInv; uniform float uProjY; uniform float uAspect; varying vec2 vUv;
  vec3 viewPos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
  void main(){
    float d = texture2D(tDepth, vUv).x;
    if (d >= 0.99995) { gl_FragColor = vec4(1.0); return; }
    vec3 p = viewPos(vUv);
    vec3 n = normalize(cross(dFdx(p), dFdy(p)));
    // 取樣半徑跟著距離放大：近看是屋簷、陽台的尺度，遠看是建築之間的尺度
    float radius = clamp(-p.z * 0.022, 0.1, 5.0);
    float rUv = radius * uProjY / -p.z;
    float ang = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float occ = 0.0;
    for (int i = 0; i < 10; i++) {
      float t = (float(i) + 0.5) / 10.0, a = ang + t * 15.1;
      vec2 o = vec2(cos(a) / uAspect, sin(a)) * rUv * sqrt(t);
      vec3 v = viewPos(vUv + o) - p;
      float l = length(v) + 1e-4;
      occ += max(dot(n, v) / l - 0.1, 0.0) * (1.0 - smoothstep(radius * 0.7, radius * 1.8, l));
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - occ / 10.0 * 2.6, 0.0, 1.0)), 1.0);
  }`, { tDepth: { value: null }, uProjInv: { value: new T.Matrix4() }, uProjY: { value: 1 }, uAspect: { value: 1 } });
const brightMat = postMat(`uniform sampler2D tColor; uniform float uThr; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tColor, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c * max(l - uThr, 0.0) / max(l, 1e-4), vec3(12.0)), 1.0); }`,
  { tColor: { value: null }, uThr: { value: 2.6 } });
const blurMat = postMat(`uniform sampler2D tColor; uniform vec2 uDir; varying vec2 vUv;
  void main(){
    vec3 c = texture2D(tColor, vUv).rgb * 0.227;
    c += (texture2D(tColor, vUv + uDir * 1.385).rgb + texture2D(tColor, vUv - uDir * 1.385).rgb) * 0.316;
    c += (texture2D(tColor, vUv + uDir * 3.231).rgb + texture2D(tColor, vUv - uDir * 3.231).rgb) * 0.0703;
    gl_FragColor = vec4(c, 1.0);
  }`, { tColor: { value: null }, uDir: { value: new T.Vector2() } });
const finalMat = postMat(`uniform sampler2D tColor; uniform sampler2D tAo; uniform sampler2D tB1; uniform sampler2D tB2; uniform sampler2D tB3; uniform vec2 uAoPx; uniform float uAoK; uniform float uBloom; varying vec2 vUv;
  void main(){
    vec3 c = texture2D(tColor, vUv).rgb;
    // 遮蔽值是半解析度算的，取周圍四點平均，把取樣的雜點抹平
    float ao = (texture2D(tAo, vUv + uAoPx * vec2(1.0, 1.0)).r + texture2D(tAo, vUv + uAoPx * vec2(-1.0, 1.0)).r + texture2D(tAo, vUv + uAoPx * vec2(1.0, -1.0)).r + texture2D(tAo, vUv + uAoPx * vec2(-1.0, -1.0)).r) * 0.25;
    c *= mix(1.0, ao, uAoK);
    c += (texture2D(tB1, vUv).rgb * 0.5 + texture2D(tB2, vUv).rgb * 0.32 + texture2D(tB3, vUv).rgb * 0.28) * uBloom;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`, { tColor: { value: null }, tAo: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, uAoPx: { value: new T.Vector2() }, uAoK: { value: 0.85 }, uBloom: { value: 0.4 } }, true);
function postDispose() {
  for (const t of [POST.rt, POST.ao, ...POST.lv]) if (t) t.dispose();
  if (POST.rt && POST.rt.depthTexture) POST.rt.depthTexture.dispose();
  POST.rt = null; POST.ao = null; POST.lv = [];
}
function postSetup() {
  const Q = QUALITIES[quality], size = renderer.getDrawingBufferSize(new T.Vector2());
  // 需要能畫進浮點貼圖；不支援的裝置就不開後製
  POST.on = POST.enabled && Q.post > 0 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  if (!POST.on) { postDispose(); return; }
  if (POST.rt && POST.w === size.x && POST.h === size.y && POST.rt.samples === Q.post) return;
  postDispose();
  POST.w = size.x; POST.h = size.y;
  POST.rt = new T.WebGLRenderTarget(size.x, size.y, { type: T.HalfFloatType, samples: Q.post, depthTexture: new T.DepthTexture(size.x, size.y) });
  const small = (k, type) => new T.WebGLRenderTarget(Math.max(2, size.x >> k), Math.max(2, size.y >> k), { type, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  POST.ao = small(1, T.UnsignedByteType);
  POST.lv = [1, 1, 2, 2, 3, 3].map((k) => small(k, T.HalfFloatType));
}
function postPass(mat, target) {
  postQuad.material = mat;
  renderer.setRenderTarget(target);
  renderer.render(postScene, postCam);
}
function renderFrame() {
  if (!POST.on || !POST.rt) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  renderer.setRenderTarget(POST.rt);
  renderer.render(scene, camera);
  aoMat.uniforms.tDepth.value = POST.rt.depthTexture;
  aoMat.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
  aoMat.uniforms.uProjY.value = camera.projectionMatrix.elements[5] * 0.5;
  aoMat.uniforms.uAspect.value = camera.aspect;
  postPass(aoMat, POST.ao);
  // 泛光：白天只有真的很亮的東西才發光（水面反光、太陽），夜晚門檻放低，窗戶與路燈都有光暈
  const night = NIGHT.value;                            // 0 白天 ~ 1 夜晚，黃昏時介於中間
  brightMat.uniforms.tColor.value = POST.rt.texture;
  brightMat.uniforms.uThr.value = 2.8 + (0.5 - 2.8) * night;
  postPass(brightMat, POST.lv[0]);
  for (let k = 0; k < 3; k++) {
    const a = POST.lv[k * 2], b = POST.lv[k * 2 + 1];
    if (k) { blurMat.uniforms.tColor.value = POST.lv[k * 2 - 2].texture; blurMat.uniforms.uDir.value.set(0, 0); postPass(blurMat, a); }   // 先縮小一級
    blurMat.uniforms.tColor.value = a.texture; blurMat.uniforms.uDir.value.set(1 / a.width, 0); postPass(blurMat, b);
    blurMat.uniforms.tColor.value = b.texture; blurMat.uniforms.uDir.value.set(0, 1 / a.height); postPass(blurMat, a);
  }
  const u = finalMat.uniforms;
  u.tColor.value = POST.rt.texture; u.tAo.value = POST.ao.texture;
  u.tB1.value = POST.lv[0].texture; u.tB2.value = POST.lv[2].texture; u.tB3.value = POST.lv[4].texture;
  u.uAoPx.value.set(1 / POST.ao.width, 1 / POST.ao.height);
  u.uAoK.value = 0.85 - 0.25 * night;
  u.uBloom.value = 0.35 + 0.5 * night;
  postPass(finalMat, null);
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  postSetup();
}

function updateCamera(dt) {
  let mx = 0, mz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyQ')) view.yaw += dt * 1.5;
  if (keys.has('KeyE')) view.yaw -= dt * 1.5;
  const c = Math.cos(view.yaw), s = Math.sin(view.yaw);
  if (mx || mz) {
    const k = view.dist * dt / Math.hypot(mx, mz);
    view.x += (c * mx + s * mz) * k;
    view.z += (-s * mx + c * mz) * k;
  }
  const b = INDEX.bounds;
  view.x = clamp(view.x, b[0], b[2]);
  view.z = clamp(view.z, b[1], b[3]);
  // 視角中心跟著地面高度走（稍微平滑，翻過山頭時不會跳）
  const gy = heightAt(view.x, view.z);
  view.y = dt > 0 ? view.y + (gy - view.y) * Math.min(1, dt * 8) : gy;
  const cp = Math.cos(view.pitch) * view.dist;
  const vy = view.y + (view.lift || 0);                   // lift：把視線中心抬高（看高樓用）
  camera.position.set(view.x + s * cp, vy + Math.sin(view.pitch) * view.dist, view.z + c * cp);
  const floorY = heightAt(camera.position.x, camera.position.z) + 1.5;   // 鏡頭不鑽進山裡
  if (camera.position.y < floorY) camera.position.y = floorY;
  camera.lookAt(view.x, vy, view.z);
  lmCull();
  // 近遠裁切面與霧跟著縮放調整，才能從一條巷子拉到整個北北基
  const near = clamp(view.dist / 120, 1, 80), far = view.dist * 9 + 3000;
  if (Math.abs(camera.near - near) > near * 0.1 || Math.abs(camera.far - far) > far * 0.1) {
    camera.near = near; camera.far = far;
    camera.updateProjectionMatrix();
  }
  scene.fog.density = 0.19 / Math.max(view.dist, 100) * ENV.fogK;
  // 雲層跟著視角走（雲的花紋用世界座標算，所以不會跟著滑動）；鏡頭穿過雲層時淡出
  const cs = Math.max(3000, view.dist * 6);
  // 雲層高度跟著地面與鏡頭距離：山區盆地（埔里約 450 公尺）或拉遠時，鏡頭才不會跑到雲層上面、隔著雲往下看
  const cy = Math.max(CLOUD_Y, coarseH(view.x, view.z) + 100 + view.dist * 0.75);
  cloudLayer.position.set(view.x, cy, view.z);
  cloudLayer.scale.set(cs, cs, 1);
  cloudLayer.material.uniforms.uFade.value = clamp((Math.abs(camera.position.y - cy) - 8) / 60, 0, 1);
  trafficMat.uniforms.uPx.value = renderer.getPixelRatio();
  if (snowfall.visible) {
    const ss = clamp(view.dist * 1.1, 30, 500);
    snowfall.material.uniforms.uSize.value = ss;
    snowfall.material.uniforms.uCenter.value.set(view.x, view.y - ss * 0.1, view.z);
    snowfall.material.uniforms.uPx.value = 2.2 * renderer.getPixelRatio();
  }
  if (rain.visible) {
    const rs = clamp(view.dist * 1.1, 30, 500);
    rain.material.uniforms.uSize.value = rs;
    rain.material.uniforms.uCenter.value.set(view.x, view.y - rs * 0.1, view.z);
  }
  sky.position.copy(camera.position);
  sky.scale.setScalar(camera.far * 0.9);
  if (sun.castShadow && view.dist < 800) {
    // 陰影涵蓋範圍跟著縮放收放：拉近時範圍小，同一張陰影貼圖就更細、邊緣更平滑
    let ext = 22.5;
    while (ext < view.dist * 1.35 && ext < 460) ext *= 1.5;
    const step = ext / 4, tx = Math.round(view.x / step) * step, tz = Math.round(view.z / step) * step, ty = Math.round(view.y / 20) * 20;
    const now = performance.now();
    if (tx !== shadowState.x || tz !== shadowState.z || ty !== shadowState.y || ext !== shadowState.ext || (shadowState.dirty && now - shadowState.last > 250)) {
      shadowState.x = tx; shadowState.z = tz; shadowState.y = ty; shadowState.ext = ext; shadowState.dirty = false; shadowState.last = now;
      sun.target.position.set(tx, ty, tz);
      sun.position.set(tx + SUN_DIR.x * 600, ty + SUN_DIR.y * 600, tz + SUN_DIR.z * 600);
      const sc = sun.shadow.camera;
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
      sc.updateProjectionMatrix();
      sun.shadow.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------- 總覽層（永遠顯示）

const PT = []; let ptT = 0; const ptMark = (n) => { const t = performance.now(); if (ptT) PT.push(n + ' ' + Math.round(t - ptT)); ptT = t; };   // 啟動各步驟花的時間（console 的 [MAP] 訊息會列出）
function buildOverview() {
  ptMark('');
  ovGroup = new T.Group();
  scene.add(ovGroup);
  const b = INDEX.bounds;
  const hasCoast = OV.land && OV.land.length > 0;
  const SEA = c8(0.2, 0.44, 0.6), LAND = c8(0.62, 0.61, 0.56);
  const bgCol = hasCoast ? DAY.sea : col(0.56, 0.58, 0.55);
  bakeScene.userData.clear = bgCol;

  // 地形粗網格；沒有高度資料時就是一片平地
  if (OV.terrain) {
    const t = OV.terrain;
    TERR = { x0: t.x0, z0: t.z0, step: t.step, cols: t.cols, rows: t.rows, h: Float32Array.from(t.h, (v) => v / 10) };
  } else {
    TERR = { x0: b[0], z0: b[1], step: Math.max(b[2] - b[0], b[3] - b[1]), cols: 2, rows: 2, h: new Float32Array(4) };
  }
  const X0 = TERR.x0, Z0 = TERR.z0, X1 = X0 + (TERR.cols - 1) * TERR.step, Z1 = Z0 + (TERR.rows - 1) * TERR.step;

  // 遮罩貼圖：每個區塊一個像素
  MASK.tx0 = Math.floor(b[0] / TS) - 1; MASK.tz0 = Math.floor(b[1] / TS) - 1;
  MASK.cols = Math.ceil(b[2] / TS) + 1 - MASK.tx0; MASK.rows = Math.ceil(b[3] / TS) + 1 - MASK.tz0;
  MASK.data = new Uint8Array(MASK.cols * MASK.rows);
  MASK.tex = new T.DataTexture(MASK.data, MASK.cols, MASK.rows, T.RedFormat, T.UnsignedByteType);
  MASK.tex.magFilter = MASK.tex.minFilter = T.NearestFilter;
  MASK.tex.needsUpdate = true;
  MASK.origin.set(MASK.tx0 * TS, MASK.tz0 * TS);
  MASK.size.set(MASK.cols * TS, MASK.rows * TS);
  landmarkMat = makeBuildingMaterial(true);

  // 全區的平面圖層：陸地、山林、水域、河流、鐵路、主要道路
  const flat = new Geo(4096);
  if (hasCoast) for (const l of OV.land) polyFill(flat, l, 1, 0, LAND);
  else for (const [x0, z0, x1, z1] of INDEX.rects) polyFill(flat, [x0, z0, x1, z0, x1, z1, x0, z1], 1, 0, LAND);
  for (const g of OV.g) polyFill(flat, g[1], 1, 0, GREEN[g[0]]);
  for (const w of OV.w) polyFill(flat, w, 1, 0, WATER);
  for (const rv of OV.rv) ribbon(flat, smoothLine(rv[1], 1, 6), 1, rv[0], 0, true, WATER);
  for (const rl of OV.rl) if (rl[0] === 0) ribbon(flat, smoothLine(rl[1], 1, 5), 1, 0.5, 0, false, RAIL);
  for (const r of OV.r) ribbon(flat, smoothLine(r[2], 1, ROAD_R[r[0]]), 1, r[1], 0, true, ROAD[r[0]]);
  ovFlatMesh = flat.mesh(bakeMat);
  ptMark('flat');
  if (ovFlatMesh) { ovFlatMesh.frustumCulled = false; bakeScene.add(ovFlatMesh); }

  // 烘焙成一張全區貼圖，貼到粗網格上
  const ovSize = Math.min(Number(params.get('ovtex')) || QUALITIES[quality].ov, MAX_TEX);
  const ovRT = makeRT(ovSize);
  bake(ovRT, X0, Z0, X1, Z1);
  ptMark('bake');
  const cols = TERR.cols, rows = TERR.rows, pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2), idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const o = j * cols + i;
    pos[o * 3] = X0 + i * TERR.step; pos[o * 3 + 1] = TERR.h[o]; pos[o * 3 + 2] = Z0 + j * TERR.step;
    uv[o * 2] = i / (cols - 1); uv[o * 2 + 1] = 1 - j / (rows - 1);
  }
  let k = 0;
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = j * cols + i, c2 = a + cols;
    idx[k++] = a; idx[k++] = c2; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = c2; idx[k++] = c2 + 1;
  }
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.BufferAttribute(pos, 3));
  tg.setAttribute('uv', new T.BufferAttribute(uv, 2));
  tg.setIndex(new T.BufferAttribute(idx, 1));
  tg.computeVertexNormals();
  ovTerrainMat = groundMaterial(ovRT.texture, true);
  const terrain = new T.Mesh(tg, ovTerrainMat);
  terrain.receiveShadow = true;
  ovGroup.add(terrain);
  ptMark('terrain');
  // 範圍外一大片底色
  const outerMat = new T.MeshStandardMaterial({ color: bgCol, roughness: hasCoast ? 0.4 : 1 });
  if (hasCoast) { outerMat.onBeforeCompile = (sh) => withWater(sh, 'all'); outerMat.customProgramCacheKey = () => 'sea'; }
  const outer = new T.Mesh(new T.PlaneGeometry(1, 1), outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.scale.set((b[2] - b[0]) * 8 + 30000, (b[3] - b[1]) * 8 + 30000, 1);
  outer.position.set((b[0] + b[2]) / 2, -0.3, (b[1] + b[3]) / 2);
  ovGroup.add(outer);

  // 主要道路與鐵路另外畫一層一像素寬的線：拉到很遠、路面小於一個像素時仍看得到路網
  const linePos = [], lineCol = [], lampPos = [];
  const addLine = (p, c) => {
    for (let i = 0; i + 3 < p.length; i += 2) {
      linePos.push(p[i], coarseH(p[i], p[i + 1]) + 0.5, p[i + 1], p[i + 2], coarseH(p[i + 2], p[i + 3]) + 0.5, p[i + 3]);
      lineCol.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
  };
  const RAIL_LINE = col(0.45, 0.2, 0.2), ROAD_LINE = [col(0.2, 0.2, 0.22), col(0.32, 0.32, 0.34)];
  const dk = new Geo(1024), pillars = [];
  for (const rl of OV.rl) {
    if (rl[0] > 0) deck(dk, smoothLine(rl[1], 1, 5), 1, 0.9, rl[0], 0.16, pillars, coarseH, 0, 0, RAIL);
    addLine(rl[1], RAIL_LINE);
  }
  for (const r of OV.r) {
    addLine(r[2], ROAD_LINE[r[0]]);
    // 遠景的路燈：沿主要道路每 80 公尺一顆
    let acc = 0;
    const p = r[2];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz);
      while (acc < L) { const x = p[i] + dx * acc / L, z = p[i + 1] + dz * acc / L; lampPos.push(x, coarseH(x, z) + 0.8, z); acc += 8; }
      acc -= L;
    }
  }
  const lg = new T.BufferGeometry();
  lg.setAttribute('position', new T.Float32BufferAttribute(linePos, 3));
  lg.setAttribute('color', new T.Float32BufferAttribute(lineCol, 3));
  const lines = new T.LineSegments(lg, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8 }));
  lines.frustumCulled = false;
  ovGroup.add(lines);
  ovGroup.userData.lines = lines;
  farLamps = lampPoints(lampPos, lampFarMat);
  ptMark('lines');
  farLamps.frustumCulled = false;
  farLamps.visible = false;
  ovGroup.add(farLamps);
  const dm = dk.mesh(deckMat);
  if (dm) { dm.castShadow = true; dm.receiveShadow = true; ovGroup.add(dm); }
  addPillars(ovGroup, pillars);
  // 地標（高樓與大型建築）永遠顯示，遠看才有天際線；已載入細節的區塊由遮罩挖掉避免重複
  const lm = new Geo(4096, true);
  for (const m of OV.lm) if (!isBridgeTower(m[2][0], m[2][1])) addBuilding(lm, m[0], m[1], m[2], 1, 0, 0, coarseH);
  const lmesh = lm.mesh(landmarkMat);
  if (lmesh) { lmesh.castShadow = true; lmesh.receiveShadow = true; ovGroup.add(lmesh); }
  DECK_OX = 0; DECK_OZ = 0;
  if (IS_NORTH && tileSet.has('-19_-20')) { try { addDanjiangBridge(); } catch (e) { console.warn('[MAP] danjiang bridge failed: ' + e.message); } }
  ptMark('preSites'); try { addSites(); } catch (e) { console.warn('[MAP] sites failed: ' + e.message); }
  try { addWind(); } catch (e) { console.warn('[MAP] wind failed: ' + e.message); }
  ptMark('sites+wind');
  if (IS_NORTH) {
    try { addPalaces(); } catch (e) { console.warn('[MAP] palaces failed: ' + e.message); }
    try { addBridges(); } catch (e) { console.warn('[MAP] bridges failed: ' + e.message); }
  }
  ptMark('beforeLM');
  for (const sp of OV.sp || []) { try { addSpecial(sp[0], sp[1], sp[2]); } catch (e) { console.warn('[MAP] landmark ' + sp[0] + ' failed: ' + e.message); } }
  // 地名標籤：中文介面不顯示只有英文名的店家；跟地標標籤重複的（例如「第一航廈」與「桃園機場第一航廈」）也不顯示
  const sites = (window.TT_LM_SITES || []).filter((S) => (S.region || 'north') === DATA);
  const isEn = window.TT_LANG === 'en';
  for (const p of OV.pl) {
    if (!isEn && !/[\u3400-\u9fff]/.test(p[0])) continue;
    if (/[^鄉]里$/.test(p[0]) && p[0].length <= 4) continue;   // 「XX里」是很小的行政單位，滿地都是，不顯示
    if (sites.some((S) => Math.hypot(S.x - p[1], S.z - p[2]) < 4 && (S.name.includes(p[0]) || p[0].includes(S.name)))) continue;
    addSprite(p[0], p[1], p[2], 'place', p[3]);
  }
  for (const s of OV.st) addSprite(s[0], s[1], s[2], s[3] ? 'subway' : 'rail', 0);
  ptMark('labels');
}

function addPillars(group, pillars) {
  const n = pillars.length / 4;
  if (!n) return;
  const im = new T.InstancedMesh(pillarGeo, pillarMat, n), m4 = new T.Matrix4();
  for (let i = 0; i < n; i++) {
    const h = pillars[i * 4 + 3];
    m4.makeScale(1, h, 1).setPosition(pillars[i * 4], pillars[i * 4 + 1] + h * 0.5, pillars[i * 4 + 2]);
    im.setMatrixAt(i, m4);
  }
  im.castShadow = true;
  group.add(im);
}

function addSprite(name, x, z, kind, rank) {
  const fill = kind === 'place' ? '#ffffff' : kind === 'subway' ? '#bfe2ff' : '#ffe9a8';
  const { tex, aspect } = textCanvas(name, 44, fill);
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, fog: false, transparent: true }));
  sp.position.set(x, 0, z);
  sp.renderOrder = 30;
  sp.userData = { kind, rank, aspect, ground: coarseH(x, z) };
  scene.add(sp);
  sprites.push(sp);
}

function updateSprites() {
  const d = view.dist;
  for (const sp of sprites) {
    const u = sp.userData;
    let vis, h;
    if (u.kind === 'place') {
      // 層級越低的地名，要拉越近才出現
      vis = u.rank === 0 || (u.rank === 1 && d < 5000 && d > 120) || (u.rank === 2 && d < 1500) || (u.rank === 3 && d < 500);
      h = d * (u.rank <= 1 ? 0.034 : 0.026);
    } else {
      vis = d < 1300;
      h = d * 0.024;
    }
    sp.visible = vis;
    if (vis) { sp.scale.set(h * u.aspect, h, 1); sp.position.y = u.ground + h * 0.9; }
  }
}

// ---------------------------------------------------------------- 地標專屬造型

// 由建築輪廓求出方位與長寬：以最長邊的方向為長軸
function footprintBox(p) {
  const n = p.length >> 1;
  let cx = 0, cz = 0, best = 0, ax = 1, az = 0;
  for (let i = 0; i < n; i++) {
    cx += p[i * 2]; cz += p[i * 2 + 1];
    const j = (i + 1) % n, dx = p[j * 2] - p[i * 2], dz = p[j * 2 + 1] - p[i * 2 + 1], L = Math.hypot(dx, dz);
    if (L > best) { best = L; ax = dx / L; az = dz / L; }
  }
  cx /= n; cz /= n;
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (let i = 0; i < n; i++) {
    const dx = p[i * 2] - cx, dz = p[i * 2 + 1] - cz, u = dx * ax + dz * az, v = -dx * az + dz * ax;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
  return { x: cx + ax * mu - az * mv, z: cz + az * mu + ax * mv, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2, angle: Math.atan2(-az, ax) };
}

function stdMat(r, g, b, opt, glow) {
  const m = new T.MeshStandardMaterial(Object.assign({ color: col(r, g, b), roughness: 0.7 }, opt || {}));
  if (glow) { nightMats.push([m, col(glow[0], glow[1], glow[2])]); if (DARK) m.emissive.copy(col(glow[0], glow[1], glow[2])); }
  return m;
}
function part(group, geom, material, x, y, z) {
  const m = new T.Mesh(geom, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}
// 方錐台：上下兩個正方形（半寬 top、bottom），高 h，底面在 y
function frustum(group, material, bottom, top, h, y, sx, sz) {
  const g = new T.CylinderGeometry(top * Math.SQRT2, bottom * Math.SQRT2, h, 4, 1);
  g.rotateY(Math.PI / 4);
  const m = part(group, g, material, 0, y + h / 2, 0);
  m.scale.set(sx || 1, 1, sz || 1);
  return m;
}

function addSpecial(key, h, p) {
  const fb = footprintBox(p), g = new T.Group();
  g.position.set(fb.x, coarseH(fb.x, fb.z) - 0.05, fb.z);
  g.rotation.y = fb.angle;
  const hu = fb.hu, hv = fb.hv, box = (sx, sy, sz) => new T.BoxGeometry(sx, sy, sz);
  // 細緻版的造型放在 landmarks.js；那邊沒有（或出錯）才用下面的簡易版
  const LMF = window.TT_LM && window.TT_LM[key];
  if (LMF) {
    const cs = Math.cos(fb.angle), sn = Math.sin(fb.angle);
    try {
      LMF({ T, g, hu, hv, h, p, fb, angle: fb.angle, stdMat, rods, toLocal: (wx, wz) => [(wx - fb.x) * cs - (wz - fb.z) * sn, (wx - fb.x) * sn + (wz - fb.z) * cs] });
      lmTrack(g, Math.max(hu, hv, h * 2));
      if (key !== 'wheel') lmZone(fb.x, fb.z, fb.angle, hu * (key === 'cks' ? 1.6 : 1.05) + 0.2, hv * (key === 'cks' ? 1.6 : 1.05) + 0.2);
      ovGroup.add(g);
      return;
    } catch (e) { console.warn('[MAP] landmark ' + key + ' detail failed: ' + e.message); g.clear(); }
  }
  if (key === 't101') {
    // 台北 101：裙樓、漸縮的基座、八節倒梯形的塔身、塔頂與塔尖，總高 508 公尺
    const glass = stdMat(0.3, 0.52, 0.48, { roughness: 0.25, metalness: 0.35 }, [0.1, 0.28, 0.22]);
    const trim = stdMat(0.72, 0.7, 0.55, { roughness: 0.5 }, [0.5, 0.42, 0.2]);
    const podium = stdMat(0.62, 0.66, 0.64, { roughness: 0.6 }, [0.25, 0.2, 0.12]);
    part(g, box(hu * 2, 2.6, hv * 2), podium, 0, 1.3, 0);
    frustum(g, glass, 3.1, 2.5, 9, 0);
    let y = 9;
    for (let i = 0; i < 8; i++) {
      frustum(g, glass, 2.25, 2.72, 3.55, y);
      part(g, box(5.6, 0.15, 5.6), trim, 0, y + 3.62, 0);
      y += 3.7;
    }
    frustum(g, glass, 2.1, 1.9, 2.2, y); y += 2.2;
    frustum(g, glass, 1.5, 1.3, 1.6, y); y += 1.6;
    frustum(g, trim, 0.95, 0.7, 1.4, y); y += 1.4;
    part(g, new T.CylinderGeometry(0.07, 0.28, 50.8 - y, 8), trim, 0, y + (50.8 - y) / 2, 0);
  } else if (key === 'shinkong') {
    // 新光摩天大樓：粉褐色、逐層內縮的塔樓，約 245 公尺
    const wall = stdMat(0.7, 0.52, 0.48, { roughness: 0.6 }, [0.3, 0.2, 0.12]);
    const s = Math.min(hu, hv) * 0.8;
    part(g, box(hu * 2, 2.4, hv * 2), wall, 0, 1.2, 0);
    part(g, box(s * 2, 17.6, s * 2), wall, 0, 2.4 + 8.8, 0);
    part(g, box(s * 1.5, 2.5, s * 1.5), wall, 0, 20 + 1.25, 0);
    part(g, box(s * 0.9, 2.0, s * 0.9), wall, 0, 22.5 + 1.0, 0);
    part(g, new T.CylinderGeometry(0.05, 0.1, 2.5, 6), stdMat(0.8, 0.8, 0.82), 0, 24.5 + 1.25, 0);
  } else if (key === 'cks') {
    // 中正紀念堂：白色台基與堂體、藍色八角攢尖頂，約 76 公尺
    const white = stdMat(0.93, 0.93, 0.9, { roughness: 0.6 }, [0.35, 0.33, 0.28]);
    const blue = stdMat(0.08, 0.17, 0.5, { roughness: 0.45 }, [0.03, 0.06, 0.2]);
    const s = Math.min(hu, hv);
    part(g, box(s * 2, 0.5, s * 2), white, 0, 0.25, 0);
    part(g, box(s * 1.5, 0.5, s * 1.5), white, 0, 0.75, 0);
    part(g, box(s * 0.86, 3.6, s * 0.86), white, 0, 1.0 + 1.8, 0);
    part(g, new T.CylinderGeometry(s * 0.4, s * 0.62, 1.0, 8), blue, 0, 4.6 + 0.5, 0).rotation.y = Math.PI / 8;
    part(g, new T.CylinderGeometry(0.05, s * 0.44, 2.0, 8), blue, 0, 5.6 + 1.0, 0).rotation.y = Math.PI / 8;
  } else if (key === 'grand') {
    // 圓山大飯店：紅色樓身、金黃色歇山頂，約 87 公尺
    const red = stdMat(0.6, 0.1, 0.08, { roughness: 0.65 }, [0.45, 0.12, 0.05]);
    const gold = stdMat(0.85, 0.6, 0.12, { roughness: 0.45 }, [0.35, 0.22, 0.03]);
    part(g, box(hu * 2, 6.6, hv * 2), red, 0, 3.3, 0);
    for (let i = 1; i < 6; i++) part(g, box(hu * 2.04, 0.1, hv * 2.04), gold, 0, i * 1.1, 0);
    frustum(g, gold, 1.12, 0.9, 0.7, 6.6, hu, hv);
    frustum(g, gold, 0.92, 0.25, 1.3, 7.3, hu, hv);
  } else if (key === 'station') {
    // 台北車站：方正的米色站體、橘色大屋頂
    const wall = stdMat(0.76, 0.7, 0.6, { roughness: 0.7 }, [0.3, 0.24, 0.14]);
    const roof = stdMat(0.78, 0.4, 0.14, { roughness: 0.5 }, [0.2, 0.08, 0.02]);
    part(g, box(hu * 2, 3.2, hv * 2), wall, 0, 1.6, 0);
    part(g, box(hu * 2.02, 0.5, hv * 2.02), stdMat(0.12, 0.16, 0.22, { roughness: 0.3 }, [0.5, 0.42, 0.25]), 0, 1.2, 0);
    frustum(g, roof, 1.06, 0.72, 1.3, 3.2, hu, hv);
    frustum(g, roof, 0.6, 0.3, 1.0, 4.5, hu, hv);
  } else if (key === 'dome') {
    // 台北大巨蛋：銀色橢圓穹頂
    const shell = stdMat(0.74, 0.76, 0.8, { roughness: 0.35, metalness: 0.55 }, [0.1, 0.12, 0.16]);
    const s = Math.min(hu, hv);
    part(g, new T.CylinderGeometry(1, 1, 1.4, 40), stdMat(0.6, 0.62, 0.65), 0, 0.7, 0).scale.set(hu * 0.92, 1, hv * 0.92);
    part(g, new T.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), shell, 0, 1.4, 0).scale.set(hu * 0.95, s * 0.5, hv * 0.95);
  } else if (key === 'sys') {
    // 國父紀念館：方形館體、起翹的黃色大屋頂
    const wall = stdMat(0.72, 0.62, 0.48, { roughness: 0.7 }, [0.3, 0.22, 0.1]);
    const roof = stdMat(0.86, 0.62, 0.18, { roughness: 0.45 }, [0.3, 0.18, 0.03]);
    part(g, box(hu * 1.6, 1.8, hv * 1.6), wall, 0, 0.9, 0);
    frustum(g, roof, 1.08, 0.8, 0.7, 1.8, hu, hv);
    frustum(g, roof, 0.8, 0.1, 1.9, 2.5, hu, hv);
  } else if (key === 'wheel') {
    // 美麗華摩天輪：架在商場屋頂上，直徑約 70 公尺
    const steel = stdMat(0.92, 0.92, 0.95, { roughness: 0.4 }, [0.9, 0.35, 0.6]);
    const R = 3.5, base = Math.max(h, 3.0), cy = base + R + 0.5;
    const ring = part(g, new T.TorusGeometry(R, 0.1, 8, 56), steel, 0, cy, 0);
    ring.rotation.y = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, sp = part(g, box(0.05, R * 2, 0.05), steel, 0, cy, 0);
      sp.rotation.x = a;
      if (i >= 6) sp.visible = false;                        // 六根貫穿的輻條就夠了
      const cab = part(g, box(0.3, 0.3, 0.3), stdMat(0.9, 0.3, 0.3, {}, [0.6, 0.15, 0.15]), 0, cy + Math.cos(a) * R, Math.sin(a) * R);
      cab.castShadow = false;
    }
    for (const s of [-1, 1]) { const leg = part(g, box(0.16, R + 0.9, 0.16), steel, s * 0.5, base + (R + 0.9) / 2 - 0.2, 0); leg.rotation.z = -s * 0.12; }
  } else return;
  ovGroup.add(g);
}

// ---------------------------------------------------------------- 區塊

function buildTile(key, d) {
  loading.delete(key);
  if (tiles.has(key) || !wanted.has(key)) return;
  const [tx, tz] = key.split('_').map(Number), sc = 0.01, ox = tx * TS, oz = tz * TS;
  // 高度：資料是整數公尺，轉成場景單位；沒有高度資料就用粗網格取樣
  const h = new Float32Array(NH * NH);
  if (d.h) for (let i = 0; i < h.length; i++) h[i] = d.h[i] / 10;
  else if (TERR) for (let j = 0; j < NH; j++) for (let i = 0; i < NH; i++) h[j * NH + i] = coarseH(ox + i * TS / (NH - 1), oz + j * TS / (NH - 1));
  tileH.set(key, h);
  const hf = (lx, lz) => sampleTile(h, lx, lz);
  const group = new T.Group();
  group.position.set(ox, 0, oz);

  // 1. 平面圖層烘焙成貼圖
  const flat = new Geo(4096);
  for (const g of d.g) polyFill(flat, g[1], sc, 0, GREEN[g[0]]);
  for (const w of d.w) polyFill(flat, w, sc, 0, WATER);
  for (const rv of d.rv) ribbon(flat, smoothLine(rv[1], sc, 1.5), 1, rv[0] * sc, 0, rv[0] * sc >= 0.3, WATER);
  const lines = d.r.map((r) => smoothLine(r[3], sc, ROAD_R[Math.min(r[0], 6)]));   // 每條路修圓後的中心線
  // 路口：找出三個以上方向交會的點，在相鄰兩條路之間的夾角補上一小塊弧形路面，
  // 讓路口的轉角是圓的而不是直角（就像實際路口的人行道圓角）。
  const nodes = new Map();
  d.r.forEach((r) => {
    if (r[2] !== 0 || r[0] > 4) return;
    const p = r[3], n = p.length >> 1;
    for (let i = 0; i < n; i++) {
      const key = p[i * 2] + '|' + p[i * 2 + 1];
      let e = nodes.get(key);
      if (!e) { e = { x: p[i * 2] * sc, z: p[i * 2 + 1] * sc, arms: [] }; nodes.set(key, e); }
      for (const j of [i - 1, i + 1]) {
        if (j < 0 || j >= n) continue;
        const dx = (p[j * 2] - p[i * 2]) * sc, dz = (p[j * 2 + 1] - p[i * 2 + 1]) * sc, L = Math.hypot(dx, dz);
        if (L > 0.01) e.arms.push({ dx: dx / L, dz: dz / L, hw: r[1] * sc * 0.5, k: r[0], ang: Math.atan2(dz, dx), len: L });
      }
    }
  });
  const corners = [];
  for (const e of nodes.values()) {
    if (e.arms.length < 3) continue;
    e.arms.sort((u, v) => u.ang - v.ang);
    for (let i = 0; i < e.arms.length; i++) {
      const A = e.arms[i], B = e.arms[(i + 1) % e.arms.length];
      let phi = B.ang - A.ang;
      if (phi < 0) phi += Math.PI * 2;
      if (phi > 0.5 && phi < 2.6) corners.push([e, A, B, phi]);
    }
  }
  const fillets = (extra, pickCol) => {
    for (const [e, A, B, phi] of corners) {
      const ha = A.hw + extra, hb = B.hw + extra, cosP = Math.cos(phi), sinP = Math.sin(phi);
      const sA = (hb + ha * cosP) / sinP, sB = (ha + hb * cosP) / sinP;      // 兩條路的邊線交點，沿各自方向的距離
      if (sA < 0 || sB < 0) continue;
      const f = Math.min(clamp(Math.min(A.hw, B.hw) * 1.3, 0.25, 0.8), A.len - sA, B.len - sB);
      if (f < 0.1) continue;
      let nx = B.dx - cosP * A.dx, nz = B.dz - cosP * A.dz;
      const L = Math.hypot(nx, nz) || 1;
      const X = e.x + A.dx * sA + nx / L * ha, Z = e.z + A.dz * sA + nz / L * ha;   // 夾角的尖點
      const p1x = X + A.dx * f, p1z = Z + A.dz * f, p2x = X + B.dx * f, p2z = Z + B.dz * f, c = pickCol(A, B);
      const o = flat.v(X, 0, Z, 0, 1, 0, c);
      let prev = flat.v(p1x, 0, p1z, 0, 1, 0, c);
      for (let j = 1; j <= 6; j++) {
        const u = j / 6, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
        const cur = flat.v(w0 * p1x + w1 * X + w2 * p2x, 0, w0 * p1z + w1 * Z + w2 * p2z, 0, 1, 0, c);
        flat.up(o, prev, cur);
        prev = cur;
      }
    }
  };
  d.r.forEach((r, i) => { if (r[2] === 0 && r[0] <= 3) ribbon(flat, lines[i], 1, r[1] * sc + (r[0] <= 2 ? 0.8 : 0.5), 0, true, SIDE); });
  fillets(0.25, () => SIDE);
  // 主要幹道的路面底下先墊一層稍寬的路面色：雙向分開畫的車道之間常有一兩公尺的縫，
  // 不墊的話會露出一條條細長的人行道色尖角，看起來像破圖。寬於三公尺半的分隔島不受影響
  d.r.forEach((r, i) => { if (r[2] === 0 && r[0] <= 2) ribbon(flat, lines[i], 1, r[1] * sc + 0.36, 0, true, ROAD[r[0]]); });
  for (let k = 7; k >= 0; k--) {
    d.r.forEach((r, i) => { if (r[2] === 0 && r[0] === k) ribbon(flat, lines[i], 1, r[1] * sc, 0, k <= 4 || k === 7, ROAD[k]); });
  }
  // 跑道中線（白）與滑行道中線（黃）
  d.r.forEach((r, i) => { if (r[0] === 7 && r[1] * sc >= 1) ribbon(flat, lines[i], 1, r[1] * sc >= 3 ? 0.14 : 0.07, 0, false, r[1] * sc >= 3 ? RWY_MARK : TWY_MARK); });
  fillets(0, (A, B) => ROAD[Math.min(A.k, B.k)]);
  // 平面圖層的網格留著，之後視角靠近時可以用更高的解析度重烤
  const fm = flat.mesh(bakeMat);
  if (fm) { fm.position.set(ox, 0, oz); fm.frustumCulled = false; }
  const entry = { key, group, rt: null, flat: fm, groundMat: null, names: d.n, ox, oz, x: (tx + 0.5) * TS, z: (tz + 0.5) * TS };
  bakeTile(entry, wantRes(entry.x, entry.z));
  const rt = entry.rt;

  // 2. 地形網格：NH x NH 個頂點，四邊各垂下一圈裙邊蓋住與鄰塊之間的縫
  const N = NH, vcount = N * N + N * 4, pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), uv = new Float32Array(vcount * 2);
  const step = TS / (N - 1), idx = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i;
    pos[o * 3] = i * step; pos[o * 3 + 1] = h[o]; pos[o * 3 + 2] = j * step;
    uv[o * 2] = i / (N - 1); uv[o * 2 + 1] = 1 - j / (N - 1);
    const hx = h[j * N + Math.min(i + 1, N - 1)] - h[j * N + Math.max(i - 1, 0)], hz = h[Math.min(j + 1, N - 1) * N + i] - h[Math.max(j - 1, 0) * N + i];
    const nx = -hx / ((Math.min(i + 1, N - 1) - Math.max(i - 1, 0)) * step), nz = -hz / ((Math.min(j + 1, N - 1) - Math.max(j - 1, 0)) * step), L = Math.hypot(nx, 1, nz);
    nor[o * 3] = nx / L; nor[o * 3 + 1] = 1 / L; nor[o * 3 + 2] = nz / L;
  }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const a = j * N + i, c2 = a + N;
    idx.push(a, c2, a + 1, a + 1, c2, c2 + 1);
  }
  let sv = N * N;
  const skirt = (get) => {
    const first = sv;
    for (let k = 0; k < N; k++) {
      const o = get(k);
      pos[sv * 3] = pos[o * 3]; pos[sv * 3 + 1] = pos[o * 3 + 1] - 4; pos[sv * 3 + 2] = pos[o * 3 + 2];
      nor[sv * 3] = nor[o * 3]; nor[sv * 3 + 1] = nor[o * 3 + 1]; nor[sv * 3 + 2] = nor[o * 3 + 2];
      uv[sv * 2] = uv[o * 2]; uv[sv * 2 + 1] = uv[o * 2 + 1];
      if (k > 0) { const a = get(k - 1), b = o, c2 = sv - 1, e = sv; idx.push(a, b, c2, b, e, c2, a, c2, b, b, c2, e); }
      sv++;
    }
    return first;
  };
  skirt((k) => k); skirt((k) => (N - 1) * N + k); skirt((k) => k * N); skirt((k) => k * N + N - 1);
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.BufferAttribute(pos, 3));
  tg.setAttribute('normal', new T.BufferAttribute(nor, 3));
  tg.setAttribute('uv', new T.BufferAttribute(uv, 2));
  tg.setIndex(idx);
  entry.groundMat = groundMaterial(rt.texture);
  const ground = new T.Mesh(tg, entry.groundMat);
  ground.receiveShadow = true;
  ground.castShadow = false;                            // 地形不投影子：否則載入區塊的山坡會比遠景的山暗一截，邊界很明顯
  group.add(ground);

  // 3. 高架道路
  const dk = new Geo(256), pillars = [];
  DECK_OX = ox; DECK_OZ = oz;
  // 接點的離地高：只要有平面道路經過這個點就是 0（高架在這裡落地）；否則取相接各段層數的平均
  const nkey = (x, z) => (x + 30000) * 100000 + (z + 30000), ground0 = new Set(), nodeLev = new Map(), midLev = new Map();
  for (const r of d.r) {
    const q = r[3];
    if (r[2] === 0) { for (let i = 0; i < q.length; i += 2) ground0.add(nkey(q[i], q[i + 1])); continue; }
    for (const k of [nkey(q[0], q[1]), nkey(q[q.length - 2], q[q.length - 1])]) { const e = nodeLev.get(k) || [0, 0]; e[0] += r[2]; e[1]++; nodeLev.set(k, e); }
    // 匝道常常接在另一條高架的中間（不是端點）：記下每條高架中間各點的層數，匝道的端點才知道要接到多高
    for (let i = 2; i < q.length - 2; i += 2) { const k = nkey(q[i], q[i + 1]); midLev.set(k, Math.max(midLev.get(k) || 0, r[2])); }
  }
  const nodeOff = (x, z) => { const k = nkey(x, z); if (ground0.has(k)) return 0; if (midLev.has(k)) return midLev.get(k) * 0.7; const e = nodeLev.get(k); return e[0] / e[1] * 0.7; };
  d.r.forEach((r, i) => {
    if (r[2] <= 0) return;
    const q = r[3];
    deck(dk, lines[i], 1, r[1] * sc, r[2], 0.14, pillars, hf, 0, 0, ROAD[Math.min(r[0], 6)], nodeOff(q[0], q[1]), nodeOff(q[q.length - 2], q[q.length - 1]));
  });
  const dm = dk.mesh(deckMat);
  if (dm) { dm.castShadow = true; dm.receiveShadow = true; group.add(dm); }
  addPillars(group, pillars);

  entry.r = d.r; entry.wa = d.w; entry.rv = d.rv; entry.sc = sc; if (!entry.hf) entry.hf = hf;   // 留給風水模式等功能查附近的道路、水域
  // 4. 建築：離視角遠的區塊先用簡化版（不修圓角、不做倒角、沒有屋頂上的小東西），靠近才換成完整版
  if (d.b.length) {
    entry.b = d.b; entry.hf = hf;
    entry.blk = blockIndex(d.b.map((b) => b[2].map((v) => v * sc)));
    entry.over = roadOverlap(d, sc, ox, oz);
  }

  // 山林：大片的森林範圍只存在遠景資料裡，這裡在區塊內照固定的格點撒樹（位置由座標決定，每次載入都一樣）
  const TL = treeLine(lmClearTrees(FOREST.length ? d.t.concat(forestTrees(ox, oz, entry.blk)) : d.t, ox, oz), hf);
  // 5. 樹：依距離分三級（見 setTreeLod）
  entry.hf2 = hf;
  if (TL.length) { entry.TL = TL; entry.tk = [tx, tz]; setTreeLod(entry, wantTreeLod(entry, 0)); }

  // 6. 路燈（夜晚才顯示）：沿一般道路以上的路每 40 公尺一顆
  const lamps = [];
  for (const r of d.r) {
    if (r[2] !== 0 || r[0] > 3) continue;
    const p = r[3];
    let acc = 2;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i] * sc, az = p[i + 1] * sc, dx = p[i + 2] * sc - ax, dz = p[i + 3] * sc - az, L = Math.hypot(dx, dz);
      while (acc < L) { const x = ax + dx * acc / L, z = az + dz * acc / L; lamps.push(x, hf(x, z) + 0.7, z); acc += 4; }
      acc -= L;
    }
  }
  if (lamps.length) group.add(lampPoints(lamps, lampMat));
  const cars = trafficPoints(d, sc, hf);
  if (cars) group.add(cars);

  scene.add(group);
  tiles.set(key, entry);
  DET.dirty = true;
  FLAGS.dirty = true;
  setMask(tx, tz, 255);
  shadowState.dirty = true;
}

// ---- 樹的遠近分級 ----
// 樹的數量很多（山區一個區塊就有一兩千棵），所以跟建築分開處理，分三級：
//   0 近：每種樹各自的造型加樹幹，會投影子
//   1 中：全部換成同一顆 12 個頂點的小球，沒有樹幹、不投影子（一個區塊只要一次繪製）
//   2 遠：不畫。森林的範圍改由地面貼圖上的樹冠紋理表現（見 withWater 裡的 forest），所以山不會突然變禿
const treeLow = treeGeo((g) => g.small(0, 0, 0, 0.4));
sharedGeo.add(treeLow);
function wantTreeLod(t, cur) {
  const Q = QUALITIES[quality], d = Math.hypot(t.x - view.x, t.z - view.z);
  // 已經在某一級的話，要多走一段才換級，避免在邊界來回切換
  const near = d < Q.treeNear + (cur === 0 ? 40 : 0) && view.dist < 330 + (cur === 0 ? 40 : 0);
  const mid = d < Q.treeMid + (cur <= 1 ? 50 : 0) && view.dist < 700 + (cur <= 1 ? 60 : 0);
  return near ? 0 : mid ? 1 : 2;
}
function setTreeLod(t, lvl) {
  for (const m of t.treeMeshes || []) { t.group.remove(m); m.dispose(); }
  t.treeMeshes = []; t.trunks = null; t.treeLod = lvl;
  const TL = t.TL, nt = TL.length / 3, sc = 0.01, hf = t.hf2;
  if (lvl === 2 || !nt) return;
  // 每棵依位置決定樹種、大小、方向與顏色，所以同一棵每次載入、每次換級都一樣。
  // 行道樹（比較小的那些）大多跟著所在的 80 公尺方格選樹種，同一段路看起來才是同一種樹。
  // 樹種的比重跟著緯度與海拔變：北海岸多木麻黃、黑松；南邊多檳榔、竹子；山上多柳杉、楓香、櫻花。
  const [tx, tz] = t.tk, kind = new Uint8Array(nt), hash = new Uint32Array(nt), cntK = TREES.map(() => 0), wl = treeWeights(t.oz + TS / 2);
  for (let i = 0; i < nt; i++) {
    const tx2 = TL[i * 3], tz2 = TL[i * 3 + 1];
    const hh = (Math.imul(tx2, 73856093) ^ Math.imul(tz2, 19349663)) >>> 0;
    const cell = (Math.imul((tx2 >> 13) + tx * 13 + 7, 83492791) ^ Math.imul((tz2 >> 13) + tz * 13 + 3, 2654435761)) >>> 0;
    hash[i] = hh;
    const hm = hf(tx2 * sc, tz2 * sc) * 10, wild = TL[i * 3 + 2] >= 200;   // 大小 200 以上是森林裡撒的樹
    kind[i] = pickTree(wl, hm, ((TL[i * 3 + 2] < 105 && hh % 10 < 7 ? cell >>> 5 : hh >>> 3) % 10007) / 10007, wild);
    cntK[kind[i]]++;
  }
  t.treeKinds = cntK;
  const low = lvl === 1;
  const meshes = low ? null : cntK.map((c, k) => (c ? new T.InstancedMesh(TREES[k].geo, treeMat, c) : null)), at = TREES.map(() => 0);
  const balls = low ? new T.InstancedMesh(treeLow, treeMat, nt) : null;
  const trunks = low ? null : new T.InstancedMesh(treeTrunk, trunkMat, nt), m4 = new T.Matrix4(), rot = new T.Matrix4(), tc = new T.Color();
  for (let i = 0; i < nt; i++) {
    const hh = hash[i], k = kind[i], tr = TREES[k];
    const x = TL[i * 3] * sc, z = TL[i * 3 + 1] * sc, s = TL[i * 3 + 2] * sc * (0.88 + ((hh >>> 8) % 100) / 400), y = hf(x, z);
    // 森林裡大多數的樹用一般的綠色，只有少數保留該樹種的花色或紅葉
    const wild = TL[i * 3 + 2] >= 200 && (hh >>> 6) % 10 < 8;
    tc.copy(wild ? WILD[(hh >>> 20) % WILD.length] : tr.cols[(hh >>> 20) % tr.cols.length]).multiplyScalar(0.9 + ((hh >>> 24) % 100) / 500);
    if (low) {
      m4.makeScale(s, s * 1.15, s).setPosition(x, y + 0.5 * s, z);
      balls.setMatrixAt(i, m4);
      balls.setColorAt(i, tc);
      continue;
    }
    m4.makeScale(s, s * (0.92 + ((hh >>> 16) % 100) / 500), s);
    rot.makeRotationY(((hh >>> 4) % 628) / 100);
    m4.premultiply(rot).setPosition(x, y + tr.cy * s, z);
    meshes[k].setMatrixAt(at[k], m4);
    meshes[k].setColorAt(at[k]++, tc);
    m4.makeScale(s * tr.tr, s * tr.th / 0.4, s * tr.tr).setPosition(x, y + tr.th * s / 2, z);
    trunks.setMatrixAt(i, m4);
  }
  if (low) { balls.receiveShadow = true; t.treeMeshes.push(balls); }
  else {
    for (const m of meshes) if (m) { m.castShadow = true; m.receiveShadow = true; t.treeMeshes.push(m); }
    t.treeMeshes.push(trunks);
    t.trunks = trunks;                                  // 稍遠就看不到樹幹，先不畫
  }
  for (const m of t.treeMeshes) t.group.add(m);
  shadowState.dirty = true;
}
// 每一幀最多換一塊，離視角近的優先
function treeStep() {
  let best = null, bd = 1e9, bl = 0;
  for (const t of tiles.values()) {
    if (!t.TL) continue;
    const want = wantTreeLod(t, t.treeLod);
    if (want === t.treeLod) continue;
    const d = Math.hypot(t.x - view.x, t.z - view.z);
    if (d < bd) { bd = d; best = t; bl = want; }
  }
  if (!best) return false;
  setTreeLod(best, bl);
  return true;
}

// 建築網格的精細度：完整版的頂點數大約是簡化版的兩倍多，所以只給看得出差別的距離用
function wantFull(t, slack) {
  const Q = QUALITIES[quality];
  return view.dist < 460 + (slack || 0) && Math.hypot(t.x - view.x, t.z - view.z) < Q.full + (slack || 0);
}
// 建立建築網格是最花時間的工作（密集市區一個區塊要一兩百毫秒）。
// 為了不讓畫面卡住，這些工作寫成「做一小段就交還控制權」的形式，每一幀只做幾毫秒（見 runJob）。
let job = null;
function runJob(budget) {
  const t0 = performance.now();
  while (job) {
    if (job.next().done) { job = null; break; }
    if (performance.now() - t0 > budget) break;
  }
}
function* buildingsJob(t, simple) {
  const bg = new Geo(t.b.length * (simple ? 40 : 90), true), ctx = { self: 0, blocked: t.blk, simple };
  for (let i = 0; i < t.b.length; i++) {
    const b = t.b[i];
    if (!isBridgeTower(t.ox + b[2][0] * 0.01, t.oz + b[2][1] * 0.01)) { ctx.self = i; ctx.over = t.over[i]; addBuilding(bg, b[0] * 0.01, b[1], b[2], 0.01, 0, 0, t.hf, ctx); }
    if ((i & 15) === 15) { yield; if (tiles.get(t.key) !== t) return; }   // 區塊在途中被卸載就放棄
  }
  // 新的網格做好才換掉舊的，中間不會有空窗
  if (t.bm) { t.group.remove(t.bm); t.bm.geometry.dispose(); }
  const bm = bg.mesh(buildingMat);
  if (bm) { bm.castShadow = true; bm.receiveShadow = true; t.group.add(bm); }
  t.bm = bm; t.simple = simple;
  shadowState.dirty = true;
}
// 挑下一件建築的工作：還沒有建築的區塊最優先，再來是靠近的升級成完整版，最後才是走遠的降級
function nextBuildingsJob() {
  let best = null, bd = 1e9, mode = 0, rank = 0;
  for (const t of tiles.values()) {
    if (!t.b) continue;
    const d = Math.hypot(t.x - view.x, t.z - view.z);
    let r = 0, m = false;
    if (t.simple === undefined) { r = 3; m = !wantFull(t); }
    else if (t.simple && wantFull(t)) { r = 2; m = false; }
    else if (!t.simple && !wantFull(t, 70)) { r = 1; m = true; }
    if (r > rank || (r === rank && r && d < bd)) { rank = r; bd = d; best = t; mode = m; }
  }
  return best ? buildingsJob(best, mode) : null;
}

// 立體的陽台、雨遮只給離視角近的區塊：拉近時補上，拉遠或走遠就拿掉
function* detailJob(t) {
  const det = new Geo(8192, true), ctx = { self: 0, blocked: t.blk, det, OX: t.ox, OZ: t.oz };
  for (let i = 0; i < t.b.length; i++) {
    const b = t.b[i];
    if (!isBridgeTower(t.ox + b[2][0] * 0.01, t.oz + b[2][1] * 0.01)) { ctx.self = i; ctx.over = t.over[i]; addBuilding(null, b[0] * 0.01, b[1], b[2], 0.01, 0, 0, t.hf, ctx); }
    if ((i & 15) === 15) { yield; if (tiles.get(t.key) !== t) return; }
  }
  const m = det.mesh(buildingMat);
  if (m) { m.receiveShadow = true; t.group.add(m); }
  t.det = m || true;
  t.detVerts = det.n;
}
function nextDetailJob() {
  const Q = QUALITIES[quality], on = Q.det > 0 && view.dist < 210;
  let best = null, bd = 1e9;
  for (const t of tiles.values()) {
    const d = Math.hypot(t.x - view.x, t.z - view.z);
    if (t.trunks) t.trunks.visible = view.dist < 260 && d < 320;
    if (t.det) {
      if (!Q.det || view.dist > 250 || d > Q.det + 40) {
        if (t.det.isMesh) { t.group.remove(t.det); t.det.geometry.dispose(); }
        t.det = null;
      }
    } else if (on && t.b && t.simple === false && d < Q.det && d < bd) { bd = d; best = t; }
  }
  return best ? detailJob(best) : null;
}

function setMask(tx, tz, v) {
  const i = tx - MASK.tx0, j = tz - MASK.tz0;
  if (i < 0 || j < 0 || i >= MASK.cols || j >= MASK.rows) return;
  MASK.data[j * MASK.cols + i] = v;
  MASK.tex.needsUpdate = true;
}

function dropTile(key) {
  const t = tiles.get(key);
  if (!t) return;
  FLAGS.dirty = true;
  t.group.traverse((o) => {
    if (o.geometry && !sharedGeo.has(o.geometry) && o.geometry !== pillarGeo) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.material && o.material.userData && o.material.userData.ground) o.material.dispose();
  });
  t.rt.dispose();
  if (t.flat) t.flat.geometry.dispose();
  scene.remove(t.group);
  tiles.delete(key);
  tileH.delete(key);
  const [tx, tz] = key.split('_').map(Number);
  setMask(tx, tz, 0);
  shadowState.dirty = true;
}

let wanted = new Set();
function updateTiles() {
  const maxTiles = QUALITIES[quality].tiles;
  wanted = new Set();
  if (view.dist < 900) {
    // 細節半徑跟著縮放走；超出上限時取離視角中心最近的那些
    const R = clamp(view.dist * 1.3, 130, 520), cx = Math.floor(view.x / TS), cz = Math.floor(view.z / TS), n = Math.ceil(R / TS) + 1;
    const cand = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const key = (cx + i) + '_' + (cz + j);
      if (!tileSet.has(key) && !isForestTile(key)) continue;
      const d = Math.hypot((cx + i + 0.5) * TS - view.x, (cz + j + 0.5) * TS - view.z);
      if (d < R + TS * 0.7) cand.push([d, key]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const c of cand.slice(0, maxTiles)) wanted.add(c[1]);
  }
  for (const key of [...tiles.keys()]) if (!wanted.has(key)) dropTile(key);
  let slots = 4 - loading.size;
  for (const key of wanted) {
    if (slots <= 0) break;
    if (tiles.has(key) || loading.has(key) || failed.has(key)) continue;
    if (!tileSet.has(key)) { loading.add(key); slots--; arrived.push([key, { r: [], b: [], g: [], w: [], rv: [], t: [], n: [] }]); continue; }   // 純山林：沒有資料檔，直接建立空區塊再撒樹
    loading.add(key);
    slots--;
    loadScript(DATA + '/t/' + key + '.js', (ok) => { if (!ok) { loading.delete(key); failed.add(key); } });
  }
}

function updateLabels() {
  const want = new Set();
  if (view.dist < 320) {
    const cx = Math.floor(view.x / TS), cz = Math.floor(view.z / TS);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = (cx + i) + '_' + (cz + j); if (tiles.has(k)) want.add(k); }
  }
  for (const [k, arr] of labels) {
    if (want.has(k)) continue;
    for (const m of arr) { m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); scene.remove(m); }
    labels.delete(k);
  }
  for (const k of want) {
    if (labels.has(k)) continue;
    const t = tiles.get(k), [tx, tz] = k.split('_').map(Number), arr = [];
    for (const n of t.names) {
      const ax = n[1] * 0.01 + tx * TS, az = n[2] * 0.01 + tz * TS, bx = n[3] * 0.01 + tx * TS, bz = n[4] * 0.01 + tz * TS;
      let dx = bx - ax, dz = bz - az;
      if (dx < 0) { dx = -dx; dz = -dz; }
      const { tex, aspect } = textCanvas(n[0], 56, '#ffffff');
      tex.anisotropy = 8;
      const m = new T.Mesh(new T.PlaneGeometry(1.5 * aspect, 1.5), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
      m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dz, dx));
      m.position.set((ax + bx) / 2, heightAt((ax + bx) / 2, (az + bz) / 2) + 0.3, (az + bz) / 2);
      m.renderOrder = 1;
      scene.add(m);
      arr.push(m);
    }
    labels.set(k, arr);
  }
}

// ---------------------------------------------------------------- 介面與輸入

function jumpTo(name) {
  const q = name.trim();
  if (!q) return;
  const all = OV.st.concat(OV.pl);
  const hit = all.find((s) => s[0] === q) || all.find((s) => s[0].includes(q));
  if (!hit) { $('search').style.outline = '2px solid #ff8d8d'; setTimeout(() => { $('search').style.outline = ''; }, 900); return; }
  view.x = hit[1]; view.z = hit[2]; view.dist = 150;
  view.y = heightAt(view.x, view.z);
}

function buildUi() {
  const dl = $('places');
  for (const s of OV.st.concat(OV.pl)) { const o = document.createElement('option'); o.value = s[0]; dl.appendChild(o); }
  $('search').addEventListener('change', (e) => { jumpTo(e.target.value); e.target.blur(); });
  $('search').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { jumpTo(e.target.value); e.target.blur(); } });
  const qs = $('quality');
  for (const k in QUALITIES) { const o = document.createElement('option'); o.value = k; o.textContent = '畫質：' + QUALITIES[k].label; qs.appendChild(o); }
  qs.addEventListener('change', () => { applyQuality(qs.value, true); qs.blur(); });
  $('dropRed').addEventListener('click', () => { armySetDrop(1); $('dropRed').blur(); });
  $('dropBlue').addEventListener('click', () => { armySetDrop(2); $('dropBlue').blur(); });
  $('armyClear').addEventListener('click', () => { ARMY.units.length = 0; ARMY.placed = [0, 0]; ARMY.over = false; ARMY.houses = [0, 0]; OWN.clear(); CAP.clear(); FLAGS.dirty = true; $('armyClear').blur(); });
  $('walkGo').addEventListener('click', () => { if (WALKER.on) { view.x = WALKER.x + 6; view.z = WALKER.z + 4; view.dist = Math.min(view.dist, 90); } $('walkGo').blur(); });
  $('walkFollow').addEventListener('click', () => { WALKER.follow = !WALKER.follow; $('walkFollow').classList.toggle('on', WALKER.follow); $('walkFollow').textContent = WALKER.follow ? '停止跟隨' : '跟著他'; if (WALKER.follow) view.dist = Math.min(view.dist, 40); $('walkFollow').blur(); });
  $('time').addEventListener('input', () => setTime(parseFloat($('time').value)));
  $('time').addEventListener('change', () => $('time').blur());
  $('play').addEventListener('click', () => { PLAY = !PLAY; $('play').textContent = PLAY ? '❚❚' : '▶'; $('play').classList.toggle('on', PLAY); $('play').blur(); });
  const ws = $('weather');
  for (const k of Object.keys(WEATHERS)) { const o = document.createElement('option'); o.value = k; o.textContent = '天氣：' + WEATHERS[k].label; ws.appendChild(o); }
  ws.addEventListener('change', () => { setWeather(ws.value); ws.blur(); });
  $('night').addEventListener('click', () => { setNight(!DARK); $('night').blur(); });
  // 分區選單：換區就是帶著 ?region= 重新載入（每一區有自己的資料與座標原點）
  const rs = $('region');
  if (rs) {
    rs.innerHTML = REGIONS.map((r) => '<option value="' + r[0] + '"' + (r[0] === DATA ? ' selected' : '') + '>' + r[1] + '</option>').join('');
    rs.addEventListener('change', () => { const u = new URL(location.href); u.searchParams.set('region', rs.value); u.searchParams.delete('data'); location.href = u.toString(); });
    const me = REGIONS.find((r) => r[0] === DATA);
    if (me) { $('title').textContent = me[2]; document.title = window.TT_TR ? window.TT_TR(me[2]) : me[2]; }
  }
  // 101 煙火只有北區有
  if (!IS_NORTH) { const b = $('fwToggle'); if (b) b.style.display = 'none'; }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => { mouse.downX = e.clientX; mouse.downY = e.clientY; mouse.drag = e.button === 0 ? 1 : 2; canvas.classList.add('drag'); e.preventDefault(); if (document.activeElement) document.activeElement.blur(); });
  // 沒有拖動就放開算是「點一下」：放兵模式下在那個位置放下一小隊
  window.addEventListener('mouseup', (e) => { if (mouse.drag === 1 && Math.abs(e.clientX - mouse.downX) + Math.abs(e.clientY - mouse.downY) < 6) armyClick(e.clientX, e.clientY); mouse.drag = 0; canvas.classList.remove('drag'); });
  window.addEventListener('mousemove', (e) => {
    if (mouse.drag === 2) {
      view.yaw -= e.movementX * 0.006;
      view.pitch = clamp(view.pitch + e.movementY * 0.004, 0.12, 1.5);
    } else if (mouse.drag === 1) {
      const k = view.dist * 0.0017, c = Math.cos(view.yaw), s = Math.sin(view.yaw);
      view.x -= (c * e.movementX + s * e.movementY) * k;
      view.z -= (-s * e.movementX + c * e.movementY) * k;
    }
  });
  // 觸控：單指拖曳平移；雙指捏合縮放、扭轉旋轉、兩指一起上下滑調整俯仰
  const touch = { n: 0, x: 0, y: 0, d: 0, a: 0 };
  const readTouch = (e) => {
    const t = e.touches;
    touch.n = t.length;
    if (t.length === 1) { touch.x = t[0].clientX; touch.y = t[0].clientY; }
    else if (t.length >= 2) {
      const dx = t[1].clientX - t[0].clientX, dy = t[1].clientY - t[0].clientY;
      touch.x = (t[0].clientX + t[1].clientX) / 2; touch.y = (t[0].clientY + t[1].clientY) / 2;
      touch.d = Math.hypot(dx, dy) || 1; touch.a = Math.atan2(dy, dx);
    }
  };
  const pan = (mx, my) => {
    const k = view.dist * 0.0017, c = Math.cos(view.yaw), s = Math.sin(view.yaw);
    view.x -= (c * mx + s * my) * k;
    view.z -= (-s * mx + c * my) * k;
  };
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); readTouch(e); if (e.touches.length === 1) { touch.sx = touch.x; touch.sy = touch.y; touch.tap = true; } else touch.tap = false; }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const px = touch.x, py = touch.y, pd = touch.d, pa = touch.a, pn = touch.n;
    readTouch(e);
    if (pn !== touch.n) return;                          // 手指數目剛變，這一次只記位置，避免畫面跳動
    if (touch.n === 1) pan(touch.x - px, touch.y - py);
    else if (touch.n >= 2) {
      view.dist = clamp(view.dist * pd / touch.d, MIN_DIST, MAX_DIST);
      let da = touch.a - pa;
      if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
      view.yaw -= da;
      view.pitch = clamp(view.pitch + (touch.y - py) * 0.005, 0.12, 1.5);
    }
  }, { passive: false });
  const endTouch = (e) => { e.preventDefault(); if (touch.tap && e.touches.length === 0 && Math.abs(touch.x - touch.sx) + Math.abs(touch.y - touch.sy) < 12) armyClick(touch.x, touch.y); touch.tap = false; readTouch(e); };
  canvas.addEventListener('touchend', endTouch, { passive: false });
  canvas.addEventListener('touchcancel', endTouch, { passive: false });
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) $('help').textContent = '單指拖曳：平移　雙指捏合：縮放　雙指扭轉：旋轉　雙指上下滑：俯仰';
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.dist = clamp(view.dist * (e.deltaY > 0 ? 1.12 : 0.89), MIN_DIST, MAX_DIST); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.target === $('search')) return;
    keys.add(e.code);
    if (e.code === 'KeyN' && !e.repeat) setNight(!DARK);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); mouse.drag = 0; });
  window.addEventListener('resize', resize);
}

let fpsNow = 0;
function updateStat() {
  const lat = INDEX.lat0 - view.z / INDEX.kz, lon = INDEX.lon0 + view.x / INDEX.kx;
  $('stat').textContent = `FPS ${fpsNow}　區塊 ${tiles.size}　海拔 ${Math.round(view.y * 10)} 公尺　${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

// ---------------------------------------------------------------- 主迴圈

let tileTimer = 0, labelTimer = 0;
function work() {
  if (arrived.length) { const a = arrived.shift(); buildTile(a[0], a[1]); }
  if (!job) job = nextBuildingsJob() || nextDetailJob();
  if (job) runJob(arrived.length ? 3 : 7);
  else if (!treeStep()) retexOne();
}
function frame(dt) {
  ENV.time.value += dt;
  walkerStep(dt);
  windStep(dt);
  if (window.TTMAP) for (const f of window.TTMAP.onFrame) f(dt);
  armyStep(dt);
  if (PLAY && dt > 0) setTime(HOUR + dt * 0.5);          // 自動播放：48 秒走完一天
  updateCamera(dt);
  tileTimer -= dt;
  if (tileTimer <= 0) { tileTimer = 0.15; updateTiles(); }
  // 每一幀最多建立一個區塊的地面（建築不在這裡做），再花幾毫秒推進建築的工作；都沒事才重烤貼圖
  work();
  labelTimer -= dt;
  if (labelTimer <= 0) { labelTimer = 0.3; updateLabels(); }
  updateSprites();
  if (ovGroup) {
    ovGroup.userData.lines.visible = view.dist > 250;
    if (farLamps) farLamps.visible = DARK && view.dist > 300;
  }
  detailPatch(performance.now());
  renderFrame();
}

let lastT = 0, fpsFrames = 0, fpsTime = 0, slow = 0, warmup = 4;
function loop(now) {
  const raw = (now - lastT) / 1000, dt = Math.min(raw, 0.25);
  lastT = now;
  frame(dt);
  fpsFrames++;
  fpsTime += raw;
  if (fpsTime >= 1) {
    const fps = fpsFrames / fpsTime;
    fpsNow = Math.round(fps);
    fpsFrames = 0;
    fpsTime = 0;
    updateStat();
    if (warmup > 0) warmup--;
    else if (!qualityChosen && !document.hidden && fps < 30 && quality !== 'low' && !loading.size && !arrived.length) {
      if (++slow >= 3) { slow = 0; warmup = 4; applyQuality(quality === 'high' ? 'med' : 'low', false); }
    } else slow = 0;
  }
  requestAnimationFrame(loop);
}

function start() {
  if (!INDEX || !OV) { fail('載入失敗：找不到 ' + DATA + ' 資料夾裡的 index.js 或 overview.js。請先執行 tools/build_tiles.py。'); return; }
  TS = INDEX.ts;
  tileSet = new Set(INDEX.tiles);
  initForest();
  const b = INDEX.bounds;
  MAX_DIST = Math.max(600, Math.max(b[2] - b[0], b[3] - b[1]) * 1.6);
  view.x = INDEX.start[0];
  view.z = INDEX.start[1];
  { const me = REGIONS.find((r) => r[0] === DATA); if (me && me[3]) { view.x = (me[3][0] - INDEX.lon0) * INDEX.kx; view.z = (INDEX.lat0 - me[3][1]) * INDEX.kz; } }
  const t0 = performance.now();
  buildOverview();
  view.y = heightAt(view.x, view.z);
  buildUi(); ptMark('ui');
  applyQuality(quality, false); ptMark('quality');
  try { walkerInit(); armyInit(); } catch (e) { console.warn('[MAP] walker failed: ' + e.message); }
  // 給其他模式（election.js）用的介面：地圖的資料與幾個工具函式
  window.TTMAP = { region: DATA, bounds: INDEX.bounds, T, scene, view, tiles, OV, ARMY, OWN, CAP, FLAGS, TEAM_COL, WALKER, heightAt, tileCentres, screenToGround, toast, inWater, clamp, col, setWeather, getWeather: () => weather, setTime, getHour: () => HOUR, rainU: rain.material.uniforms, drift: ENV.drift, ll: (lon, lat) => [(lon - INDEX.lon0) * INDEX.kx, (INDEX.lat0 - lat) * INDEX.kz], ts: () => TS, onFrame: [], onClick: null };
  if (window.TT_ELECTION) window.TT_ELECTION(window.TTMAP);
  if (window.TT_DISASTER) window.TT_DISASTER(window.TTMAP);
  if (window.TT_FUN) window.TT_FUN(window.TTMAP);
  if (window.TT_FENGSHUI) window.TT_FENGSHUI(window.TTMAP);
  setTime(params.get('night') === '1' ? 21 : parseFloat(params.get('time')) || 13.5);
  setWeather(WEATHERS[params.get('weather')] ? params.get('weather') : 'clear'); ptMark('modes');
  console.log('[MAP] startup ' + PT.join(', '));
  console.log('[MAP] overview built in ' + Math.round(performance.now() - t0) + ' ms, tiles available: ' + tileSet.size + ', terrain: ' + (OV.terrain ? 'yes' : 'no') + ', landmarks: ' + (OV.sp || []).length);
  if (TEST) {
    // 自動測試：不啟動繪圖迴圈，由外部控制
    window.__map = {
      view, tiles, labels, sprites, INDEX, OV, failed, WALKER, walkerStep, ARMY, OWN, armyDrop, armyStep, setNight, setTime, setWeather, ENV, heightAt, TREES,
      render: () => frame(0), LM_TRACK, SITE_GROUPS, info: () => { renderer.info.autoReset = false; renderer.info.reset(); frame(0); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
      work: () => { updateCamera(0); updateTiles(); const t0 = performance.now(); work(); return performance.now() - t0; },
      // 反覆推進直到該載入的區塊都載入並建立完成
      settle: async () => {
        for (let i = 0; i < 600; i++) {
          updateCamera(0);
          updateTiles();
          while (arrived.length) { const a = arrived.shift(); buildTile(a[0], a[1]); }
          let missing = 0;
          for (const k of wanted) if (!tiles.has(k) && !failed.has(k)) missing++;
          if (!missing && !loading.size) break;
          await new Promise((r) => setTimeout(r, 15));
        }
        for (let i = 0; i < 100; i++) retexOne();
        for (let i = 0; i < 400; i++) { job = job || nextBuildingsJob() || nextDetailJob(); if (!job) break; runJob(1e9); }
        for (let i = 0; i < 200 && treeStep(); i++);
        tileTimer = 0; labelTimer = 0;
        DET.dirty = true; DET.last = 0;
        frame(0);
        return tiles.size;
      },
    };
  } else {
    requestAnimationFrame((now) => { lastT = now; requestAnimationFrame(loop); });
  }
}

loadScript(DATA + '/index.js', () => loadScript(DATA + '/overview.js', () => loadScript(DATA + '/extra.js', start)));
})();
