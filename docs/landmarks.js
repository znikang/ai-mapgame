// 地標的專屬造型。map.js 蓋到地標時，會把工具（材質、細桿、座標換算）交給這裡對應的函式。
// 單位：1 = 10 公尺。每個地標在自己的座標裡蓋（原點在輪廓中心的地面，x 是輪廓的長邊方向）。
// 為了不拖慢畫面，同一種材質的零件會合併成一個網格。
(function () {
'use strict';
const T = window.THREE;
if (!T) return;
const L = (a, b, t) => a + (b - a) * t;
const V3 = (x, y, z) => new T.Vector3(x, y, z);
function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- 貼圖（用畫布現畫，不用下載圖檔）
const texCache = {};
function mkTex(c) {
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// 窗格：nx × ny 格窗戶。frame 是窗框（牆）的顏色，glass 是幾種玻璃色，lit 是晚上亮燈的比例
function winTex(key, o) {
  if (texCache[key]) return texCache[key];
  const S = 256, c1 = document.createElement('canvas'), c2 = document.createElement('canvas');
  c1.width = c1.height = c2.width = c2.height = S;
  const g1 = c1.getContext('2d'), g2 = c2.getContext('2d'), r = rng(o.seed || 7);
  g1.fillStyle = o.frame; g1.fillRect(0, 0, S, S);
  g2.fillStyle = o.dark || '#000'; g2.fillRect(0, 0, S, S);
  const cw = S / o.nx, ch = S / o.ny, gx = o.gx == null ? 0.2 : o.gx, gy = o.gy == null ? 0.3 : o.gy;
  for (let j = 0; j < o.ny; j++) for (let i = 0; i < o.nx; i++) {
    const x = i * cw + cw * gx / 2, y = j * ch + ch * gy / 2, w = cw * (1 - gx), h = ch * (1 - gy);
    g1.fillStyle = o.glass[(r() * o.glass.length) | 0]; g1.fillRect(x, y, w, h);
    if (o.sill) { g1.fillStyle = o.sill; g1.fillRect(x, y + h * 0.78, w, h * 0.22); }
    if (r() < (o.lit == null ? 0.3 : o.lit)) { const lc = o.litCols || ['#ffe2a0', '#fff3d6', '#ffd27a']; g2.fillStyle = lc[(r() * lc.length) | 0]; g2.fillRect(x, y, w, h * (o.sill ? 0.78 : 1)); }
  }
  if (o.bandEvery) { g1.fillStyle = o.band || o.frame; for (let j = 0; j < o.ny; j += o.bandEvery) g1.fillRect(0, j * ch - 2, S, 4); }
  return (texCache[key] = { map: mkTex(c1), emis: mkTex(c2) });
}
// 瓦片：一條一條順著屋面往下的瓦壟
function tileTex() {
  if (texCache.tile) return texCache.tile;
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  for (let x = 0; x < S; x++) { const k = 0.5 + 0.5 * Math.cos(x / S * Math.PI * 4), v = Math.round(150 + 105 * Math.pow(k, 0.7)); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x, 0, 1, S); }
  g.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 0; y < S; y += 8) g.fillRect(0, y, S, 1);
  return (texCache.tile = mkTex(c));
}
// 線格：白底細線（巨蛋的板縫、石材分割）
function lineTex(key, nx, ny, base, line, lw) {
  key = 'ln_' + key;
  if (texCache[key]) return texCache[key];
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  g.fillStyle = line;
  for (let i = 0; i < nx; i++) g.fillRect(Math.round(i * S / nx), 0, lw || 2, S);
  for (let j = 0; j < ny; j++) g.fillRect(0, Math.round(j * S / ny), S, lw || 2);
  return (texCache[key] = mkTex(c));
}

// ---------------------------------------------------------------- 組裝工具
function Kit(c) {
  const B = new Map(), R = new Map(), M = new T.Matrix4(), tmp = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const bucket = (mat) => { let b = B.get(mat); if (!b) B.set(mat, b = { p: [], n: [], u: [] }); return b; };
  const K = {
    // 之後加進來的零件都先經過這個位移與旋轉
    at(x, y, z, ry) { M.makeRotationY(ry || 0).setPosition(x || 0, y || 0, z || 0); return K; },
    add(mat, geo, x, y, z, o) {
      o = o || {};
      const g = geo.index ? geo.toNonIndexed() : geo;
      e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
      tmp.compose(V3(x || 0, y || 0, z || 0), q.setFromEuler(e), V3(o.sx || 1, o.sy || 1, o.sz || 1)).premultiply(M);
      g.applyMatrix4(tmp);
      if (!g.attributes.normal || o.flat) g.computeVertexNormals();
      const b = bucket(mat), P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv && g.attributes.uv.array, n = P.length / 3;
      for (let i = 0; i < P.length; i++) { b.p.push(P[i]); b.n.push(N[i]); }
      for (let i = 0; i < n; i++) b.u.push(U ? U[i * 2] : 0, U ? U[i * 2 + 1] : 0);
      g.dispose();
    },
    // 方塊。cell = [寬, 高]：貼圖每重複一次代表多大（不給就不管貼圖座標）
    box(mat, sx, sy, sz, x, y, z, o) {
      const g = new T.BoxGeometry(sx, sy, sz);
      if (o && o.cell) {
        const uv = g.attributes.uv;
        for (let i = 0; i < 24; i++) { const f = i >> 2, w = f < 2 ? sz : sx, h = f < 2 || f > 3 ? sy : sz; uv.setXY(i, uv.getX(i) * w / o.cell[0], uv.getY(i) * h / o.cell[1]); }
      }
      K.add(mat, g, x, y, z, o);
    },
    cyl(mat, rt, rb, h, seg, x, y, z, o) {
      o = o || {};
      const g = new T.CylinderGeometry(rt, rb, h, seg, 1, !!o.open, o.th0 || 0, o.thL || Math.PI * 2);
      if (o.cell) { const uv = g.attributes.uv, n = uv.count; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * Math.PI * (rt + rb) * (o.sx || 1) / o.cell[0], uv.getY(i) * h / o.cell[1]); }
      K.add(mat, g, x, y, z, o);
    },
    lathe(mat, prof, seg, x, y, z, o) {
      o = o || {};
      const g = new T.LatheGeometry(prof.map((p) => new T.Vector2(p[0], p[1])), seg);
      if (o.cell) { const uv = g.attributes.uv, n = uv.count; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * o.cell[0], uv.getY(i) * o.cell[1]); }
      K.add(mat, g, x, y, z, o);
    },
    // 直接給三角形（每三個點一片），自動算平面法線
    tris(mat, P, U) {
      const b = bucket(mat), a = V3(), bb = V3(), cc = V3(), n = V3(), ab = V3();
      for (let i = 0; i < P.length; i += 9) {
        a.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(M); bb.set(P[i + 3], P[i + 4], P[i + 5]).applyMatrix4(M); cc.set(P[i + 6], P[i + 7], P[i + 8]).applyMatrix4(M);
        n.subVectors(cc, a).cross(ab.subVectors(bb, a)).negate().normalize();
        b.p.push(a.x, a.y, a.z, bb.x, bb.y, bb.z, cc.x, cc.y, cc.z);
        b.n.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
        const k = i / 9 * 6;
        for (let j = 0; j < 6; j++) b.u.push(U ? U[k + j] : 0);
      }
    },
    // 把一個平面輪廓（prof：[[x, z]...]，繞一圈）依各層高度與縮放疊起來：levels = [[y, 縮放x, 縮放z]...]
    loft(mat, prof, levels, o) {
      o = o || {};
      const n = prof.length, P = [], U = [], cu = o.cell ? o.cell[0] : 1, cv = o.cell ? o.cell[1] : 1, ox = o.x || 0, oz = o.z || 0;
      const per = [0];
      for (let i = 0; i < n; i++) { const a = prof[i], b2 = prof[(i + 1) % n]; per.push(per[i] + Math.hypot(b2[0] - a[0], b2[1] - a[1])); }
      for (let k = 0; k + 1 < levels.length; k++) {
        const A = levels[k], Bl = levels[k + 1], ax = A[1], az = A[2] == null ? A[1] : A[2], bx = Bl[1], bz = Bl[2] == null ? Bl[1] : Bl[2], sm = (ax + bx) / 2;
        for (let i = 0; i < n; i++) {
          const a = prof[i], b2 = prof[(i + 1) % n];
          const p0 = [ox + a[0] * ax, A[0], oz + a[1] * az], p1 = [ox + b2[0] * ax, A[0], oz + b2[1] * az], p2 = [ox + b2[0] * bx, Bl[0], oz + b2[1] * bz], p3 = [ox + a[0] * bx, Bl[0], oz + a[1] * bz];
          // 法線要朝外：跟「邊的中點往外」同向
          const nx = (p1[1] - p0[1]) * (p3[2] - p0[2]) - (p1[2] - p0[2]) * (p3[1] - p0[1]), nz = (p1[0] - p0[0]) * (p3[1] - p0[1]) - (p1[1] - p0[1]) * (p3[0] - p0[0]);
          const out = nx * (a[0] + b2[0]) + nz * (a[1] + b2[1]) >= 0;
          const u0 = per[i] * sm / cu, u1 = per[i + 1] * sm / cu, v0 = A[0] / cv, v1 = Bl[0] / cv;
          if (out) { P.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3); U.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); } else { P.push(...p0, ...p2, ...p1, ...p0, ...p3, ...p2); U.push(u0, v0, u1, v1, u1, v0, u0, v0, u0, v1, u1, v1); }
        }
      }
      K.tris(mat, P, U);
      if (o.cap !== false) {
        const top = levels[levels.length - 1], sx = top[1], sz = top[2] == null ? top[1] : top[2], pts = prof.map((p) => new T.Vector2(p[0], p[1]));
        const P2 = [];
        for (const f of T.ShapeUtils.triangulateShape(pts, [])) {
          const t = f.map((i) => [ox + prof[i][0] * sx, top[0], oz + prof[i][1] * sz]);
          const up = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) > 0;
          if (up) P2.push(...t[0], ...t[1], ...t[2]); else P2.push(...t[0], ...t[2], ...t[1]);
        }
        K.tris(o.capMat || mat, P2);
      }
    },
    // 曲面：fn(s, t) 回傳 [x, y, z]，hint 是法線大致要朝的方向
    grid(mat, fn, ns, nt, hint, uvFn) {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) { const s = i / ns, t = j / nt, p = fn(s, t); pos.push(p[0], p[1], p[2]); const w = uvFn ? uvFn(s, t) : [t, s]; uv.push(w[0], w[1]); }
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) { const a = i * (nt + 1) + j, b2 = a + 1, c2 = a + nt + 1, d = c2 + 1; idx.push(a, b2, d, a, d, c2); }
      let g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const N = g.attributes.normal.array;
      let d = 0;
      for (let i = 0; i < N.length; i += 3) d += N[i] * hint[0] + N[i + 1] * hint[1] + N[i + 2] * hint[2];
      if (d < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
      K.add(mat, g);
    },
    // 細桿（柱子、欄杆、鋼索）：最後用同一批繪製
    rod(mat, a, b, r) { let l = R.get(mat); if (!l) R.set(mat, l = []); l.push([a.clone().applyMatrix4(M), b.clone().applyMatrix4(M), r]); },
    // 中式屋面：從外圈屋簷（半寬 hu × hv）往上往內收到內圈（半寬 iu × iv），高 h。
    // 屋面是凹的（下緩上陡），四個角往上翹 lift；frontLift 讓正面（+z）屋簷中段掀起來
    skirt(mat, o) {
      const y0 = o.y || 0, p = o.p || 1.6, lift = o.lift || 0, cell = o.cell || 0.22, ns = o.ns || 6, fl = o.frontLift || 0;
      const yy = (s, t, front) => y0 + o.h * Math.pow(s, p) + (1 - s) * (1 - s) * (lift * Math.pow(Math.abs(2 * t - 1), 3) + (front ? fl * Math.exp(-Math.pow((t - 0.5) / 0.17, 2)) : 0));
      const slope = Math.hypot(o.h, Math.max(o.hv - o.iv, o.hu - o.iu));
      for (const sd of [1, -1]) {
        K.grid(mat, (s, t) => [L(L(-o.hu, o.hu, t), L(-o.iu, o.iu, t), s), yy(s, t, sd > 0), sd * L(o.hv, o.iv, s)], ns, o.nt || 12, [0, 1, 0], (s, t) => [t * 2 * L(o.hu, o.iu, s) / cell, s * slope / 0.5]);
        K.grid(mat, (s, t) => [sd * L(o.hu, o.iu, s), yy(s, t, false), L(L(-o.hv, o.hv, t), L(-o.iv, o.iv, t), s)], ns, o.nt || 12, [0, 1, 0], (s, t) => [t * 2 * L(o.hv, o.iv, s) / cell, s * slope / 0.5]);
      }
      // 屋簷的封簷板：沿著屋簷往下一小段
      if (o.fascia) {
        const th = o.fasciaH || 0.05, P = [], N = 12;
        const edge = (ax, az, bx, bz, front) => { for (let j = 0; j < N; j++) { const t0 = j / N, t1 = (j + 1) / N, ya = yy(0, t0, front), yb = yy(0, t1, front), xa = L(ax, bx, t0), za = L(az, bz, t0), xb = L(ax, bx, t1), zb = L(az, bz, t1); P.push(xa, ya, za, xb, yb, zb, xb, yb - th, zb, xa, ya, za, xb, yb - th, zb, xa, ya - th, za, xa, ya, za, xb, yb - th, zb, xb, yb, zb, xa, ya, za, xa, ya - th, za, xb, yb - th, zb); } };
        edge(-o.hu, o.hv, o.hu, o.hv, true); edge(o.hu, -o.hv, -o.hu, -o.hv, false); edge(o.hu, o.hv, o.hu, -o.hv, false); edge(-o.hu, -o.hv, -o.hu, o.hv, false);
        K.tris(o.fascia, P);
        // 屋簷底面（從下面往上看不會是空的）
        const Q = [];
        const und = (ax, az, bx, bz, cx, cz, dx, dz, front) => { for (let j = 0; j < N; j++) { const t0 = j / N, t1 = (j + 1) / N, ya = yy(0, t0, front) - th, yb = yy(0, t1, front) - th; Q.push(L(ax, bx, t0), ya, L(az, bz, t0), L(cx, dx, t1), y0 - th, L(cz, dz, t1), L(ax, bx, t1), yb, L(az, bz, t1), L(ax, bx, t0), ya, L(az, bz, t0), L(cx, dx, t0), y0 - th, L(cz, dz, t0), L(cx, dx, t1), y0 - th, L(cz, dz, t1)); } };
        const k = o.soffit == null ? 0.7 : o.soffit;
        und(-o.hu, o.hv, o.hu, o.hv, -o.hu * k, o.hv * k, o.hu * k, o.hv * k, true); und(o.hu, -o.hv, -o.hu, -o.hv, o.hu * k, -o.hv * k, -o.hu * k, -o.hv * k, false);
        und(o.hu, o.hv, o.hu, -o.hv, o.hu * k, o.hv * k, o.hu * k, -o.hv * k, false); und(-o.hu, -o.hv, -o.hu, o.hv, -o.hu * k, -o.hv * k, -o.hu * k, o.hv * k, false);
        for (let i = 0, n = Q.length; i < n; i += 9) Q.push(Q[i], Q[i + 1], Q[i + 2], Q[i + 6], Q[i + 7], Q[i + 8], Q[i + 3], Q[i + 4], Q[i + 5]);
        K.tris(o.fascia, Q);
      }
      // 四條垂脊：沿著屋角一路上去
      if (o.ridge) for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < ns; i++) {
        const s0 = i / ns, s1 = (i + 1) / ns;
        K.rod(o.ridge, V3(sx * L(o.hu, o.iu, s0), yy(s0, 1, false) + 0.01, sz * L(o.hv, o.iv, s0)), V3(sx * L(o.hu, o.iu, s1), yy(s1, 1, false) + 0.01, sz * L(o.hv, o.iv, s1)), o.ridgeR || 0.035);
      }
    },
    // 人字頂（歇山頂的上半、懸山頂）：屋脊順著 x，兩面坡從 z = ±hv 升到屋脊；兩端的山牆用 wall 材質
    gable(mat, wall, o) {
      const y0 = o.y || 0, p = o.p || 1.5, ov = o.over == null ? 0.12 : o.over, cell = o.cell || 0.22, ns = o.ns || 5;
      const slope = Math.hypot(o.h, o.hv);
      for (const sd of [1, -1]) K.grid(mat, (s, t) => [L(-o.hu - ov, o.hu + ov, t), y0 + o.h * Math.pow(s, p), sd * o.hv * (1 - s)], ns, 2, [0, 1, 0], (s, t) => [t * 2 * (o.hu + ov) / cell, s * slope / 0.5]);
      const P = [];
      for (const sx of [-1, 1]) for (let i = 0; i < ns; i++) {
        const s0 = i / ns, s1 = (i + 1) / ns, x = sx * o.hu, ya = y0 + o.h * Math.pow(s0, p), yb = y0 + o.h * Math.pow(s1, p), za = o.hv * (1 - s0), zb = o.hv * (1 - s1);
        const quad = [x, ya, za, x, yb, zb, x, yb, -zb, x, ya, za, x, yb, -zb, x, ya, -za];
        if (sx < 0) P.push(...quad); else for (let k = 0; k < 18; k += 9) P.push(quad[k], quad[k + 1], quad[k + 2], quad[k + 6], quad[k + 7], quad[k + 8], quad[k + 3], quad[k + 4], quad[k + 5]);
      }
      K.tris(wall, P);
      if (o.ridge) {
        K.box(o.ridge, (o.hu + ov) * 2, o.ridgeH || 0.09, o.ridgeW || 0.1, 0, y0 + o.h + (o.ridgeH || 0.09) / 2 - 0.01, 0);
        for (const sx of [-1, 1]) K.box(o.ridge, 0.1, (o.ridgeH || 0.09) * 2.2, (o.ridgeW || 0.1) * 1.2, sx * (o.hu + ov - 0.05), y0 + o.h + (o.ridgeH || 0.09) * 1.1, 0);   // 兩端翹起的吻
        // 兩側的垂脊壓在屋面邊緣
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < ns; i++) { const s0 = i / ns, s1 = (i + 1) / ns; K.rod(o.ridge, V3(sx * (o.hu + ov), y0 + o.h * Math.pow(s0, p) + 0.01, sz * o.hv * (1 - s0)), V3(sx * (o.hu + ov), y0 + o.h * Math.pow(s1, p) + 0.01, sz * o.hv * (1 - s1)), 0.03); }
      }
    },
    // 一圈欄杆或橫帶（四條邊）
    ring(mat, hu, hv, y, h, th, o) {
      K.box(mat, hu * 2 + th, h, th, 0, y + h / 2, hv, o); K.box(mat, hu * 2 + th, h, th, 0, y + h / 2, -hv, o);
      K.box(mat, th, h, hv * 2 - th, hu, y + h / 2, 0, o); K.box(mat, th, h, hv * 2 - th, -hu, y + h / 2, 0, o);
    },
    // 一圈柱子：四邊各 nu / nv 根
    colonnade(mat, hu, hv, y0, y1, nu, nv, r, sq) {
      const put = (x, z) => { if (sq) K.box(mat, r * 2, y1 - y0, r * 2, x, (y0 + y1) / 2, z); else K.rod(mat, V3(x, y0, z), V3(x, y1, z), r); };
      for (let i = 0; i <= nu; i++) for (const sd of [-1, 1]) put(L(-hu, hu, i / nu), sd * hv);
      for (let i = 1; i < nv; i++) for (const sd of [-1, 1]) put(sd * hu, L(-hv, hv, i / nv));
    },
    // 朝 +z 往下走的階梯：最上面一階貼著 z0，高度 H，共 n 階，每階深 d
    stairs(mat, w, H, n, d, x, y0, z0) { for (let i = 0; i < n; i++) { const hgt = H * (n - i) / n; K.box(mat, w, hgt, d, x, y0 + hgt / 2, z0 + (i + 0.5) * d); } },
    done(group) {
      group = group || c.g;
      for (const [mat, b] of B) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(b.p), 3));
        g.setAttribute('normal', new T.BufferAttribute(new Float32Array(b.n), 3));
        g.setAttribute('uv', new T.BufferAttribute(new Float32Array(b.u), 2));
        const m = new T.Mesh(g, mat);
        m.castShadow = true; m.receiveShadow = true;
        group.add(m);
      }
      for (const [mat, l] of R) c.rods(group, l, mat);
      B.clear(); R.clear();
    },
  };
  return K;
}
// 切角的正方形（半寬 1，ch 是切掉的比例）
const chamfer = (ch) => [[-1 + ch, -1], [1 - ch, -1], [1, -1 + ch], [1, 1 - ch], [1 - ch, 1], [-1 + ch, 1], [-1, 1 - ch], [-1, -1 + ch]];
// 四個角往內凹一格的正方形
const notch = (n) => [[-1 + n, -1], [1 - n, -1], [1 - n, -1 + n], [1, -1 + n], [1, 1 - n], [1 - n, 1 - n], [1 - n, 1], [-1 + n, 1], [-1 + n, 1 - n], [-1, 1 - n], [-1, -1 + n], [-1 + n, -1 + n]];
const SQ = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
// 讓 +z 朝向某個世界座標的點：回傳要轉幾度（90 度的倍數）以及轉完後的半長、半寬
function face(c, wx, wz) {
  const d = c.toLocal(wx, wz);
  const ry = Math.abs(d[1]) >= Math.abs(d[0]) ? (d[1] >= 0 ? 0 : Math.PI) : (d[0] >= 0 ? Math.PI / 2 : -Math.PI / 2);
  const sw = Math.abs(Math.sin(ry)) > 0.5;
  return { ry, hu: sw ? c.hv : c.hu, hv: sw ? c.hu : c.hv };
}
function bbox(p) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } return { x0, x1, z0, z1 }; }
const LIT = [1.0, 0.86, 0.6];

const LM = {};

// ---------------------------------------------------------------- 台北 101
// 總高 508 公尺：裙樓（購物中心）、往上收的基座（到 25 樓）、八節各八層往外張的「斗」、塔頂機房與塔尖。
// 每一節的四面有如意紋飾、四個角有龍首；基座四面各有一枚古錢。塔在街廓的東側，西側是購物中心。
LM.t101 = (c) => {
  const K = Kit(c), bb = bbox(c.p);
  const tw = winTex('t101', { nx: 8, ny: 8, frame: '#b9d9d2', glass: ['#5fa7a0', '#6ab2aa', '#579c96', '#74bab1'], gx: 0.12, gy: 0.26, lit: 0.34, litCols: ['#ffe9b0', '#fff6dc', '#c9ecff'], seed: 3 });
  const pw = winTex('t101p', { nx: 8, ny: 4, frame: '#b9bdb8', glass: ['#3c5560', '#46626c', '#33505a'], gx: 0.3, gy: 0.4, lit: 0.45, seed: 9 });
  const glass = c.stdMat(0.86, 0.98, 0.94, { roughness: 0.25, metalness: 0.2, map: tw.map, emissiveMap: tw.emis }, LIT);
  const trim = c.stdMat(0.78, 0.78, 0.7, { roughness: 0.45, metalness: 0.3 }, [0.5, 0.45, 0.25]);
  const gold = c.stdMat(0.86, 0.7, 0.3, { roughness: 0.4, metalness: 0.4 }, [0.6, 0.45, 0.12]);
  const podium = c.stdMat(0.92, 0.94, 0.92, { roughness: 0.6, map: pw.map, emissiveMap: pw.emis }, LIT);
  const stone = c.stdMat(0.7, 0.72, 0.7, { roughness: 0.7 }, [0.2, 0.18, 0.12]);
  const sky = c.stdMat(0.45, 0.68, 0.72, { roughness: 0.15, metalness: 0.3 }, [0.5, 0.6, 0.55]);
  const dark = c.stdMat(0.08, 0.1, 0.1, { roughness: 0.6 });
  // 裙樓：整個街廓，六層樓高，屋頂有採光罩
  K.box(podium, c.hu * 2, 2.5, c.hv * 2, 0, 1.25, 0, { cell: [2.4, 1.25] });
  K.box(stone, c.hu * 2 + 0.1, 0.14, c.hv * 2 + 0.1, 0, 2.57, 0);
  K.box(stone, c.hu * 2 + 0.06, 0.3, c.hv * 2 + 0.06, 0, 0.15, 0);
  for (let i = 1; i < 5; i++) K.box(stone, c.hu * 2 + 0.05, 0.05, c.hv * 2 + 0.05, 0, i * 0.52, 0);          // 裙樓各層的橫帶
  const t = c.toLocal(bb.x1 - 3.7, bb.z1 - 4.6), m = c.toLocal(bb.x0 + 4.6, (bb.z0 + bb.z1) / 2);
  {
    // 購物中心上面內縮的一層，四周是屋頂花園的矮牆
    const u = c.toLocal(bb.x0 + 5.2, (bb.z0 + bb.z1) / 2);
    K.at(u[0], 2.64, u[1], -c.angle);
    K.box(podium, 8.6, 0.9, 12.2, 0, 0.45, 0, { cell: [2.4, 1.25] });
    K.box(stone, 8.8, 0.1, 12.4, 0, 0.95, 0);
    K.at(0, 0, 0, 0);
    K.ring(stone, c.hu - 0.15, c.hv - 0.15, 2.64, 0.16, 0.08);
    // 塔的南面與東面：挑高的入口門廳與雨遮
    K.at(t[0], 0, t[1], -c.angle);
    for (const a of [0, Math.PI / 2]) {
      const sx = Math.sin(a), cz = Math.cos(a);
      K.box(trim, 3.2, 0.12, 1.5, sx * 3.9, 1.5, cz * 3.9, { ry: a });
      K.box(dark, 2.6, 1.3, 0.2, sx * 3.25, 0.8, cz * 3.25, { ry: a });
      for (const q of [-1.4, 1.4]) K.rod(trim, V3(sx * 4.5 + cz * q, 0.3, cz * 4.5 - sx * q), V3(sx * 4.5 + cz * q, 1.45, cz * 4.5 - sx * q), 0.07);
    }
    K.at(0, 0, 0, 0);
  }
  K.at(m[0], 3.64, m[1], -c.angle);
  K.add(sky, new T.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0, { sx: 2.2, sy: 0.7, sz: 4.2 });
  K.box(stone, 4.8, 0.12, 9, 0, 0.02, 0);
  // 塔
  K.at(t[0], 0, t[1], -c.angle);
  const N = notch(0.11), cell = [2.4, 3.36];
  K.loft(glass, N, [[0, 3.12], [11.3, 2.56]], { cell });
  K.loft(trim, N, [[11.3, 2.62], [11.48, 2.62]]);
  for (let f = 0; f < 4; f++) {                                // 基座四面的古錢（方孔圓錢）
    const a = f * Math.PI / 2, d = 2.7;
    K.cyl(gold, 0.52, 0.52, 0.1, 24, Math.sin(a) * d, 9.5, Math.cos(a) * d, { rx: Math.PI / 2, ry: a });
    K.box(dark, 0.24, 0.24, 0.13, Math.sin(a) * d, 9.5, Math.cos(a) * d, { ry: a });
    K.box(trim, 1.5, 2.2, 0.2, Math.sin(a) * 3.08, 1.3, Math.cos(a) * 3.08, { ry: a });       // 入口門廳
    K.box(dark, 1.1, 1.7, 0.24, Math.sin(a) * 3.08, 1.05, Math.cos(a) * 3.08, { ry: a });
  }
  let y = 11.48;
  for (let i = 0; i < 8; i++) {
    K.loft(glass, N, [[y, 2.2], [y + 3.2, 2.7]], { cell });
    K.loft(trim, N, [[y + 3.2, 2.76], [y + 3.36, 2.76]]);
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI / 2, d = 2.27;
      K.box(trim, 0.62, 0.26, 0.1, Math.sin(a) * d, y + 0.34, Math.cos(a) * d, { ry: a });                 // 如意
      K.cyl(trim, 0.15, 0.15, 0.1, 12, Math.sin(a) * d + Math.cos(a) * 0.36, y + 0.36, Math.cos(a) * d - Math.sin(a) * 0.3, { rx: Math.PI / 2, ry: a });
      K.cyl(trim, 0.15, 0.15, 0.1, 12, Math.sin(a) * d - Math.cos(a) * 0.36, y + 0.36, Math.cos(a) * d + Math.sin(a) * 0.3, { rx: Math.PI / 2, ry: a });
      const b = a + Math.PI / 4, r = 2.5 * Math.SQRT2;
      K.box(trim, 0.34, 0.22, 0.5, Math.sin(b) * r, y + 3.05, Math.cos(b) * r, { ry: b, rx: -0.35 });     // 角上的龍首
    }
    y += 3.36;
  }
  // 塔頂：逐層內縮的機房，再上去是塔尖
  for (const [h, a, b] of [[1.9, 2.08, 1.92], [1.4, 1.6, 1.48], [1.2, 1.2, 1.08], [1.1, 0.84, 0.74]]) {
    K.loft(glass, N, [[y, a], [y + h, b]], { cell });
    K.loft(trim, N, [[y + h, b * 1.04], [y + h + 0.1, b * 1.04]]);
    y += h + 0.1;
  }
  K.cyl(trim, 0.34, 0.5, 1.0, 12, 0, y + 0.5, 0); y += 1.0;
  K.cyl(trim, 0.2, 0.3, 1.8, 12, 0, y + 0.9, 0);
  for (let i = 0; i < 4; i++) K.cyl(trim, 0.36 - i * 0.03, 0.36 - i * 0.03, 0.08, 12, 0, y + 0.2 + i * 0.45, 0);
  y += 1.8;
  K.cyl(trim, 0.03, 0.15, 50.8 - y, 8, 0, y + (50.8 - y) / 2, 0);
  K.done();
};

// ---------------------------------------------------------------- 新光摩天大樓
// 約 245 公尺。粉褐色的塔樓在北側面對車站，後面是較矮的百貨；塔頂逐層內縮，最上面是一座小屋頂與天線。
LM.shinkong = (c) => {
  const K = Kit(c), bb = bbox(c.p);
  const tw = winTex('sk', { nx: 8, ny: 8, frame: '#d9b4a6', glass: ['#3e4a5c', '#465366', '#374354'], gx: 0.52, gy: 0.22, lit: 0.3, seed: 21 });
  const pw = winTex('skp', { nx: 6, ny: 4, frame: '#d2b3a6', glass: ['#57606c', '#c9ad9f', '#cdb1a3', '#4c5560'], gx: 0.25, gy: 0.35, lit: 0.5, seed: 5 });
  const wall = c.stdMat(0.95, 0.9, 0.88, { roughness: 0.6, map: tw.map, emissiveMap: tw.emis }, LIT);
  const pod = c.stdMat(0.95, 0.9, 0.88, { roughness: 0.65, map: pw.map, emissiveMap: pw.emis }, LIT);
  const rib = c.stdMat(0.78, 0.6, 0.54, { roughness: 0.6 }, [0.3, 0.2, 0.12]);
  const roof = c.stdMat(0.42, 0.24, 0.2, { roughness: 0.6 }, [0.2, 0.08, 0.05]);
  const steel = c.stdMat(0.82, 0.82, 0.85, { roughness: 0.4 }, [0.6, 0.2, 0.2]);
  const s = Math.min(c.hu, c.hv) * 0.96, t = c.toLocal((bb.x0 + bb.x1) / 2, bb.z0 + s + 0.15);
  K.box(pod, c.hu * 2, 6.2, c.hv * 2, 0, 3.1, 0, { cell: [1.8, 1.6] });
  K.box(rib, c.hu * 2 + 0.08, 0.18, c.hv * 2 + 0.08, 0, 6.29, 0);
  K.box(rib, c.hu * 2 + 0.08, 0.5, c.hv * 2 + 0.08, 0, 0.25, 0);
  K.at(t[0], 0, t[1], -c.angle);
  const C = chamfer(0.14), cell = [1.6, 3.2];
  K.loft(wall, C, [[0, s], [19.4, s]], { cell });
  for (let f = 0; f < 4; f++) {                                  // 每面四道直通到頂的立柱
    const a = f * Math.PI / 2;
    for (const u of [-0.62, -0.21, 0.21, 0.62]) K.box(rib, 0.16, 19.4, 0.1, Math.sin(a) * (s + 0.03) + Math.cos(a) * u * s, 9.7, Math.cos(a) * (s + 0.03) - Math.sin(a) * u * s, { ry: a });
  }
  K.loft(rib, C, [[19.4, s * 1.03], [19.62, s * 1.03]]);
  K.loft(wall, C, [[19.62, s * 0.84], [21.4, s * 0.84]], { cell });
  K.loft(rib, C, [[21.4, s * 0.87], [21.56, s * 0.87]]);
  K.loft(wall, C, [[21.56, s * 0.64], [22.8, s * 0.64]], { cell });
  K.loft(rib, C, [[22.8, s * 0.68], [22.92, s * 0.68]]);
  K.skirt(roof, { hu: s * 0.7, hv: s * 0.7, iu: 0.12, iv: 0.12, h: 1.25, y: 22.92, p: 1.25, cell: 0.3 });
  K.cyl(steel, 0.04, 0.09, 2.6, 6, 0, 24.17 + 1.3, 0);
  K.done();
};

// ---------------------------------------------------------------- 中正紀念堂
// 高 76 公尺。三層白色台基、正面朝西對著牌樓的大階梯（中間是丹陛），方形白牆堂體、拱形大門，
// 上面是兩層藍色琉璃瓦的八角攢尖頂與金色寶頂。
LM.cks = (c) => {
  const K = Kit(c), F = face(c, -830.1, -405.3), s = Math.min(c.hu, c.hv);
  const tt = tileTex(), st = lineTex('stone', 8, 8, '#ffffff', '#d9d6cf', 2);
  const white = c.stdMat(0.95, 0.95, 0.92, { roughness: 0.6, map: st }, [0.4, 0.38, 0.32]);
  const plain = c.stdMat(0.93, 0.93, 0.9, { roughness: 0.65 }, [0.36, 0.34, 0.3]);
  const blue = c.stdMat(0.1, 0.2, 0.62, { roughness: 0.4, map: tt }, [0.04, 0.08, 0.26]);
  const blueD = c.stdMat(0.06, 0.12, 0.42, { side: T.DoubleSide, roughness: 0.45 }, [0.03, 0.06, 0.2]);
  const gold = c.stdMat(0.9, 0.7, 0.2, { roughness: 0.35, metalness: 0.5 }, [0.7, 0.5, 0.1]);
  const dark = c.stdMat(0.1, 0.1, 0.13, { roughness: 0.5 }, [0.5, 0.36, 0.16]);
  const red = c.stdMat(0.55, 0.1, 0.08, { roughness: 0.6 }, [0.3, 0.06, 0.04]);
  K.at(0, 0, 0, F.ry);
  // 三層台基，每層一圈欄杆
  const tiers = [[1.0, 0.34], [0.87, 0.33], [0.75, 0.33]];
  let y = 0;
  for (const [k, h] of tiers) { K.box(white, s * k * 2, h, s * k * 2, 0, y + h / 2, 0, { cell: [1.2, 1.2] }); y += h; K.ring(plain, s * k - 0.04, s * k - 0.04, y, 0.1, 0.05); K.colonnade(plain, s * k - 0.04, s * k - 0.04, y, y + 0.14, 14, 14, 0.025, true); }
  // 正面大階梯：兩道階梯夾著中間的丹陛（斜的石雕坡面）
  const run = s * 0.3, z0 = s * 0.75;
  for (const sx of [-1, 1]) K.stairs(plain, 1.15, 1.0, 12, (s * 0.25 + run) / 12, sx * 0.95, 0, z0);
  const len = Math.hypot(1.0, s * 0.25 + run);
  K.box(white, 0.74, 0.1, len, 0, 0.5, z0 + (s * 0.25 + run) / 2, { rx: Math.atan2(1.0, s * 0.25 + run), cell: [0.4, 0.4] });
  for (const sx of [-1.56, -0.37, 0.37, 1.56]) K.box(plain, 0.08, 0.16, len, sx, 0.58, z0 + (s * 0.25 + run) / 2, { rx: Math.atan2(1.0, s * 0.25 + run) });
  // 堂體：切角的方形白牆，四面各有直條的凹窗，正面是拱門
  const b = s * 0.4, C = chamfer(0.2);
  K.loft(white, C, [[1.0, b * 1.04], [1.22, b * 1.04]], { cell: [1.2, 1.2] });
  K.loft(white, C, [[1.22, b], [4.4, b]], { cell: [1.2, 1.2] });
  for (let f = 0; f < 4; f++) {
    const a = f * Math.PI / 2, px = (u, d) => [Math.sin(a) * d + Math.cos(a) * u, Math.cos(a) * d - Math.sin(a) * u];
    if (f === 0) {
      let q = px(0, b + 0.01);
      K.box(blueD, 1.26, 1.5, 0.1, q[0], 1.0 + 0.75, q[1], { ry: a });                          // 門框
      K.cyl(blueD, 0.63, 0.63, 0.1, 20, q[0], 2.5, q[1], { rx: Math.PI / 2, ry: a, thL: Math.PI, th0: Math.PI / 2 });
      q = px(0, b + 0.03);
      K.box(dark, 1.0, 1.5, 0.1, q[0], 1.0 + 0.75, q[1], { ry: a });                            // 門洞
      K.cyl(dark, 0.5, 0.5, 0.1, 20, q[0], 2.5, q[1], { rx: Math.PI / 2, ry: a, thL: Math.PI, th0: Math.PI / 2 });
      q = px(0, b + 0.05);
      K.box(blueD, 0.7, 0.3, 0.06, q[0], 3.5, q[1], { ry: a });                                 // 匾額
      K.box(gold, 0.56, 0.18, 0.08, q[0], 3.5, q[1], { ry: a });
    }
    for (const u of f === 0 ? [-0.62, 0.62] : [-0.62, -0.31, 0, 0.31, 0.62]) {                  // 直條凹窗
      const q = px(u * b * 0.95, b + 0.01);
      K.box(dark, 0.16, 2.3, 0.05, q[0], 2.75, q[1], { ry: a });
    }
    for (const u of [-0.8, 0.8]) { const q = px(u * b, b + 0.02); K.box(plain, 0.14, 3.18, 0.08, q[0], 2.81, q[1], { ry: a }); }   // 壁柱
  }
  // 簷下的彩色斗栱帶
  K.loft(red, C, [[4.4, b * 1.02], [4.5, b * 1.02]]);
  K.loft(blueD, C, [[4.5, b * 1.06], [4.62, b * 1.1]]);
  // 下簷、鼓座、上簷：八角形，屋面內凹、簷口微翹
  const R = b / Math.cos(Math.PI / 8), o8 = { ry: Math.PI / 8, flat: true, cell: [96, 3] };
  K.lathe(blue, [[R * 1.5, 4.7], [R * 1.44, 4.66], [R * 1.22, 4.82], [R * 1.05, 5.05], [R * 0.98, 5.3]], 8, 0, 0, 0, o8);
  K.lathe(blueD, [[R * 0.9, 4.6], [R * 1.5, 4.66], [R * 1.5, 4.7]], 8, 0, 0, 0, { ry: Math.PI / 8, flat: true });
  K.cyl(plain, R * 0.97, R * 0.97, 0.42, 8, 0, 5.47, 0, { ry: Math.PI / 8, flat: true });
  K.cyl(red, R * 0.99, R * 0.99, 0.08, 8, 0, 5.64, 0, { ry: Math.PI / 8, flat: true });
  K.lathe(blue, [[R * 1.4, 5.78], [R * 1.33, 5.72], [R * 1.1, 5.9], [R * 0.86, 6.18], [R * 0.62, 6.56], [R * 0.4, 7.0], [R * 0.2, 7.42], [0.1, 7.66]], 8, 0, 0, 0, o8);
  K.lathe(blueD, [[R * 0.9, 5.66], [R * 1.4, 5.74], [R * 1.4, 5.78]], 8, 0, 0, 0, { ry: Math.PI / 8, flat: true });
  // 八條垂脊
  const up = [[1.4, 5.78], [1.33, 5.72], [1.1, 5.9], [0.86, 6.18], [0.62, 6.56], [0.4, 7.0], [0.2, 7.42]], lo = [[1.5, 4.7], [1.44, 4.66], [1.22, 4.82], [1.05, 5.05], [0.98, 5.3]];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + i * Math.PI / 4, sn = Math.sin(a), cs = Math.cos(a);
    for (const pr of [up, lo]) for (let k = 0; k + 1 < pr.length; k++) K.rod(blueD, V3(sn * R * pr[k][0], pr[k][1] + 0.02, cs * R * pr[k][0]), V3(sn * R * pr[k + 1][0], pr[k + 1][1] + 0.02, cs * R * pr[k + 1][0]), 0.045);
  }
  // 寶頂
  K.cyl(gold, 0.16, 0.2, 0.12, 12, 0, 7.7, 0);
  K.add(gold, new T.SphereGeometry(0.17, 14, 10), 0, 7.9, 0);
  K.cyl(gold, 0.01, 0.07, 0.4, 8, 0, 8.2, 0);
  K.done();
};

// ---------------------------------------------------------------- 圓山大飯店
// 十四層、約 87 公尺的宮殿式大樓：每層一圈紅柱與欄杆，上面是金黃琉璃瓦的重簷歇山頂，正面有門樓與大階梯。
LM.grand = (c) => {
  const K = Kit(c), F = face(c, c.fb.x - 2, c.fb.z + 10), hu = F.hu * 0.92, hv = Math.min(F.hv * 0.7, hu * 0.42), tt = tileTex();
  const ww = winTex('grand', { nx: 8, ny: 4, frame: '#8a1b14', glass: ['#2a1c1a', '#33211d', '#3a2620'], gx: 0.3, gy: 0.34, lit: 0.55, sill: '#e8dcc0', seed: 11 });
  const wall = c.stdMat(1, 0.96, 0.94, { roughness: 0.65, map: ww.map, emissiveMap: ww.emis }, LIT);
  const red = c.stdMat(0.66, 0.1, 0.07, { roughness: 0.6 }, [0.5, 0.12, 0.05]);
  const cream = c.stdMat(0.9, 0.86, 0.74, { roughness: 0.7 }, [0.4, 0.32, 0.2]);
  const gold = c.stdMat(0.95, 0.66, 0.14, { roughness: 0.42, map: tt }, [0.45, 0.28, 0.04]);
  const goldD = c.stdMat(0.8, 0.52, 0.1, { side: T.DoubleSide, roughness: 0.5 }, [0.4, 0.24, 0.03]);
  const green = c.stdMat(0.14, 0.38, 0.34, { roughness: 0.6 }, [0.06, 0.16, 0.14]);
  const stone = c.stdMat(0.82, 0.8, 0.74, { roughness: 0.8 }, [0.25, 0.22, 0.16]);
  const dark = c.stdMat(0.1, 0.07, 0.06, { roughness: 0.6 }, [0.6, 0.4, 0.16]);
  K.at(0, 0, 0, F.ry);
  // 台基與正面大階梯
  K.box(stone, F.hu * 2, 0.36, F.hv * 1.7, 0, 0.18, 0);
  K.ring(cream, F.hu - 0.05, F.hv * 0.85 - 0.05, 0.36, 0.1, 0.05);
  K.stairs(stone, 2.6, 0.36, 5, 0.16, 0, 0, F.hv * 0.85);
  // 樓身：每層一道出挑的迴廊（樓板＋欄杆），外側一圈通到頂的紅柱
  const y0 = 0.36, FL = 12, fh = 0.47, top = y0 + FL * fh;
  K.box(wall, hu * 2, FL * fh, hv * 2, 0, y0 + FL * fh / 2, 0, { cell: [2.0, fh * 4] });
  for (let i = 1; i <= FL; i++) {
    K.box(cream, hu * 2 + 0.34, 0.05, hv * 2 + 0.34, 0, y0 + i * fh, 0);
    if (i < FL) K.ring(cream, hu + 0.16, hv + 0.16, y0 + i * fh + 0.02, 0.1, 0.025);
  }
  K.colonnade(red, hu + 0.15, hv + 0.15, y0, top, 22, 6, 0.045);
  // 簷下彩繪帶、下簷
  K.box(green, hu * 2 + 0.36, 0.16, hv * 2 + 0.36, 0, top + 0.1, 0);
  K.box(goldD, hu * 2 + 0.4, 0.05, hv * 2 + 0.4, 0, top + 0.2, 0);
  K.skirt(gold, { hu: hu + 0.62, hv: hv + 0.62, iu: hu * 0.93, iv: hv * 0.8, h: 0.5, y: top + 0.2, lift: 0.2, fascia: goldD, ridge: goldD, soffit: 0.86 });
  // 上層與重簷歇山頂
  const y1 = top + 0.66, uu = hu * 0.9, uv = hv * 0.74;
  K.box(red, uu * 2, 0.62, uv * 2, 0, y1 + 0.31, 0);
  K.colonnade(red, uu + 0.1, uv + 0.1, y1, y1 + 0.62, 20, 5, 0.04);
  K.box(green, uu * 2 + 0.24, 0.12, uv * 2 + 0.24, 0, y1 + 0.66, 0);
  const y2 = y1 + 0.72, a = uu * 0.86, bv = uv * 0.62;
  K.skirt(gold, { hu: uu + 0.55, hv: uv + 0.55, iu: a, iv: bv, h: 0.62, y: y2, lift: 0.26, fascia: goldD, ridge: goldD, soffit: 0.84 });
  K.gable(gold, red, { hu: a, hv: bv, h: 0.95, y: y2 + 0.62, ridge: goldD, over: 0.14 });
  // 正面門樓：紅柱撐起一座小歇山頂
  const pz = hv + 0.2 + 0.75;
  const K2 = K;
  K2.at(Math.sin(F.ry) * pz, 0, Math.cos(F.ry) * pz, F.ry);
  K2.box(stone, 3.4, 0.36, 1.7, 0, 0.18, 0);
  K2.colonnade(red, 1.5, 0.62, 0.36, 1.5, 6, 2, 0.05);
  K2.box(dark, 2.2, 1.0, 0.1, 0, 0.86, -0.7);
  K2.box(green, 3.2, 0.12, 1.44, 0, 1.56, 0);
  K2.skirt(gold, { hu: 1.95, hv: 1.05, iu: 1.3, iv: 0.46, h: 0.4, y: 1.62, lift: 0.16, fascia: goldD, ridge: goldD, soffit: 0.8 });
  K2.gable(gold, red, { hu: 1.3, hv: 0.46, h: 0.5, y: 2.02, ridge: goldD, over: 0.1 });
  K.done();
};

// ---------------------------------------------------------------- 台北車站
// 方形的六層站體：紅褐色面磚、白色柱列與窗帶，四面中央各有入口；上面是橘紅色大屋頂，中央高起一圈採光的天窗。
LM.station = (c) => {
  const K = Kit(c), F = face(c, c.fb.x, c.fb.z + 10), hu = F.hu * 0.95, hv = F.hv * 0.95, tt = tileTex();
  const ww = winTex('sta', { nx: 8, ny: 4, frame: '#a9634f', glass: ['#2d3a47', '#34424f', '#27333f'], gx: 0.36, gy: 0.42, lit: 0.5, seed: 4 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT);
  const white = c.stdMat(0.9, 0.88, 0.82, { roughness: 0.7 }, [0.42, 0.36, 0.26]);
  const roof = c.stdMat(0.92, 0.46, 0.16, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]);
  const roofD = c.stdMat(0.7, 0.32, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]);
  const glass = c.stdMat(0.2, 0.3, 0.38, { roughness: 0.2, metalness: 0.2 }, [0.7, 0.6, 0.4]);
  const sky = c.stdMat(0.5, 0.66, 0.72, { roughness: 0.2 }, [0.6, 0.56, 0.42]);
  const stone = c.stdMat(0.68, 0.66, 0.62, { roughness: 0.85 }, [0.2, 0.18, 0.14]);
  K.at(0, 0, 0, F.ry);
  K.box(stone, F.hu * 2, 0.12, F.hv * 2, 0, 0.06, 0);
  const H = 3.0;
  K.box(wall, hu * 2, H, hv * 2, 0, 0.12 + H / 2, 0, { cell: [2.4, 2.0] });
  K.box(white, hu * 2 + 0.1, 0.5, hv * 2 + 0.1, 0, 0.37, 0);                                 // 白色基座
  K.box(white, hu * 2 + 0.12, 0.1, hv * 2 + 0.12, 0, 1.62, 0);                               // 腰線
  // 白色壁柱
  for (let i = 0; i <= 14; i++) for (const sd of [-1, 1]) {
    K.box(white, 0.16, H, 0.1, L(-hu, hu, i / 14), 0.12 + H / 2, sd * (hv + 0.03));
    K.box(white, 0.1, H, 0.16, sd * (hu + 0.03), 0.12 + H / 2, L(-hv, hv, i / 14));
  }
  // 四面中央的入口：白色門框、深色玻璃、上面一道雨遮
  for (let f = 0; f < 4; f++) {
    const a = f * Math.PI / 2, d = (f % 2 ? hu : hv) + 0.06, w = (f % 2 ? hv : hu) * 0.42;
    K.box(white, w * 2 + 0.3, 2.0, 0.2, Math.sin(a) * d, 1.12, Math.cos(a) * d, { ry: a });
    K.box(glass, w * 2, 1.7, 0.24, Math.sin(a) * d, 0.97, Math.cos(a) * d, { ry: a });
    for (let i = 1; i < 6; i++) K.box(white, 0.08, 1.7, 0.28, Math.sin(a) * d + Math.cos(a) * L(-w, w, i / 6), 0.97, Math.cos(a) * d - Math.sin(a) * L(-w, w, i / 6), { ry: a });
    K.box(white, w * 2 + 0.5, 0.08, 0.7, Math.sin(a) * (d + 0.3), 1.05, Math.cos(a) * (d + 0.3), { ry: a });
  }
  // 屋簷與大屋頂
  const yr = 0.12 + H;
  K.box(white, hu * 2 + 0.24, 0.16, hv * 2 + 0.24, 0, yr + 0.08, 0);
  K.skirt(roof, { hu: hu + 0.75, hv: hv + 0.75, iu: hu * 0.66, iv: hv * 0.66, h: 1.25, y: yr + 0.16, lift: 0.22, fascia: roofD, ridge: roofD, ridgeR: 0.06, p: 1.45, cell: 0.3, soffit: 0.9 });
  // 中央高起的天窗層與第二層屋頂
  const y1 = yr + 1.41, cu = hu * 0.64, cv = hv * 0.64;
  K.box(white, cu * 2, 0.6, cv * 2, 0, y1 + 0.3, 0);
  K.box(glass, cu * 2 + 0.04, 0.36, cv * 2 + 0.04, 0, y1 + 0.32, 0);
  K.colonnade(white, cu + 0.03, cv + 0.03, y1, y1 + 0.6, 16, 16, 0.05, true);
  K.skirt(roof, { hu: cu + 0.5, hv: cv + 0.5, iu: cu * 0.52, iv: cv * 0.52, h: 0.8, y: y1 + 0.6, lift: 0.18, fascia: roofD, ridge: roofD, ridgeR: 0.05, p: 1.45, cell: 0.3, soffit: 0.88 });
  K.ring(roofD, cu * 0.52, cv * 0.52, y1 + 1.38, 0.12, 0.1);
  K.box(sky, cu * 1.0, 0.08, cv * 1.0, 0, y1 + 1.44, 0);                                     // 大廳上方的採光頂
  for (let i = 1; i < 6; i++) { K.box(white, 0.03, 0.1, cv * 1.0, L(-cu * 0.5, cu * 0.5, i / 6), y1 + 1.45, 0); K.box(white, cu * 1.0, 0.1, 0.03, 0, y1 + 1.45, L(-cv * 0.5, cv * 0.5, i / 6)); }
  K.done();
};

// ---------------------------------------------------------------- 台北大巨蛋
// 高約 74 公尺的橢圓形巨蛋：下面一圈玻璃立面與出挑的環形平台，上面是銀色金屬屋面，沿著經緯有板縫，頂端是一圈天窗。
LM.dome = (c) => {
  const K = Kit(c), hu = c.hu * 0.97, hv = c.hv * 0.97;
  const ww = winTex('dome', { nx: 16, ny: 2, frame: '#aeb4bb', glass: ['#3f5566', '#476072', '#38505f'], gx: 0.14, gy: 0.3, lit: 0.6, litCols: ['#ffe9b0', '#d5efff', '#fff6dc'], seed: 31 });
  const lt = lineTex('dome', 4, 4, '#ffffff', '#a9afb8', 3);
  const glass = c.stdMat(1, 1, 1, { roughness: 0.3, metalness: 0.2, map: ww.map, emissiveMap: ww.emis }, LIT);
  const shell = c.stdMat(0.8, 0.82, 0.86, { roughness: 0.32, metalness: 0.5, map: lt }, [0.12, 0.14, 0.2]);
  const rim = c.stdMat(0.62, 0.64, 0.68, { roughness: 0.5, metalness: 0.3 }, [0.3, 0.32, 0.4]);
  const sky = c.stdMat(0.5, 0.7, 0.8, { roughness: 0.15, metalness: 0.2 }, [0.7, 0.8, 0.9]);
  const E = (mat, r0, r1, h, y, k, o) => K.cyl(mat, r0, r1, h, 64, 0, y + h / 2, 0, Object.assign({ sx: hu * k, sz: hv * k }, o || {}));
  E(rim, 1, 1, 0.3, 0, 0.99);
  E(glass, 0.93, 0.95, 1.25, 0.3, 1, { cell: [7.2, 1.25] });
  E(rim, 1.0, 0.97, 0.16, 1.55, 1);                                     // 出挑的環形平台
  E(rim, 0.96, 1.0, 0.1, 1.71, 1);
  // 屋面：比半球扁一點、肩膀比較飽滿
  const N = 14, prof = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; prof.push([Math.max(0.16, Math.pow(Math.cos(a), 0.8)) * 0.955, 1.78 + 5.5 * Math.pow(Math.sin(a), 1.12)]); }
  K.lathe(shell, prof, 64, 0, 0, 0, { sx: hu, sz: hv, cell: [12, 6] });
  E(rim, 0.17, 0.18, 0.14, 7.2, 1);
  E(sky, 0.1, 0.16, 0.16, 7.3, 1);
  K.add(sky, new T.SphereGeometry(1, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 7.46, 0, { sx: hu * 0.1, sy: 0.12, sz: hv * 0.1 });
  // 幾道主要的結構肋
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a);
    for (let k = 0; k + 1 < prof.length; k++) K.rod(rim, V3(sn * prof[k][0] * hu, prof[k][1] + 0.015, cs * prof[k][0] * hv), V3(sn * prof[k + 1][0] * hu, prof[k + 1][1] + 0.015, cs * prof[k + 1][0] * hv), 0.035);
  }
  K.done();
};

// ---------------------------------------------------------------- 國父紀念館
// 高約 30 公尺的方形大會堂：四周一圈灰色大柱撐起黃色大屋頂，四角起翹；正面（南）屋簷中段像掀開的簾子一樣往上揚。
LM.sys = (c) => {
  const K = Kit(c), F = face(c, c.fb.x, c.fb.z + 10), hu = F.hu * 0.9, hv = F.hv * 0.9, tt = tileTex();
  const ww = winTex('sys', { nx: 8, ny: 2, frame: '#6d5a48', glass: ['#2c3238', '#343b42', '#262c31'], gx: 0.3, gy: 0.2, lit: 0.5, seed: 17 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.6, map: ww.map, emissiveMap: ww.emis }, LIT);
  const col = c.stdMat(0.66, 0.62, 0.56, { roughness: 0.75 }, [0.4, 0.34, 0.24]);
  const beam = c.stdMat(0.58, 0.5, 0.42, { roughness: 0.7 }, [0.34, 0.28, 0.18]);
  const roof = c.stdMat(0.97, 0.72, 0.2, { roughness: 0.42, map: tt }, [0.34, 0.22, 0.04]);
  const roofD = c.stdMat(0.76, 0.52, 0.12, { roughness: 0.5 }, [0.3, 0.2, 0.03]);
  const stone = c.stdMat(0.8, 0.78, 0.73, { roughness: 0.85 }, [0.24, 0.22, 0.17]);
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.4 }, [0.7, 0.55, 0.3]);
  K.at(0, 0, 0, F.ry);
  // 兩層台基
  K.box(stone, F.hu * 2.08, 0.12, F.hv * 2.08, 0, 0.06, 0);
  K.box(stone, F.hu * 1.96, 0.14, F.hv * 1.96, 0, 0.19, 0);
  K.stairs(stone, hu * 0.9, 0.26, 3, 0.14, 0, 0, F.hv * 1.04);
  // 會堂本體與外圈大柱
  const y0 = 0.26, H = 1.5;
  K.box(wall, hu * 1.56, H, hv * 1.56, 0, y0 + H / 2, 0, { cell: [2.0, H] });
  K.colonnade(col, hu * 0.95, hv * 0.95, y0, y0 + H, 13, 13, 0.1, true);
  K.box(beam, hu * 1.94, 0.16, hv * 1.94, 0, y0 + H + 0.08, 0);
  K.box(roofD, hu * 2.0, 0.06, hv * 2.0, 0, y0 + H + 0.19, 0);
  // 正面入口：柱間的大片深色玻璃
  K.box(dark, hu * 0.62, H * 0.92, 0.08, 0, y0 + H * 0.46, hv * 0.79);
  // 大屋頂：下半緩、上半陡，正面中段掀起
  const yr = y0 + H + 0.22, a = hu * 0.42;
  K.skirt(roof, { hu: hu * 1.14, hv: hv * 1.14, iu: a, iv: hv * 0.06, h: 1.75, y: yr, lift: 0.4, frontLift: 0.62, p: 1.5, fascia: roofD, ridge: roofD, ridgeR: 0.05, nt: 24, ns: 8, cell: 0.26, soffit: 0.82 });
  K.box(roofD, a * 2 + 0.2, 0.14, 0.2, 0, yr + 1.8, 0);
  for (const sx of [-1, 1]) K.box(roofD, 0.14, 0.3, 0.22, sx * (a + 0.08), yr + 1.88, 0);
  K.done();
};

// ---------------------------------------------------------------- 美麗華摩天輪
// 架在商場屋頂上，直徑約 70 公尺、最高點離地約 100 公尺：兩道輪圈、放射的輻條、48 個車廂與 A 字形支架。
LM.wheel = (c) => {
  const K = Kit(c);
  const steel = c.stdMat(0.93, 0.93, 0.96, { roughness: 0.4 }, [0.95, 0.4, 0.7]);
  const hub = c.stdMat(0.86, 0.2, 0.3, { roughness: 0.45 }, [0.9, 0.2, 0.4]);
  const cabs = [c.stdMat(0.95, 0.95, 0.95, { roughness: 0.4 }, [0.9, 0.9, 1.0]), c.stdMat(0.92, 0.3, 0.36, { roughness: 0.4 }, [0.9, 0.2, 0.3]), c.stdMat(0.3, 0.6, 0.9, { roughness: 0.4 }, [0.2, 0.5, 0.9])];
  const R = 3.5, base = Math.max(c.h, 3.0), cy = base + R + 0.55, w = 0.16;
  for (const sx of [-w, w]) {
    K.add(steel, new T.TorusGeometry(R, 0.055, 6, 72), sx, cy, 0, { ry: Math.PI / 2 });
    K.add(steel, new T.TorusGeometry(R * 0.62, 0.03, 6, 48), sx, cy, 0, { ry: Math.PI / 2 });
  }
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, y = cy + Math.cos(a) * R, z = Math.sin(a) * R, a2 = (i + 0.5) / n * Math.PI * 2;
    for (const sx of [-w, w]) {
      K.rod(steel, V3(sx, cy, 0), V3(sx, y, z), 0.016);                                                   // 輻條
      K.rod(steel, V3(sx, cy + Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62), V3(sx, cy + Math.cos(a2) * R, Math.sin(a2) * R), 0.012);   // 斜撐
    }
    K.rod(steel, V3(-w, y, z), V3(w, y, z), 0.018);
  }
  for (let i = 0; i < 48; i++) {                                 // 車廂掛在輪圈外側，永遠保持水平
    const a = i / 48 * Math.PI * 2, y = cy + Math.cos(a) * (R + 0.1), z = Math.sin(a) * (R + 0.1);
    K.box(cabs[i % 3], 0.2, 0.2, 0.17, 0, y - 0.16, z);
    K.rod(steel, V3(0, y, z), V3(0, y - 0.06, z), 0.012);
  }
  K.cyl(hub, 0.26, 0.26, 0.6, 16, 0, cy, 0, { rz: Math.PI / 2 });
  K.cyl(steel, 0.42, 0.42, 0.06, 20, 0.32, cy, 0, { rz: Math.PI / 2 });
  K.cyl(steel, 0.42, 0.42, 0.06, 20, -0.32, cy, 0, { rz: Math.PI / 2 });
  // A 字形支架：前後各兩支斜腳，中間有橫撐
  for (const sx of [-0.38, 0.38]) {
    for (const sz of [-1, 1]) K.rod(steel, V3(sx, cy, 0), V3(sx * 2.4, base, sz * 1.5), 0.075);
    K.rod(steel, V3(sx * 1.75, base + R * 0.45, -0.8), V3(sx * 1.75, base + R * 0.45, 0.8), 0.04);
  }
  K.box(hub, 2.2, 0.1, 3.6, 0, base + 0.05, 0);
  K.ring(steel, 1.1, 1.8, base + 0.1, 0.12, 0.03);
  K.done();
};

// ---------------------------------------------------------------- 兩廳院（國家戲劇院、國家音樂廳）
// 兩層白色台基與欄杆、一圈紅柱、青綠彩繪的額枋、兩層橘黃琉璃瓦屋頂。戲劇院是廡殿頂，音樂廳是歇山頂。
LM.palace = (c, P) => {
  const K = Kit(c), tt = tileTex(), hu = P.hu * 0.86, hv = P.hv * 0.64;
  const ww = winTex('palace', { nx: 8, ny: 2, frame: '#7a1410', glass: ['#2b1512', '#351a15', '#40201a'], gx: 0.24, gy: 0.16, lit: 0.7, litCols: ['#ffcf7a', '#ffe2a0', '#ffb95a'], seed: 13 });
  const st = lineTex('stone', 8, 8, '#ffffff', '#d9d6cf', 2);
  const stone = c.stdMat(0.93, 0.92, 0.88, { roughness: 0.8, map: st }, [0.3, 0.27, 0.2]);
  const plain = c.stdMat(0.92, 0.91, 0.87, { roughness: 0.75 }, [0.3, 0.27, 0.2]);
  const red = c.stdMat(0.64, 0.1, 0.07, { roughness: 0.6 }, [0.5, 0.14, 0.05]);
  const wall = c.stdMat(1, 0.95, 0.92, { roughness: 0.65, map: ww.map, emissiveMap: ww.emis }, LIT);
  const tile = c.stdMat(0.98, 0.6, 0.12, { roughness: 0.42, map: tt }, [0.42, 0.25, 0.03]);
  const tileD = c.stdMat(0.82, 0.46, 0.08, { side: T.DoubleSide, roughness: 0.5 }, [0.4, 0.22, 0.03]);
  const trim = c.stdMat(0.14, 0.4, 0.36, { roughness: 0.6 }, [0.06, 0.16, 0.14]);
  const gold = c.stdMat(0.9, 0.7, 0.22, { roughness: 0.4, metalness: 0.3 }, [0.6, 0.42, 0.1]);
  // 兩層台基、欄杆與前後的大階梯
  K.box(stone, P.hu * 2, 0.34, P.hv * 2, 0, 0.17, 0, { cell: [1.2, 1.2] });
  K.ring(plain, P.hu - 0.05, P.hv - 0.05, 0.34, 0.1, 0.04);
  K.colonnade(plain, P.hu - 0.05, P.hv - 0.05, 0.34, 0.47, 18, 18, 0.025, true);
  K.box(stone, hu * 2.16, 0.3, hv * 2.3, 0, 0.49, 0, { cell: [1.2, 1.2] });
  K.ring(plain, hu * 1.08 - 0.04, hv * 1.15 - 0.04, 0.64, 0.09, 0.035);
  for (const ry of [0, Math.PI]) { K.at(0, 0, 0, ry); K.stairs(plain, hu * 1.0, 0.34, 4, 0.14, 0, 0, P.hv); K.stairs(plain, hu * 0.8, 0.3, 4, 0.12, 0, 0.34, hv * 1.15); }
  K.at(0, 0, 0, 0);
  // 殿身：內牆（格扇門窗）、外面一圈紅柱
  const y0 = 0.64, colH = 1.45;
  K.box(wall, hu * 1.74, colH, hv * 1.62, 0, y0 + colH / 2, 0, { cell: [1.7, colH / 2] });
  K.colonnade(red, hu * 0.96, hv * 0.94, y0, y0 + colH, 13, 7, 0.07);
  K.colonnade(plain, hu * 0.96, hv * 0.94, y0, y0 + 0.07, 13, 7, 0.1);                 // 柱礎
  // 額枋、斗栱帶與下簷
  const yb = y0 + colH;
  K.box(trim, hu * 2.0, 0.13, hv * 1.98, 0, yb + 0.065, 0);
  K.box(gold, hu * 2.02, 0.025, hv * 2.0, 0, yb + 0.0, 0);
  K.box(red, hu * 2.06, 0.07, hv * 2.04, 0, yb + 0.165, 0);
  K.skirt(tile, { hu: hu * 1.0 + 0.62, hv: hv * 1.0 + 0.62, iu: hu * 0.82, iv: hv * 0.8, h: 0.44, y: yb + 0.2, lift: 0.22, fascia: tileD, ridge: tileD, soffit: 0.84 });
  // 上層矮牆與大屋頂
  const y1 = yb + 0.62, uu = hu * 0.8, uv = hv * 0.78;
  K.box(red, uu * 2, 0.34, uv * 2, 0, y1 + 0.17, 0);
  K.colonnade(red, uu + 0.04, uv + 0.04, y1, y1 + 0.34, 13, 7, 0.045);
  K.box(trim, uu * 2 + 0.12, 0.1, uv * 2 + 0.12, 0, y1 + 0.39, 0);
  K.box(red, uu * 2 + 0.2, 0.05, uv * 2 + 0.2, 0, y1 + 0.46, 0);
  const y2 = y1 + 0.48;
  if (!P.gable) {
    // 廡殿頂：四面坡一路收到正脊
    const r = uu * 0.5;
    K.skirt(tile, { hu: uu + 0.6, hv: uv + 0.6, iu: r, iv: 0.04, h: 1.3, y: y2, lift: 0.3, p: 1.55, fascia: tileD, ridge: tileD, ridgeR: 0.05, ns: 8, soffit: 0.84 });
    K.box(tileD, r * 2 + 0.2, 0.12, 0.14, 0, y2 + 1.33, 0);
    for (const sx of [-1, 1]) { K.box(gold, 0.12, 0.3, 0.16, sx * (r + 0.1), y2 + 1.4, 0); K.box(gold, 0.2, 0.1, 0.12, sx * (r + 0.02), y2 + 1.5, 0); }
  } else {
    // 歇山頂：下半四面坡，上半是兩端有山牆的人字頂
    const a = uu * 0.72, bv = uv * 0.5;
    K.skirt(tile, { hu: uu + 0.6, hv: uv + 0.6, iu: a, iv: bv, h: 0.56, y: y2, lift: 0.3, fascia: tileD, ridge: tileD, ridgeR: 0.05, soffit: 0.84 });
    K.gable(tile, red, { hu: a, hv: bv, h: 0.86, y: y2 + 0.56, ridge: tileD, over: 0.16, ridgeH: 0.12, ridgeW: 0.14 });
    for (const sx of [-1, 1]) K.box(gold, 0.2, 0.1, 0.12, sx * (a + 0.06), y2 + 1.42 + 0.26, 0);
  }
  K.done();
};

// ---------------------------------------------------------------- 自由廣場牌樓
// 五間六柱十一樓：六根白柱、五個門洞各一座藍瓦屋頂、柱頂之間再夾六座小屋頂；中間最高，往兩邊遞減。
LM.pailou = (c) => {
  const K = Kit(c), tt = tileTex();
  const white = c.stdMat(0.94, 0.94, 0.91, { roughness: 0.7 }, [0.55, 0.55, 0.5]);
  const blue = c.stdMat(0.12, 0.24, 0.66, { roughness: 0.4, map: tt }, [0.06, 0.12, 0.3]);
  const blueD = c.stdMat(0.07, 0.14, 0.44, { side: T.DoubleSide, roughness: 0.45 }, [0.05, 0.1, 0.28]);
  const plaque = c.stdMat(0.08, 0.14, 0.42, { roughness: 0.5 }, [0.1, 0.16, 0.4]);
  const gold = c.stdMat(0.92, 0.74, 0.25, { roughness: 0.4, metalness: 0.3 }, [0.8, 0.6, 0.15]);
  const px = [0.95, 2.4, 3.75], ph = [2.3, 1.85, 1.5];
  // 一座小屋頂：下面兩層斗栱，上面是四角起翹的廡殿頂
  const roof = (x, y, hw, d) => {
    K.box(white, hw * 1.25, 0.07, d * 0.9, x, y - 0.1, 0);
    K.box(white, hw * 1.55, 0.07, d * 1.3, x, y - 0.03, 0);
    K.at(x, 0, 0, 0);
    K.skirt(blue, { hu: hw, hv: d, iu: hw * 0.5, iv: 0.02, h: 0.3, y, lift: 0.1, p: 1.4, fascia: blueD, fasciaH: 0.03, ridge: blueD, ridgeR: 0.02, ns: 4, nt: 6, cell: 0.16, soffit: 0.7 });
    K.at(0, 0, 0, 0);
    K.box(blueD, hw * 1.0 + 0.08, 0.05, 0.06, x, y + 0.32, 0);
    for (const sx of [-1, 1]) K.box(blueD, 0.05, 0.1, 0.07, x + sx * (hw * 0.5 + 0.04), y + 0.36, 0);
  };
  for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
    K.box(white, 0.34, ph[i], 0.34, sd * px[i], ph[i] / 2, 0);
    K.box(white, 0.52, 0.22, 0.52, sd * px[i], 0.11, 0);                        // 柱礎
    for (const sz of [-1, 1]) K.box(white, 0.2, 0.5, 0.36, sd * px[i], 0.36, sz * 0.32, { rx: sz * 0.5 });   // 前後的抱鼓石
    roof(sd * px[i], ph[i] + 0.14, 0.42, 0.42);                                // 柱頂的小屋頂
  }
  // 門洞上方：兩道橫樑夾一塊匾額，再蓋上屋頂
  const bays = [[0, 1.9, 2.15], [1.675, 1.45, 1.72], [-1.675, 1.45, 1.72], [3.075, 1.35, 1.38], [-3.075, 1.35, 1.38]];
  for (const [x, w, y] of bays) {
    K.box(white, w, 0.16, 0.26, x, y - 0.5, 0);
    K.box(white, w, 0.2, 0.26, x, y - 0.1, 0);
    K.box(plaque, w * 0.45, 0.24, 0.2, x, y - 0.31, 0);
    if (!x) K.box(gold, w * 0.36, 0.1, 0.22, x, y - 0.31, 0);                   // 「自由廣場」四個金字
    for (const sx of [-1, 1]) K.box(white, 0.06, 0.24, 0.22, x + sx * w * 0.36, y - 0.31, 0);
    K.box(white, w * 0.9, 0.2, 0.3, x, y + 0.1, 0);
    roof(x, y + 0.36, w * 0.62, 0.55);
  }
  K.done();
};

// ---------------------------------------------------------------- 台北府城的城門
// 北門保留清代原貌：石砌城台、紅磚封閉的城樓、紅瓦歇山頂。東門、南門、小南門是 1966 年改建的北方宮殿式：城台上一圈紅柱、重簷綠瓦。
LM.citygate = (c, G) => {
  const K = Kit(c), tt = tileTex(), hu = G.hu, hv = G.hv;
  const dark = c.stdMat(0.05, 0.04, 0.04, { roughness: 0.9 });
  const st = lineTex('block', 8, 8, '#ffffff', '#bdb7ab', 3);
  const stone = c.stdMat(0.66, 0.63, 0.57, { roughness: 0.9, map: st }, [0.28, 0.25, 0.2]);
  // 拱形門洞：前後貫通
  const arch = (w, h, y, d) => { K.box(dark, w, h, d, 0, y + h / 2, 0); K.cyl(dark, w / 2, w / 2, d, 16, 0, y + h, 0, { rx: Math.PI / 2 }); };
  if (!G.palace) {
    const brick = c.stdMat(0.6, 0.22, 0.15, { roughness: 0.85, map: lineTex('brick', 4, 12, '#ffffff', '#c9b0a6', 2) }, [0.5, 0.2, 0.1]);
    const tile = c.stdMat(0.66, 0.3, 0.19, { roughness: 0.7, map: tt }, [0.2, 0.08, 0.04]);
    const tileD = c.stdMat(0.5, 0.2, 0.12, { side: T.DoubleSide, roughness: 0.75 }, [0.18, 0.07, 0.03]);
    K.box(stone, hu * 2.06, 0.14, hv * 2.06, 0, 0.07, 0);
    K.loft(stone, SQ, [[0.14, hu, hv], [0.62, hu * 0.95, hv * 0.93]], { cell: [0.5, 0.5] });
    arch(0.34, 0.26, 0, hv * 2.02);
    K.box(stone, hu * 1.94, 0.05, hv * 1.9, 0, 0.645, 0);
    K.box(brick, hu * 1.6, 0.36, hv * 1.56, 0, 0.85, 0, { cell: [0.3, 0.36] });
    for (const sd of [-1, 1]) {
      for (const x of [-0.5, 0.5]) K.box(dark, 0.09, 0.09, 0.03, x * hu, 0.9, sd * hv * 0.79);                      // 方窗
      K.cyl(dark, 0.06, 0.06, 0.03, 12, 0, 0.9, sd * hv * 0.785, { rx: Math.PI / 2 });                             // 圓窗
      K.box(stone, 0.3, 0.1, 0.03, 0, 0.72, sd * hv * 0.94);                                                       // 門額「承恩門」
    }
    K.box(tileD, hu * 1.66, 0.04, hv * 1.62, 0, 1.04, 0);
    const a = hu * 0.62, bv = hv * 0.46;
    K.skirt(tile, { hu: hu * 0.98, hv: hv * 0.98, iu: a, iv: bv, h: 0.17, y: 1.06, lift: 0.07, fascia: tileD, fasciaH: 0.025, ridge: tileD, ridgeR: 0.018, ns: 4, nt: 6, cell: 0.12, soffit: 0.8 });
    K.gable(tile, brick, { hu: a, hv: bv, h: 0.24, y: 1.23, ridge: tileD, over: 0.05, ridgeH: 0.04, ridgeW: 0.05, cell: 0.12 });
  } else {
    const red = c.stdMat(0.66, 0.1, 0.07, { roughness: 0.65 }, [0.5, 0.14, 0.05]);
    const tile = c.stdMat(0.18, 0.5, 0.36, { roughness: 0.45, map: tt }, [0.05, 0.16, 0.1]);
    const tileD = c.stdMat(0.1, 0.34, 0.24, { side: T.DoubleSide, roughness: 0.5 }, [0.04, 0.14, 0.08]);
    const trim = c.stdMat(0.88, 0.66, 0.16, { roughness: 0.5 }, [0.3, 0.2, 0.03]);
    const blue = c.stdMat(0.14, 0.3, 0.5, { roughness: 0.6 }, [0.05, 0.1, 0.2]);
    K.loft(stone, SQ, [[0, hu, hv], [0.56, hu * 0.96, hv * 0.94]], { cell: [0.5, 0.5] });
    arch(0.36, 0.26, 0, hv * 2.02);
    K.box(stone, hu * 2.0, 0.05, hv * 1.96, 0, 0.585, 0);
    K.ring(stone, hu * 0.96, hv * 0.93, 0.6, 0.07, 0.03);                                                           // 城台上的女牆
    K.box(red, hu * 1.3, 0.36, hv * 1.2, 0, 0.79, 0);
    for (const sd of [-1, 1]) K.box(dark, hu * 0.5, 0.26, 0.02, 0, 0.75, sd * hv * 0.605);
    K.colonnade(red, hu * 0.8, hv * 0.76, 0.6, 0.97, 5, 3, 0.028);
    K.box(blue, hu * 1.68, 0.05, hv * 1.6, 0, 0.985, 0);
    K.box(trim, hu * 1.7, 0.015, hv * 1.62, 0, 0.955, 0);
    K.skirt(tile, { hu: hu * 1.02, hv: hv * 1.02, iu: hu * 0.72, iv: hv * 0.68, h: 0.13, y: 1.01, lift: 0.07, fascia: tileD, fasciaH: 0.025, ridge: trim, ridgeR: 0.016, ns: 4, nt: 6, cell: 0.12, soffit: 0.8 });
    K.box(red, hu * 1.2, 0.1, hv * 1.1, 0, 1.19, 0);
    K.box(blue, hu * 1.24, 0.03, hv * 1.14, 0, 1.24, 0);
    const a = hu * 0.56, bv = hv * 0.4;
    K.skirt(tile, { hu: hu * 0.88, hv: hv * 0.86, iu: a, iv: bv, h: 0.14, y: 1.25, lift: 0.07, fascia: tileD, fasciaH: 0.025, ridge: trim, ridgeR: 0.016, ns: 4, nt: 6, cell: 0.12, soffit: 0.8 });
    K.gable(tile, red, { hu: a, hv: bv, h: 0.22, y: 1.39, ridge: trim, over: 0.05, ridgeH: 0.035, ridgeW: 0.05, cell: 0.12 });
  }
  K.done();
};

// ================================================================ 另外補上的地標
// 這些在資料裡只是普通的方塊。SITES 記下位置（x、z：中心）、方向（angle：正面朝哪）與大小，
// skip 是資料裡原本那幾棟輪廓的第一個點，用來把原本的方塊拿掉。
const SITES = [
  { key: 'presidential', name: '總統府', x: -888.1, z: -442.25, angle: 1.4817, hu: 6.5, hv: 4.55, skip: [[-893.15, -437.35]] },
  { key: 'longshan', name: '艋舺龍山寺', x: -1009.9, z: -411.75, angle: 0.0997, hu: 2.6, hv: 3.45, skip: [[-1011.82, -413.3], [-1010.7, -409.61], [-1009.13, -413.16], [-1007.78, -410.0], [-1009.35, -413.77]] },
  { key: 'npm', name: '故宮博物院', x: -518.7, z: -1129.9, angle: 0.43, hu: 6.6, hv: 4.3, skip: [[-521.71, -1133.79]] },
  { key: 'tpac', name: '臺北表演藝術中心', x: -765.2, z: -941.4, angle: 0.151, hu: 3.3, hv: 3.0, skip: [[-767.55, -944.07]] },
  { key: 'ntm', name: '國立臺灣博物館', x: -857.55, z: -472.7, angle: Math.PI, hu: 4.55, hv: 1.25, skip: [[-858.47, -474.26]] },
  { key: 'redhouse', name: '西門紅樓', x: -939.9, z: -464.55, angle: -0.251, hu: 1.15, hv: 1.15, skip: [[-945.1, -466.27]] },
  { key: 'nanshan', far: true, name: '臺北南山廣場', x: -331.6, z: -380.45, angle: 0, hu: 2.95, hv: 3.0, skip: [[-334.51, -381.79]] },
  { key: 'arena', name: '臺北小巨蛋', x: -503.6, z: -560.8, angle: 0, hu: 7.7, hv: 7.7, skip: [[-510.24, -566.35]] },
  { key: 'tmc', name: '臺北流行音樂中心', x: -15.8, z: -583.2, angle: 0, hu: 6, hv: 6, skip: [[-19.08, -588.84]], ring: [-3.3,-5.6,-6.4,-2.3,-5.6,-0.2,-5.2,2.3,-4.6,3.8,-4.0,4.0,-3.7,4.9,-2.5,5.2,-1.9,5.8,-1.0,5.6,-0.1,6.1,0.6,5.4,1.7,5.7,2.2,4.9,3.2,4.7,3.4,3.7,4.4,3.3,4.6,2.3,5.3,1.8,5.0,0.7,5.5,-0.1,5.0,-1.0,5.2,-1.9,4.5,-2.4,4.1,-3.6,3.2,-3.8,3.0,-4.4,1.5,-4.8,0.4,-4.9,0.3,-5.0,-2.8,-6.0,-3.1,-5.6] },
  { key: 'ntpc', far: true, name: '新北市政府', x: -1357.34, z: -139.61, angle: -1.099, hu: 7.0, hv: 5.4, skip: [[-1364.53, -133.96]] },
  { key: 'tfam', name: '臺北市立美術館', x: -761.0, z: -795.6, angle: -0.342, hu: 5.2, hv: 5.5, skip: [[-764.09, -798.93]] },
  { key: 'fort', name: '淡水紅毛城', x: -1685.7, z: -1939.3, angle: -0.263, hu: 0.8, hv: 0.8, skip: [[-1685.15, -1938.02], [-1679.16, -1940.58]] },
  { key: 'baoan', name: '大龍峒保安宮', x: -852.3, z: -812.0, angle: 0.095, hu: 2.2, hv: 4.0, skip: [[-853.72, -815.92], [-851.51, -812.95], [-851.71, -815.49]] },
  { key: 'confucius', name: '臺北孔廟', x: -845.0, z: -806.2, angle: 0.04, hu: 1.2, hv: 1.8, skip: [[-844.95, -807.59]] },
  { key: 'judicial', name: '司法大廈', x: -887.8, z: -420.05, angle: 1.4817, hu: 5.0, hv: 4.2, skip: [[-892.7, -415.36]] },
  { key: 'guesthouse', name: '臺北賓館', x: -840.1, z: -443.2, angle: 2.89, hu: 2.9, hv: 1.9, skip: [[-841.8, -445.25], [-842.08, -445.57], [-843.41, -444.55], [-842.58, -444.91]] },
  { key: 'mosque', name: '臺北清真寺', x: -665.65, z: -308.75, angle: Math.PI / 2, hu: 2.45, hv: 1.85, skip: [[-667.09, -308.89], [-663.9, -308.57]] },
  { key: 'control', name: '監察院', x: -807.5, z: -499.5, angle: -0.263, hu: 7, hv: 4, skip: [[-809.9, -493.77], [-806.46, -494.27]] },
  { key: 'cityhall', name: '臺北市政府', x: -358.45, z: -414.85, angle: 0, hu: 7.4, hv: 13.4, skip: [[-358.44, -403.48]] },
  { key: 'zhongshan', name: '中山堂', x: -911.9, z: -478.6, angle: -0.257, hu: 6.0, hv: 3.2, skip: [[-917.17, -480.7]] },
  { key: 'ntuh', name: '臺大醫院舊館', x: -832.3, z: -470.0, angle: -0.257, hu: 8.6, hv: 3.6, skip: [[-840.1, -470.63], [-831.84, -473.17]] },
  { key: 'post', name: '臺北郵局（北門）', x: -893.3, z: -522.9, angle: -0.262, hu: 2, hv: 2, skip: [[-891.81, -524.2]] },
  { key: 'gym', name: '新莊體育館', x: -1496.4, z: -450.8, angle: 0, hu: 5.2, hv: 5.2, skip: [[-1501.44, -450.63]] },
  { key: 'astro', name: '臺北市立天文科學教育館', x: -821.5, z: -1060.3, angle: 0.68, hu: 3.6, hv: 4.4, skip: [[-824.93, -1063.7]] },
  { key: 'tpe1', name: '桃園機場第一航廈', x: -3658.2, z: -899.85, angle: -0.868, hu: 10.3, hv: 7.65, skip: [[-3645.6, -896.89]] },
  { key: 'tpe2', name: '桃園機場第二航廈', x: -3710.7, z: -854.9, angle: -0.853, hu: 10.0, hv: 6.7, skip: [[-3699.06, -851.59]] },
  { key: 'gym', name: '桃園巨蛋', x: -2794.1, z: 53.35, angle: 0, hu: 6.9, hv: 6.9, skip: [[-2793.35, 60.2]] },
  { key: 'thsr', name: '高鐵桃園站', x: -3885.9, z: -144.1, angle: -0.724, hu: 7.4, hv: 7.4, skip: [[-3890.0, -144.52]] },
  { key: 'ballpark', name: '樂天桃園棒球場', x: -4026.3, z: -4.6, angle: 0, hu: 7, hv: 7, zone: [-4030.3, -8.6, 9.2, 9.2], skip: [[-4037.35, -6.76], [-4034.41, -3.13]] },
  { key: 'agora', name: '陶朱隱園', x: -279.3, z: -381.4, angle: 0.2, hu: 3.0, hv: 3.0, skip: [[-282.25, -382.56]] },
  { key: 'stadium', name: '臺北田徑場', x: -486.95, z: -548.4, angle: 0, hu: 8.25, hv: 10.5, skip: [[-491.79, -558.66]] },
  { key: 'ballpark', name: '新莊棒球場', x: -1538.1, z: -452.2, angle: -1.74, sc: 0.92, hu: 7, hv: 7, zone: [-1535.2, -455.6, 9.6, 9.6], skip: [[-1538.81, -462.91]] },
  { key: 'ntulib', name: '臺大總圖書館', x: -595.8, z: -194.05, angle: -Math.PI / 2, hu: 6.1, hv: 4.9, skip: [[-596.3, -195.54]] },
  { key: 'tsa', name: '松山機場航廈', x: -488.5, z: -707.6, angle: 0, hu: 8.1, hv: 4.3, zone: [-482.6, -709, 22.5, 6], skip: [[-490.36, -711.81]] },
  // ---- 其他分區的地標（region 沒寫的都是北區）----
  { region: 'central', key: 'opera', name: '臺中國家歌劇院', x: -1619.35, z: 409.95, angle: 1.014, hu: 6.05, hv: 3.6, skip: [[-1619.15, 402.92]] },
  { region: 'south', key: 'tuntex', far: true, name: '高雄 85 大樓', x: -2049.3, z: 3188.75, angle: -1.242, hu: 7.15, hv: 3.4, skip: [[-2050.19, 3196.61]] },
  { region: 'south', key: 'chihkan', name: '赤崁樓', x: -3049.6, z: -1078.7, angle: -0.208, hu: 1.4, hv: 2.1, skip: [[-3048.04, -1080.29], [-3048.99, -1078.51]] },
  { region: 'south', key: 'foguang', name: '佛光山佛陀紀念館', x: -598.65, z: 1581.88, angle: 1.205, hu: 7, hv: 33, skip: [[-613.6, 1570.71], [-616.99, 1574.85], [-619.21, 1571.05], [-598.14, 1585.51], [-594.89, 1578.14], [-587.81, 1580.01], [-581.92, 1582.42], [-575.78, 1584.64], [-569.79, 1586.9], [-590.85, 1588.62], [-584.73, 1590.9], [-578.7, 1593.12], [-572.79, 1595.37], [-599.38, 1587.66], [-605.03, 1574.16], [-624.2, 1570.61], [-595.97, 1589.07], [-591.51, 1577.19], [-618, 1578.82], [-609.95, 1581.93], [-614.25, 1570.95], [-606.23, 1573.52], [-619.33, 1575.88], [-618.42, 1571.57]] },
  { region: 'central', key: 'yushan', far: true, name: '玉山主峰', x: 1596.92, z: 8072.04, angle: 0.6, hu: 1, hv: 1, skip: [], zone: [0, 0, 0, 0] },
  { region: 'north', key: 'eluanbi', sc: 1.5, name: '白沙岬燈塔', x: -5283.72, z: -456.78, angle: 0, hu: 0.6, hv: 0.6, skip: [[-5283.38, -456.88]], pad: 0.8 },   // 造型與鵝鑾鼻燈塔相同（landmarks_south.js），放大到約 37 公尺
  { region: 'east', key: 'yushan', far: true, name: '玉山主峰', x: -4513.33, z: 2543.53, angle: 0.6, hu: 1, hv: 1, skip: [], zone: [0, 0, 0, 0] },
  { region: 'south', key: 'yushan', far: true, name: '玉山主峰', x: 4688.62, z: -6302.39, angle: 0.6, hu: 1, hv: 1, skip: [], zone: [0, 0, 0, 0] },
  { region: 'east', key: 'hualien', name: '花蓮車站', x: 2047.4, z: -3244.5, angle: -0.422, hu: 7.6, hv: 2.2, skip: [[2041.1, -3247.71]] },
  { key: 'xingtian', name: '行天宮', x: -666.83, z: -697.5, angle: -0.04, hu: 2.5, hv: 2.9, skip: [[-669.52, -694.71]] },
];

// 一座中式殿堂：台基、牆、一圈柱子、（可選的）下簷，上面是歇山頂或廡殿頂。回傳屋脊的高度。
// swallow：閩南廟宇的燕尾脊（屋脊兩端往上翹出去）
function hall(K, m, o) {
  const hu = o.hu, hv = o.hv, y0 = o.y0 == null ? 0.1 : o.y0, H = o.H, ov = o.ov || Math.min(hu, hv) * 0.45, r = o.r || 0.03, cell = o.cell || 0.12;
  if (y0 > 0) K.box(m.base, hu * 2 + ov * 1.3, y0, hv * 2 + ov * 1.3, 0, y0 / 2, 0);
  K.box(m.wall, hu * 1.72, H, hv * 1.6, 0, y0 + H / 2, 0, m.cell ? { cell: m.cell } : null);
  if (o.nu) K.colonnade(m.col, hu * 0.95, hv * 0.93, y0, y0 + H, o.nu, o.nv || 2, r);
  K.box(m.beam || m.col, hu * 1.98, H * 0.09, hv * 1.94, 0, y0 + H * 1.045, 0);
  let y = y0 + H * 1.09, u = hu, v = hv;
  const sk = (a, b, iu, iv, h, lift) => K.skirt(m.tile, { hu: a, hv: b, iu, iv, h, y, lift, fascia: m.tileD, fasciaH: r * 0.8, ridge: m.ridge, ridgeR: r * 0.65, ns: 4, nt: 6, cell, soffit: 0.8 });
  if (o.dbl) {
    sk(u + ov, v + ov, u * 0.8, v * 0.78, ov * 0.55, ov * 0.4);
    y += ov * 0.55; u *= 0.78; v *= 0.76;
    const h2 = o.H2 || H * 0.3;
    K.box(m.wall2 || m.col, u * 2, h2, v * 2, 0, y + h2 / 2, 0);
    y += h2;
  }
  const sh = ov * 0.62, gh = o.gh || v * 0.9;
  if (o.hip) {
    const rr = Math.max(0.02, u - v * 0.9);
    sk(u + ov, v + ov, rr, 0.01, sh + gh, ov * 0.45);
    K.box(m.ridge, rr * 2 + r * 3, r * 2.4, r * 2.4, 0, y + sh + gh + r, 0);
    for (const sx of [-1, 1]) K.box(m.ridge, r * 2, r * 5, r * 2.6, sx * (rr + r * 1.5), y + sh + gh + r * 2, 0);
  } else {
    const a = u * (o.ak || 0.66), bv = v * (o.bk || 0.5);
    sk(u + ov, v + ov, a, bv, sh, ov * 0.45);
    K.gable(m.tile, m.gableWall || m.col, { hu: a, hv: bv, h: gh, y: y + sh, ridge: m.ridge, over: ov * 0.25, ridgeH: r * 2.2, ridgeW: r * 2.4, cell });
    if (o.swallow) for (const sx of [-1, 1]) for (const k of [0, 1]) K.box(m.ridge, u * 0.2, r * 1.1, r * 1.4, sx * (a + ov * 0.25 + u * 0.06 + k * u * 0.04), y + sh + gh + r * 2 + u * 0.03 + k * u * 0.045, 0, { rz: sx * (0.35 + k * 0.3) });
  }
  return y + sh + gh;
}

// 三進的廟宇：前殿（中央加兩側的龍虎門）、正殿、後殿、兩側護龍與鐘鼓樓。大小跟著 S.hu / S.hv 縮放
function temple(K, m, S) {
  const hu = S.hu, hv = S.hv, f = hu / 2.6, stone = m.base;
  const at = (x, z, ry) => K.at(x, 0, z, ry || 0);
  K.box(stone, hu * 2, 0.06, hv * 2, 0, 0.03, 0);
  at(0, hv - 0.6 * f); hall(K, m, { hu: 1.15 * f, hv: 0.5 * f, H: 0.42 * f, nu: 4, r: 0.028 * f, ov: 0.26 * f, gh: 0.3 * f, swallow: true, dbl: true, H2: 0.1 * f });       // 前殿中央
  for (const sx of [-1, 1]) { at(sx * 1.85 * f, hv - 0.6 * f); hall(K, m, { hu: 0.55 * f, hv: 0.42 * f, H: 0.36 * f, nu: 2, r: 0.024 * f, ov: 0.2 * f, gh: 0.22 * f, swallow: true }); }   // 兩側的龍門、虎門
  at(0, 0.1); hall(K, m, { hu: 1.0 * f, hv: 0.9 * f, y0: 0.2 * f, H: 0.55 * f, nu: 5, nv: 5, r: 0.032 * f, ov: 0.36 * f, gh: 0.42 * f, dbl: true, H2: 0.16 * f, swallow: true });           // 正殿
  K.stairs(stone, 0.6 * f, 0.2 * f, 3, 0.07 * f, 0, 0, 1.14 * f);
  at(0, -hv + 0.65 * f); hall(K, m, { hu: 1.9 * f, hv: 0.52 * f, H: 0.44 * f, nu: 8, r: 0.026 * f, ov: 0.24 * f, gh: 0.3 * f, swallow: true });                                     // 後殿
  for (const sx of [-1, 1]) {
    at(sx * (hu - 0.38 * f), 0, Math.PI / 2); hall(K, m, { hu: hv - 1.3 * f, hv: 0.3 * f, H: 0.34 * f, nu: 10, r: 0.02 * f, ov: 0.14 * f, gh: 0.16 * f });                           // 護龍
    // 鐘樓、鼓樓：六角形的樓閣，兩層屋簷
    at(sx * (hu - 0.38 * f), 0.5 * f);
    K.cyl(m.col, 0.3 * f, 0.32 * f, 0.5 * f, 6, 0, 0.75 * f, 0, { flat: true });
    K.lathe(m.tile, [[0.56, 0.98], [0.5, 0.96], [0.36, 1.04], [0.28, 1.14]].map((q) => [q[0] * f, q[1] * f]), 6, 0, 0, 0, { flat: true, cell: [18, 1] });
    K.cyl(m.col, 0.22 * f, 0.24 * f, 0.2 * f, 6, 0, 1.22 * f, 0, { flat: true });
    K.lathe(m.tile, [[0.46, 1.34], [0.4, 1.32], [0.22, 1.46], [0.08, 1.68], [0.02, 1.8]].map((q) => [q[0] * f, q[1] * f]), 6, 0, 0, 0, { flat: true, cell: [18, 1] });
    K.add(m.ridge, new T.SphereGeometry(0.04 * f, 8, 6), 0, 1.82 * f, 0);
  }
  at(0, 0);
}
// 紅磚配白色橫帶的牆（總統府、監察院這類日治時期的官廳）
function brickMats(c) {
  const bw = winTex('brick', { nx: 8, ny: 4, frame: '#a9412f', glass: ['#2b2f36', '#33373e', '#3a3e45'], gx: 0.5, gy: 0.4, lit: 0.4, sill: '#e8e1d2', bandEvery: 1, band: '#e9e2d3', seed: 8 });
  return {
    brick: c.stdMat(1, 1, 1, { roughness: 0.75, map: bw.map, emissiveMap: bw.emis }, LIT),
    red: c.stdMat(0.62, 0.24, 0.17, { roughness: 0.8 }, [0.4, 0.16, 0.1]),
    white: c.stdMat(0.9, 0.87, 0.8, { roughness: 0.7 }, [0.5, 0.45, 0.35]),
    roof: c.stdMat(0.3, 0.33, 0.33, { roughness: 0.6 }, [0.06, 0.07, 0.07]),
    dark: c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]),
  };
}
// 圓頂：鼓座（一圈小柱）＋半球＋頂上的小亭
function cupola(K, m, x, z, y, r, domeMat) {
  K.cyl(m.white, r * 0.98, r * 1.02, r * 0.6, 16, x, y + r * 0.3, z);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; K.rod(m.white, V3(x + Math.sin(a) * r * 1.06, y, z + Math.cos(a) * r * 1.06), V3(x + Math.sin(a) * r * 1.06, y + r * 0.6, z + Math.cos(a) * r * 1.06), r * 0.05); }
  K.cyl(m.white, r * 1.14, r * 1.14, r * 0.08, 16, x, y + r * 0.64, z);
  K.add(domeMat, new T.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), x, y + r * 0.68, z, { sy: 0.9 });
  K.cyl(m.white, r * 0.13, r * 0.16, r * 0.3, 8, x, y + r * 1.7, z);
  K.add(domeMat, new T.SphereGeometry(r * 0.15, 8, 6), x, y + r * 1.92, z);
  return y + r * 2.07;
}

// ---------------------------------------------------------------- 總統府
// 1919 年落成的紅磚建築：紅磚配白色橫帶，正面朝東，寬 130 公尺；中央塔高 60 公尺，平面是「日」字形，中間有兩個天井。
LM.presidential = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv, H = 2.2;
  const bw = winTex('brick', { nx: 8, ny: 4, frame: '#a9412f', glass: ['#2b2f36', '#33373e', '#3a3e45'], gx: 0.5, gy: 0.4, lit: 0.4, sill: '#e8e1d2', bandEvery: 1, band: '#e9e2d3', seed: 8 });
  const brick = c.stdMat(1, 1, 1, { roughness: 0.75, map: bw.map, emissiveMap: bw.emis }, LIT);
  const red = c.stdMat(0.62, 0.24, 0.17, { roughness: 0.8 }, [0.4, 0.16, 0.1]);
  const white = c.stdMat(0.9, 0.87, 0.8, { roughness: 0.7 }, [0.5, 0.45, 0.35]);
  const roof = c.stdMat(0.3, 0.33, 0.33, { roughness: 0.6 }, [0.06, 0.07, 0.07]);
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
  const cell = [1.6, H * 0.8];
  const wing = (sx, sz, x, z, h) => { K.box(brick, sx, h, sz, x, h / 2, z, { cell }); K.box(white, sx + 0.06, 0.08, sz + 0.06, x, h + 0.04, z); K.box(roof, sx - 0.2, 0.22, sz - 0.2, x, h + 0.19, z); K.box(white, sx + 0.05, 0.2, sz + 0.05, x, 0.1, z); };
  // 「日」字形：前後兩翼、左右兩翼、中間一道連廊
  wing(hu * 2, 1.5, 0, hv - 0.75, H);
  wing(hu * 2, 1.3, 0, -hv + 0.65, H * 0.92);
  for (const sx of [-1, 1]) wing(1.4, hv * 2 - 2.7, sx * (hu - 0.7), -0.1, H * 0.92);
  wing(1.5, hv * 2 - 2.7, 0, -0.1, H * 0.92);
  // 四個角與正面兩側的角塔：比屋頂高一截，上面是小圓頂
  const turret = (x, z, w, h) => {
    K.loft(brick, chamfer(0.3), [[0, w], [h, w]], { x, z, cell });
    K.loft(white, chamfer(0.3), [[h, w * 1.08], [h + 0.1, w * 1.08]], { x, z });
    K.add(roof, new T.SphereGeometry(w * 0.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, h + 0.1, z, { sy: 0.8 });
    K.cyl(white, 0.02, 0.04, 0.3, 6, x, h + 0.1 + w * 0.72 + 0.12, z);
  };
  for (const sx of [-1, 1]) { turret(sx * (hu - 0.1), hv - 0.1, 0.5, H + 0.7); turret(sx * (hu - 0.1), -hv + 0.1, 0.45, H + 0.4); turret(sx * 1.55, hv + 0.05, 0.4, H + 0.75); turret(sx * hu * 0.52, hv + 0.02, 0.3, H + 0.3); }
  // 正面中央：門廊與陽台
  K.box(brick, 2.6, H + 0.4, 1.2, 0, (H + 0.4) / 2, hv + 0.3, { cell });
  K.box(white, 2.7, 0.1, 1.3, 0, H + 0.45, hv + 0.3);
  K.box(white, 2.2, 0.1, 1.2, 0, 0.75, hv + 1.2);
  K.colonnade(white, 1.0, 0.5, 0, 0.75, 4, 2, 0.06);
  for (const x of [-0.6, 0, 0.6]) { K.box(dark, 0.34, 0.5, 0.05, x, 0.3, hv + 0.91); K.box(dark, 0.3, 0.6, 0.05, x, 1.25, hv + 0.91); }
  // 中央塔：方形磚塔，一層一層往上收，頂端是四坡頂與旗桿
  const tz = hv - 0.55;
  K.loft(brick, SQ, [[0, 0.78], [3.9, 0.78]], { z: tz, cell: [1.0, H * 0.8] });
  K.loft(white, SQ, [[3.9, 0.86], [4.02, 0.86]], { z: tz });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.box(white, 0.16, 3.9, 0.16, sx * 0.76, 1.95, tz + sz * 0.76); K.box(white, 0.12, 0.9, 0.12, sx * 0.56, 4.47, tz + sz * 0.56); }
  K.loft(red, SQ, [[4.02, 0.58], [4.9, 0.58]], { z: tz });
  for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; for (const u of [-0.26, 0.26]) { K.box(dark, 0.2, 0.5, 0.04, Math.sin(a) * 0.59 + Math.cos(a) * u, 4.42, tz + Math.cos(a) * 0.59 - Math.sin(a) * u, { ry: a }); K.cyl(dark, 0.1, 0.1, 0.04, 10, Math.sin(a) * 0.59 + Math.cos(a) * u, 4.67, tz + Math.cos(a) * 0.59 - Math.sin(a) * u, { rx: Math.PI / 2, ry: a }); } }
  K.loft(white, SQ, [[4.9, 0.68], [5.0, 0.68]], { z: tz });
  K.loft(red, SQ, [[5.0, 0.42], [5.42, 0.42]], { z: tz });
  K.loft(white, SQ, [[5.42, 0.5], [5.5, 0.5]], { z: tz });
  K.at(0, 0, tz, 0);
  K.skirt(roof, { hu: 0.5, hv: 0.5, iu: 0.04, iv: 0.04, h: 0.5, y: 5.5, p: 1.3, cell: 0.2 });
  K.cyl(white, 0.012, 0.02, 0.6, 6, 0, 6.3, 0);
  K.at(0, 0, 0, 0);
  K.done();
};

// ---------------------------------------------------------------- 艋舺龍山寺
// 三進四合院：前殿（三川殿）、中間的正殿、後殿，左右兩道護龍上有鐘樓與鼓樓。橘紅屋瓦、燕尾脊，正殿是重簷歇山頂。
LM.longshan = (c, S) => {
  const K = Kit(c), tt = tileTex(), hu = S.hu, hv = S.hv;
  const ww = winTex('temple', { nx: 6, ny: 1, frame: '#7c1d14', glass: ['#3a1d12', '#b98b2a', '#4a2415'], gx: 0.3, gy: 0.2, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 23 });
  const m = {
    base: c.stdMat(0.72, 0.7, 0.65, { roughness: 0.85 }, [0.25, 0.22, 0.17]),
    wall: c.stdMat(1, 0.95, 0.9, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.36],
    col: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
    beam: c.stdMat(0.16, 0.38, 0.36, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
    tile: c.stdMat(0.88, 0.4, 0.17, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
    tileD: c.stdMat(0.66, 0.28, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
    ridge: c.stdMat(0.2, 0.52, 0.42, { roughness: 0.5 }, [0.08, 0.24, 0.18]),
  };
  temple(K, m, S);
  K.done();
};

// ---------------------------------------------------------------- 故宮博物院
// 依山而建的宮殿式建築：米黃色牆面、藍綠琉璃瓦、橘黃屋脊；中央正館加四個角樓，前面是層層台階與欄杆。
LM.npm = (c, S) => {
  const K = Kit(c), tt = tileTex(), hu = S.hu, hv = S.hv;
  const ww = winTex('npm', { nx: 8, ny: 3, frame: '#e2d5b0', glass: ['#e2d5b0', '#5a5348', '#e2d5b0', '#4c463d'], gx: 0.6, gy: 0.5, lit: 0.25, seed: 12 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
  const cream = c.stdMat(0.9, 0.86, 0.72, { roughness: 0.75 }, [0.4, 0.34, 0.2]);
  const tile = c.stdMat(0.2, 0.56, 0.5, { roughness: 0.45, map: tt }, [0.05, 0.16, 0.14]);
  const tileD = c.stdMat(0.12, 0.38, 0.34, { side: T.DoubleSide, roughness: 0.5 }, [0.04, 0.12, 0.1]);
  const ridge = c.stdMat(0.92, 0.62, 0.16, { roughness: 0.45 }, [0.4, 0.26, 0.04]);
  const stone = c.stdMat(0.86, 0.85, 0.8, { roughness: 0.8 }, [0.28, 0.26, 0.2]);
  const dark = c.stdMat(0.12, 0.1, 0.09, { roughness: 0.5 }, [0.7, 0.5, 0.25]);
  const cell = [2.0, 1.2];
  // 兩層平台與正面的大階梯
  K.box(stone, hu * 2, 3.5, hv * 2, 0, -1.25, 0);                                             // 往下多蓋一截，坡地上才不會懸空
  K.ring(cream, hu - 0.05, hv - 0.05, 0.5, 0.1, 0.05);
  K.box(stone, hu * 1.7, 0.3, hv * 1.5, 0, 0.65, -hv * 0.1);
  K.ring(cream, hu * 0.85 - 0.05, hv * 0.75 - 0.05, 0.8, 0.09, 0.04);
  K.stairs(stone, 2.6, 0.5, 6, 0.16, 0, 0, hv);
  K.stairs(stone, 2.0, 0.3, 4, 0.12, 0, 0.5, hv * 0.65);
  // 一個館體：牆、收邊的綠瓦短簷
  const block = (x, z, bu, bv, h) => {
    K.box(wall, bu * 2, h, bv * 2, x, 0.8 + h / 2, z, { cell });
    K.box(cream, bu * 2 + 0.08, 0.12, bv * 2 + 0.08, x, 0.86, z);
    K.at(x, 0, z, 0);
    K.skirt(tile, { hu: bu + 0.22, hv: bv + 0.22, iu: bu - 0.12, iv: bv - 0.12, h: 0.26, y: 0.8 + h, lift: 0.08, fascia: tileD, ridge, ridgeR: 0.03, ns: 3, nt: 6, cell: 0.2, soffit: 0.9 });
    K.at(0, 0, 0, 0);
    K.box(cream, bu * 2 - 0.26, 0.1, bv * 2 - 0.26, x, 0.8 + h + 0.28, z);
  };
  const mu = hu * 0.5, mv = hv * 0.4, mz = -hv * 0.12;
  block(0, mz, mu, mv, 2.0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * hu * 0.66, z = mz + sz * hv * 0.36, bu = hu * 0.2, bv = hv * 0.24;
    block(x, z, bu, bv, 1.5);
    block(sx * hu * 0.5, z, hu * 0.1, bv * 0.7, 1.2);                       // 連到正館的廊
    // 角樓上的攢尖頂小亭
    K.box(wall, bu * 1.1, 0.4, bv * 1.1, x, 2.3 + 0.38, z, { cell });
    K.at(x, 0, z, 0);
    K.skirt(tile, { hu: bu * 0.8, hv: bv * 0.8, iu: 0.03, iv: 0.03, h: 0.5, y: 2.88, lift: 0.1, p: 1.5, fascia: tileD, ridge, ridgeR: 0.03, ns: 5, nt: 6, cell: 0.2 });
    K.add(ridge, new T.SphereGeometry(0.07, 8, 6), 0, 3.42, 0);
    K.at(0, 0, 0, 0);
  }
  // 正館屋頂上的大殿：一圈柱子、廡殿頂、橘黃正脊
  K.at(0, 2.2, mz, 0);
  const m = { base: cream, wall, cell, col: cream, beam: tileD, tile, tileD, ridge };
  hall(K, m, { hu: mu * 0.62, hv: mv * 0.6, y0: 0.9, H: 0.6, nu: 8, nv: 4, r: 0.05, ov: 0.4, gh: 0.7, hip: true, cell: 0.2 });
  K.at(0, 0, 0, 0);
  // 正面入口：三個拱門
  for (const x of [-0.7, 0, 0.7]) { K.box(dark, 0.4, 0.7, 0.06, x, 0.8 + 0.35, mz + mv + 0.01); K.cyl(dark, 0.2, 0.2, 0.06, 12, x, 1.5, mz + mv + 0.01, { rx: Math.PI / 2 }); }
  K.done();
};

// ---------------------------------------------------------------- 臺北表演藝術中心
// 中央一個抬高的玻璃方塊，三個劇場從三面伸出去：東邊是一顆銀色的球（球劇場），南北各一個深色的方盒。
LM.tpac = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const gw = winTex('tpac', { nx: 16, ny: 2, frame: '#9fb8b4', glass: ['#7fa7a4', '#8cb4b0', '#74a09d', '#98beba'], gx: 0.1, gy: 0.06, lit: 0.5, litCols: ['#fff1c9', '#ffe2a0', '#d9f2ff'], seed: 41 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.15, map: gw.map, emissiveMap: gw.emis }, LIT);
  const metal = c.stdMat(0.36, 0.38, 0.4, { roughness: 0.5, metalness: 0.4, map: lineTex('panel', 6, 6, '#ffffff', '#b8bcc0', 2) }, [0.08, 0.09, 0.1]);
  const ball = c.stdMat(0.82, 0.84, 0.86, { roughness: 0.3, metalness: 0.55, map: lineTex('dome', 4, 4, '#ffffff', '#a9afb8', 3) }, [0.2, 0.22, 0.26]);
  const core = c.stdMat(0.2, 0.24, 0.27, { roughness: 0.4 }, [0.6, 0.5, 0.3]);
  const stone = c.stdMat(0.7, 0.7, 0.68, { roughness: 0.8 }, [0.2, 0.2, 0.18]);
  K.box(stone, hu * 2 + 3, 0.1, hv * 2 + 3, 0, 0.05, 0);
  K.box(core, hu * 1.3, 1.1, hv * 1.3, 0, 0.6, 0);                                           // 底層內縮，方塊像是浮起來
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(metal, 0.3, 1.1, 0.3, sx * (hu - 0.3), 0.6, sz * (hv - 0.3));
  K.box(glass, hu * 2, 4.4, hv * 2, 0, 1.1 + 2.2, 0, { cell: [3.2, 2.2] });
  K.box(metal, hu * 2 + 0.06, 0.14, hv * 2 + 0.06, 0, 5.56, 0);
  K.box(metal, hu * 1.2, 0.5, hv * 1.2, 0, 5.85, 0);
  // 球劇場
  K.add(ball, new T.SphereGeometry(2.25, 32, 20), hu + 0.9, 3.25, 0);
  K.cyl(core, 0.5, 0.7, 1.3, 12, hu + 1.0, 0.65, 0);
  // 南北兩個劇場盒：底面斜斜地往外抬高
  const boxT = (sz, w, d, h, y) => {
    const z0 = sz * hv, z1 = sz * (hv + d), P = [[-w, y + 0.5, z0], [w, y + 0.5, z0], [w, y, z1], [-w, y, z1]].map((q) => [q[0], q[1] - (q[2] === z0 ? 0.5 : 0), q[2]]);
    K.box(metal, w * 2, h, d, 0, y + 0.5 + h / 2, sz * (hv + d / 2), { cell: [1.5, 1.5] });
    K.box(metal, w * 2, 0.5, d * 0.6, 0, y + 0.25, sz * (hv + d * 0.3), { cell: [1.5, 1.5] });
    K.box(core, w * 0.5, y + 0.2, 0.4, 0, (y + 0.2) / 2, sz * (hv + d * 0.75));
  };
  boxT(1, 1.9, 2.9, 2.6, 1.3);
  boxT(-1, 2.2, 3.4, 3.0, 1.2);
  K.done();
};

// ---------------------------------------------------------------- 國立臺灣博物館
// 1915 年的希臘復古式建築：正面六根大柱撐起三角形山牆，中央是高起的圓頂，兩端各有一座凸出的翼樓。
LM.ntm = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv, H = 1.25;
  const ww = winTex('ntm', { nx: 8, ny: 2, frame: '#d9d2c0', glass: ['#3a3f45', '#444a50', '#31363c'], gx: 0.55, gy: 0.3, lit: 0.5, seed: 6 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
  const stone = c.stdMat(0.86, 0.83, 0.75, { roughness: 0.75 }, [0.45, 0.4, 0.3]);
  const dome = c.stdMat(0.3, 0.4, 0.38, { roughness: 0.5, metalness: 0.2 }, [0.08, 0.12, 0.11]);
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
  K.box(stone, hu * 2 + 0.1, 0.22, hv * 2 + 0.1, 0, 0.11, 0);
  K.box(wall, hu * 2, H, hv * 1.7, 0, 0.22 + H / 2, 0, { cell: [1.6, H] });
  K.box(stone, hu * 2 + 0.06, 0.14, hv * 1.7 + 0.06, 0, 0.22 + H + 0.07, 0);
  K.box(stone, hu * 2 - 0.1, 0.1, hv * 1.7 - 0.1, 0, 0.22 + H + 0.19, 0);
  for (const sx of [-1, 1]) {                                                               // 兩端的翼樓
    K.box(wall, 1.3, H + 0.1, hv * 2.1, sx * (hu - 0.65), 0.22 + (H + 0.1) / 2, 0, { cell: [1.6, H] });
    K.box(stone, 1.38, 0.16, hv * 2.1 + 0.08, sx * (hu - 0.65), 0.22 + H + 0.18, 0);
    for (const u of [-0.42, 0.42]) for (const sz of [-1, 1]) K.box(stone, 0.12, H, 0.08, sx * (hu - 0.65) + u, 0.22 + H / 2, sz * hv * 1.06);
  }
  // 正面門廊：台階、六根柱子、三角形山牆
  const pz = hv * 0.85 + 0.5;
  K.box(stone, 2.3, 0.22, 1.0, 0, 0.11, pz);
  K.stairs(stone, 2.0, 0.22, 4, 0.08, 0, 0, pz + 0.5);
  for (let i = 0; i < 6; i++) K.rod(stone, V3(L(-0.95, 0.95, i / 5), 0.22, pz + 0.36), V3(L(-0.95, 0.95, i / 5), 0.22 + H * 0.92, pz + 0.36), 0.065);
  K.box(stone, 2.2, 0.16, 1.0, 0, 0.22 + H, pz);
  K.at(0, 0, pz, Math.PI / 2);
  K.gable(stone, stone, { hu: 0.5, hv: 1.1, h: 0.36, y: 0.3 + H, over: 0, p: 1 });
  K.at(0, 0, 0, 0);
  K.box(dark, 0.9, 0.8, 0.06, 0, 0.62, hv * 0.85 + 0.02);
  // 中央圓頂：方形基座、一圈柱子的鼓座、圓頂與頂上的小亭
  K.box(stone, 1.9, 0.5, 1.9, 0, 0.22 + H + 0.35, 0);
  K.cyl(stone, 0.78, 0.82, 0.5, 24, 0, 0.22 + H + 0.85, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.rod(stone, V3(Math.sin(a) * 0.86, 0.22 + H + 0.6, Math.cos(a) * 0.86), V3(Math.sin(a) * 0.86, 0.22 + H + 1.08, Math.cos(a) * 0.86), 0.03); }
  K.cyl(stone, 0.92, 0.92, 0.07, 24, 0, 0.22 + H + 1.12, 0);
  K.add(dome, new T.SphereGeometry(0.84, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.22 + H + 1.15, 0, { sy: 0.85 });
  K.cyl(stone, 0.1, 0.12, 0.2, 10, 0, 0.22 + H + 1.95, 0);
  K.add(dome, new T.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.22 + H + 2.05, 0);
  K.done();
};

// ---------------------------------------------------------------- 西門紅樓
// 1908 年的紅磚市場：東邊是八角形的兩層樓（八角樓），西邊接一棟十字形的長屋（十字樓）。紅磚配白色橫帶，深色屋頂。
LM.redhouse = (c, S) => {
  const K = Kit(c);
  const bw = winTex('brick2', { nx: 4, ny: 2, frame: '#a43c2c', glass: ['#2b2f36', '#3a3e45'], gx: 0.6, gy: 0.45, lit: 0.6, bandEvery: 1, band: '#e9e2d3', seed: 18 });
  const brick = c.stdMat(1, 1, 1, { roughness: 0.75, map: bw.map, emissiveMap: bw.emis }, LIT);
  const white = c.stdMat(0.9, 0.87, 0.8, { roughness: 0.7 }, [0.5, 0.45, 0.35]);
  const roof = c.stdMat(0.42, 0.4, 0.38, { roughness: 0.6, map: tileTex() }, [0.07, 0.07, 0.06]);
  const roofD = c.stdMat(0.3, 0.29, 0.28, { side: T.DoubleSide, roughness: 0.65 }, [0.06, 0.06, 0.05]);
  const R = 1.2, o8 = { ry: Math.PI / 8, flat: true };
  K.cyl(brick, R, R, 1.2, 8, 0, 0.6, 0, Object.assign({ cell: [0.9, 0.6] }, o8));
  K.cyl(white, R * 1.04, R * 1.04, 0.07, 8, 0, 1.23, 0, o8);
  K.lathe(roof, [[R * 1.12, 1.26], [R * 0.8, 1.52], [R * 0.42, 1.84], [0.22, 1.96]], 8, 0, 0, 0, { ry: Math.PI / 8, flat: true, cell: [32, 2] });
  K.cyl(white, 0.2, 0.22, 0.2, 8, 0, 2.04, 0, o8);                                           // 屋頂上的通風塔
  K.lathe(roof, [[0.3, 2.14], [0.02, 2.36]], 8, 0, 0, 0, o8);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; K.box(white, 0.26, 0.2, 0.2, Math.sin(a) * R * 0.84, 1.5, Math.cos(a) * R * 0.84, { ry: a }); K.box(roofD, 0.3, 0.04, 0.26, Math.sin(a) * R * 0.84, 1.62, Math.cos(a) * R * 0.84, { ry: a }); }   // 八面的老虎窗
  K.box(white, 0.6, 0.9, 0.2, R * 0.92 + 0.05, 0.45, 0, { ry: Math.PI / 2 });                // 朝東的入口
  // 十字樓：長屋順著 -x 延伸，中段一道橫向的短翼
  const nave = (x0, x1, w, h) => { K.box(brick, x1 - x0, h, w * 2, (x0 + x1) / 2, h / 2, 0, { cell: [0.9, h] }); K.at((x0 + x1) / 2, 0, 0, 0); K.gable(roof, brick, { hu: (x1 - x0) / 2, hv: w + 0.06, h: 0.42, y: h, over: 0.04, ridge: roofD, ridgeH: 0.03, ridgeW: 0.04, p: 1 }); K.at(0, 0, 0, 0); };
  nave(-7.9, -R * 0.9, 0.5, 0.72);
  K.at(-5.7, 0, 0, Math.PI / 2);
  K.box(brick, 4.8, 0.72, 1.0, 0, 0.36, 0, { cell: [0.9, 0.72] });
  K.gable(roof, brick, { hu: 2.4, hv: 0.56, h: 0.42, y: 0.72, over: 0.04, ridge: roofD, ridgeH: 0.03, ridgeW: 0.04, p: 1 });
  K.at(0, 0, 0, 0);
  K.done();
};

// ---------------------------------------------------------------- 臺北南山廣場
// 272 公尺的玻璃帷幕大樓，在 101 東邊。塔身往上漸漸收窄，頂端像雙手合十；東側是較矮的商場。
LM.nanshan = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const gw = winTex('nanshan', { nx: 8, ny: 8, frame: '#9fb3c4', glass: ['#5d7f9c', '#6789a5', '#557792', '#7093ae'], gx: 0.14, gy: 0.2, lit: 0.36, litCols: ['#ffe9b0', '#fff6dc', '#c9ecff'], seed: 51 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.22, metalness: 0.25, map: gw.map, emissiveMap: gw.emis }, LIT);
  const fin = c.stdMat(0.8, 0.83, 0.86, { roughness: 0.4, metalness: 0.3 }, [0.3, 0.32, 0.36]);
  const dark = c.stdMat(0.16, 0.2, 0.25, { roughness: 0.4 }, [0.4, 0.42, 0.5]);
  const stone = c.stdMat(0.74, 0.74, 0.72, { roughness: 0.7 }, [0.24, 0.22, 0.18]);
  const cell = [2.4, 3.2];
  K.box(stone, hu * 2 + 0.1, 0.5, hv * 2 + 0.1, 0, 0.25, 0);
  K.loft(glass, chamfer(0.06), [[0.5, hu, hv], [18.5, hu, hv], [24.5, hu * 0.7, hv * 0.9], [27.2, hu * 0.52, hv * 0.82]], { cell });
  // 東西兩面中央的凹縫（合掌的指縫）與四個角的金屬收邊
  for (const sx of [-1, 1]) {
    K.box(dark, 0.08, 18.0, 0.5, sx * (hu + 0.01), 9.5, 0);
    const P = [[sx * (hu + 0.02), 18.5, 0], [sx * (hu * 0.7 + 0.02), 24.5, 0], [sx * (hu * 0.52 + 0.02), 27.3, 0]];
    for (let i = 0; i + 1 < P.length; i++) K.rod(dark, V3(...P[i]), V3(...P[i + 1]), 0.14);
    for (const sz of [-1, 1]) K.rod(fin, V3(sx * hu * 0.97, 0.5, sz * hv * 0.97), V3(sx * hu * 0.97, 18.5, sz * hv * 0.97), 0.07);
  }
  K.loft(fin, chamfer(0.06), [[27.2, hu * 0.54, hv * 0.84], [27.34, hu * 0.54, hv * 0.84]]);
  // 東側的商場：往東一階一階降低
  for (const [x, w, h] of [[hu + 1.3, 1.3, 4.6], [hu + 3.8, 1.25, 3.6], [hu + 5.9, 0.9, 2.6]]) { K.box(glass, w * 2, h, 3.5, x, h / 2, 0.1, { cell }); K.box(fin, w * 2 + 0.06, 0.1, 3.56, x, h + 0.05, 0.1); }
  K.done();
};

// ---------------------------------------------------------------- 行天宮
// 供奉關聖帝君的廟：前殿五門、中間是天井與正殿、兩側迴廊；橘紅屋瓦、燕尾脊、紅柱。
LM.xingtian = (c, S) => {
  const K = Kit(c), tt = tileTex(), hu = S.hu, hv = S.hv;
  const ww = winTex('temple2', { nx: 5, ny: 1, frame: '#8a2015', glass: ['#3a1d12', '#4a2415'], gx: 0.4, gy: 0.2, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 29 });
  const m = {
    base: c.stdMat(0.8, 0.78, 0.72, { roughness: 0.85 }, [0.28, 0.25, 0.2]),
    wall: c.stdMat(1, 0.96, 0.92, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [1.2, 0.5],
    col: c.stdMat(0.66, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
    beam: c.stdMat(0.8, 0.6, 0.2, { roughness: 0.6 }, [0.3, 0.2, 0.05]),
    tile: c.stdMat(0.9, 0.44, 0.16, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
    tileD: c.stdMat(0.68, 0.3, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
    ridge: c.stdMat(0.72, 0.2, 0.12, { roughness: 0.55 }, [0.3, 0.08, 0.04]),
  };
  K.box(m.base, hu * 2, 0.08, hv * 2, 0, 0.04, 0);
  K.ring(m.ridge, hu - 0.04, hv - 0.04, 0.08, 0.3, 0.08);
  K.ring(m.tileD, hu - 0.04, hv - 0.04, 0.38, 0.05, 0.14);                                                                     // 紅色圍牆
  K.at(0, 0, hv - 0.75, 0); hall(K, m, { hu: 1.3, hv: 0.6, H: 0.6, nu: 4, r: 0.04, ov: 0.32, gh: 0.36, swallow: true, dbl: true, H2: 0.12 });   // 前殿
  for (const sx of [-1, 1]) { K.at(sx * 1.95, 0, hv - 0.75, 0); hall(K, m, { hu: 0.5, hv: 0.5, H: 0.5, nu: 2, r: 0.034, ov: 0.24, gh: 0.26, swallow: true }); }
  K.at(0, 0, -hv + 1.15, 0); hall(K, m, { hu: 1.5, hv: 0.85, y0: 0.22, H: 0.72, nu: 6, nv: 3, r: 0.045, ov: 0.4, gh: 0.46, swallow: true, dbl: true, H2: 0.16 });   // 正殿
  K.stairs(m.base, 1.0, 0.22, 3, 0.08, 0, 0, 1.1);
  for (const sx of [-1, 1]) { K.at(sx * (hu - 0.42), 0, -0.2, Math.PI / 2); hall(K, m, { hu: hv - 1.6, hv: 0.3, H: 0.42, nu: 8, r: 0.028, ov: 0.16, gh: 0.18 }); }   // 兩側迴廊
  K.at(0, 0, 0, 0);
  K.done();
};

// ---------------------------------------------------------------- 臺北小巨蛋
// 圓形的多功能體育館：一圈往外傾的玻璃帷幕，上面是出挑的銀色屋頂；東側接一棟附屬建築。
LM.arena = (c, S) => {
  const K = Kit(c), R = S.hu;
  const gw = winTex('arena', { nx: 16, ny: 4, frame: '#b8c2c8', glass: ['#4d7088', '#567a92', '#466a82', '#5f839b'], gx: 0.1, gy: 0.16, lit: 0.5, litCols: ['#fff1c9', '#d9f2ff', '#ffe2a0'], seed: 61 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const metal = c.stdMat(0.8, 0.82, 0.85, { roughness: 0.35, metalness: 0.45, map: lineTex('dome', 4, 4, '#ffffff', '#a9afb8', 3) }, [0.14, 0.16, 0.2]);
  const rim = c.stdMat(0.6, 0.62, 0.66, { roughness: 0.5, metalness: 0.3 }, [0.3, 0.32, 0.4]);
  const stone = c.stdMat(0.72, 0.72, 0.7, { roughness: 0.8 }, [0.22, 0.2, 0.17]);
  const led = c.stdMat(0.1, 0.12, 0.16, { roughness: 0.3 }, [0.5, 0.8, 1.0]);
  K.cyl(stone, R * 0.99, R * 1.0, 0.3, 64, 0, 0.15, 0);
  K.cyl(glass, R * 0.98, R * 0.9, 2.5, 64, 0, 0.3 + 1.25, 0, { cell: [6.4, 2.5], open: true });
  K.cyl(rim, R * 1.06, R * 1.0, 0.3, 64, 0, 2.95, 0);
  K.cyl(rim, R * 1.02, R * 1.06, 0.12, 64, 0, 3.16, 0);
  const prof = [];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; prof.push([Math.max(0.01, Math.cos(a)) * R * 1.0, 3.22 + Math.sin(a) * R * 0.13]); }
  K.lathe(metal, prof, 64, 0, 0, 0, { cell: [16, 4] });
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; K.rod(rim, V3(Math.sin(a) * R * 0.955, 0.3, Math.cos(a) * R * 0.955), V3(Math.sin(a) * R * 1.0, 2.8, Math.cos(a) * R * 1.0), 0.06); }
  K.box(led, 3.4, 1.3, 0.1, 0, 1.7, R * 0.99);                                               // 正面的大螢幕
  // 東側的附屬建築
  K.box(glass, 3.9, 2.2, 8.4, R + 0.3, 1.1, -0.9, { cell: [3.2, 2.2] });
  K.box(rim, 4.0, 0.12, 8.5, R + 0.3, 2.26, -0.9);
  K.done();
};

// ---------------------------------------------------------------- 臺北流行音樂中心（表演廳）
// 像一座山的多面體建築：金屬屋面折成好幾道山稜，最高約 60 公尺。
LM.tmc = (c, S) => {
  const K = Kit(c), ring = S.ring, n = ring.length / 2, r = rng(77);
  const metal = c.stdMat(0.74, 0.72, 0.66, { roughness: 0.42, metalness: 0.4 }, [0.16, 0.15, 0.12]);
  const metal2 = c.stdMat(0.62, 0.6, 0.55, { roughness: 0.5, metalness: 0.35 }, [0.14, 0.13, 0.1]);
  const glass = c.stdMat(0.2, 0.3, 0.38, { roughness: 0.25, metalness: 0.2 }, [0.8, 0.65, 0.4]);
  // 三圈高度：外圈是屋簷（高低交錯），中圈是山稜，內圈靠近山頂
  const rings = [[1.0, (i) => 1.3 + (i % 2) * 1.1 + r() * 0.5], [0.62, (i) => 3.0 + ((i + 1) % 2) * 1.5 + r() * 0.8], [0.28, (i) => 4.6 + (i % 3 === 0 ? 1.3 : 0.3) + r() * 0.4]].map(([k, hf]) => { const a = []; for (let i = 0; i < n; i++) a.push([ring[i * 2] * k, hf(i), ring[i * 2 + 1] * k]); return a; });
  const up = (P, a, b, d) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; if (uz * vx - ux * vz > 0) P.push(...a, ...b, ...d); else P.push(...a, ...d, ...b); };
  const A = [], B = [], W = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p0 = rings[k][i], p1 = rings[k][j], q0 = rings[k + 1][i], q1 = rings[k + 1][j];
    up(i % 2 ? A : B, p0, p1, q1); up(i % 2 ? B : A, p0, q1, q0);
  }
  const top = [0.2, 6.1, -0.1];
  for (let i = 0; i < n; i++) up(i % 2 ? A : B, rings[2][i], rings[2][(i + 1) % n], top);
  K.tris(metal, A); K.tris(metal2, B);
  // 牆：屋簷以下是深色玻璃
  for (let i = 0; i < n; i++) {
    const a = rings[0][i], b = rings[0][(i + 1) % n], a0 = [a[0] * 0.97, 0, a[2] * 0.97], b0 = [b[0] * 0.97, 0, b[2] * 0.97];
    const nx = (b[2] - a[2]), nz = -(b[0] - a[0]), out = nx * (a[0] + b[0]) + nz * (a[2] + b[2]) > 0;
    if (out) W.push(...a0, ...b0, ...b, ...a0, ...b, ...a); else W.push(...a0, ...b, ...b0, ...a0, ...a, ...b);
  }
  K.tris(glass, W);
  K.done();
};

// ---------------------------------------------------------------- 新北市政府
// 板橋的 33 層市政大樓，高約 140 公尺：兩片高樓中間夾著玻璃帷幕，頂端是一道拱形的冠；下面是寬大的裙樓。
LM.ntpc = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const gw = winTex('ntpc', { nx: 8, ny: 8, frame: '#d5d9d6', glass: ['#52788a', '#5b8294', '#4a7082', '#648b9d'], gx: 0.3, gy: 0.3, lit: 0.4, seed: 71 });
  const cw = winTex('ntpc2', { nx: 8, ny: 8, frame: '#7fa3b0', glass: ['#4f8296', '#588ca0', '#47798c'], gx: 0.08, gy: 0.12, lit: 0.4, seed: 72 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.5, map: gw.map, emissiveMap: gw.emis }, LIT);
  const glass = c.stdMat(1, 1, 1, { roughness: 0.22, metalness: 0.25, map: cw.map, emissiveMap: cw.emis }, LIT);
  const stone = c.stdMat(0.84, 0.85, 0.83, { roughness: 0.65 }, [0.3, 0.3, 0.26]);
  const cell = [2.4, 3.2];
  // 裙樓：中央高、兩翼低
  K.box(wall, hu * 2, 2.2, hv * 1.3, 0, 1.1, -hv * 0.1, { cell });
  K.box(stone, hu * 2 + 0.1, 0.12, hv * 1.3 + 0.1, 0, 2.26, -hv * 0.1);
  K.box(wall, hu * 1.1, 3.4, hv * 1.7, 0, 1.7, 0, { cell });
  K.box(stone, hu * 1.1 + 0.1, 0.12, hv * 1.7 + 0.1, 0, 3.46, 0);
  K.colonnade(stone, hu * 0.5, hv * 0.9, 0, 3.4, 6, 1, 0.12);
  // 塔樓：兩片實牆夾著中間的玻璃
  const tw = 3.1, td = 1.8, H = 12.4;
  for (const sx of [-1, 1]) {
    K.box(wall, tw * 0.56, H, td * 2, sx * tw * 0.72, H / 2, 0, { cell });
    K.box(wall, tw * 0.4, 1.3, td * 1.7, sx * tw * 0.76, H + 0.65, 0, { cell });
    K.box(stone, tw * 0.44, 0.14, td * 1.76, sx * tw * 0.76, H + 1.37, 0);
    K.box(wall, tw * 0.22, 0.5, td * 1.2, sx * tw * 0.8, H + 1.69, 0, { cell });
  }
  K.box(glass, tw * 0.9, H - 0.6, td * 1.84, 0, (H - 0.6) / 2, 0, { cell });
  K.box(stone, tw * 2 + 0.08, 0.16, td * 2 + 0.08, 0, H + 0.08, 0);
  // 頂端的拱
  K.cyl(stone, tw * 0.56, tw * 0.56, td * 1.5, 24, 0, H + 0.16, 0, { rx: Math.PI / 2, thL: Math.PI, th0: Math.PI / 2 });
  K.cyl(glass, tw * 0.46, tw * 0.46, td * 1.54, 24, 0, H + 0.16, 0, { rx: Math.PI / 2, thL: Math.PI, th0: Math.PI / 2 });
  K.cyl(stone, 0.03, 0.06, 1.2, 6, 0, H + 0.16 + tw * 0.56 + 0.6, 0);
  K.done();
};

// ---------------------------------------------------------------- 臺北市立美術館
// 1983 年的白色現代建築：幾支方形的長管子一層疊一層、交叉成「井」字，管子兩端是整片玻璃。
LM.tfam = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const white = c.stdMat(0.94, 0.94, 0.92, { roughness: 0.6, map: lineTex('panel2', 4, 2, '#ffffff', '#d8d8d4', 2) }, [0.4, 0.4, 0.36]);
  const glass = c.stdMat(0.16, 0.22, 0.28, { roughness: 0.2, metalness: 0.2 }, [0.9, 0.75, 0.5]);
  const stone = c.stdMat(0.76, 0.76, 0.73, { roughness: 0.8 }, [0.22, 0.2, 0.17]);
  K.box(stone, hu * 2, 0.16, hv * 2, 0, 0.08, 0);
  K.box(white, hu * 1.25, 1.0, hv * 1.25, 0, 0.16 + 0.5, 0, { cell: [2, 1] });
  K.box(glass, hu * 1.27, 0.5, hv * 0.5, 0, 0.6, 0);
  K.box(glass, hu * 0.5, 0.5, hv * 1.27, 0, 0.6, 0);
  // 一支管子：白色外殼、兩端玻璃
  const tube = (len, w, h, x, y, z, ry) => { K.box(white, len, h, w, x, y + h / 2, z, { ry, cell: [2, 1] }); K.box(glass, len + 0.04, h * 0.76, w * 0.84, x, y + h / 2, z, { ry }); };
  for (const sz of [-1, 1]) tube(hu * 2, 1.5, 1.0, 0, 1.2, sz * hv * 0.36, 0);
  for (const sx of [-1, 1]) tube(hv * 1.9, 1.5, 1.0, sx * hu * 0.38, 2.24, 0, Math.PI / 2);
  for (const sz of [-1, 1]) tube(hu * 1.1, 1.3, 0.9, 0, 3.28, sz * hv * 0.3, 0);
  K.box(white, hu * 0.5, 3.0, hv * 0.5, 0, 1.66, 0, { cell: [2, 1] });                         // 中央的大廳
  K.box(glass, hu * 0.42, 0.1, hv * 0.42, 0, 3.2, 0);
  K.done();
};

// ---------------------------------------------------------------- 淡水紅毛城
// 山丘上的朱紅色方形城堡（主堡，荷蘭人 1644 年所建），屋頂有雉堞、對角各一座角樓；東邊是紅磚拱廊的前英國領事官邸。
LM.fort = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv, tt = tileTex();
  const red = c.stdMat(0.72, 0.2, 0.14, { roughness: 0.8, map: lineTex('fortw', 2, 4, '#ffffff', '#e3c8c0', 2) }, [0.5, 0.14, 0.08]);
  const redD = c.stdMat(0.6, 0.15, 0.1, { roughness: 0.8 }, [0.4, 0.1, 0.06]);
  const dark = c.stdMat(0.08, 0.07, 0.07, { roughness: 0.7 }, [0.7, 0.5, 0.25]);
  const white = c.stdMat(0.9, 0.87, 0.8, { roughness: 0.7 }, [0.5, 0.45, 0.35]);
  const bw = winTex('brick3', { nx: 6, ny: 2, frame: '#a8402f', glass: ['#2b2018', '#3a2a20'], gx: 0.4, gy: 0.3, lit: 0.6, bandEvery: 1, band: '#e9e2d3', seed: 81 });
  const brick = c.stdMat(1, 1, 1, { roughness: 0.75, map: bw.map, emissiveMap: bw.emis }, LIT);
  const roof = c.stdMat(0.6, 0.34, 0.26, { roughness: 0.6, map: tt }, [0.15, 0.07, 0.04]);
  const roofD = c.stdMat(0.46, 0.25, 0.18, { side: T.DoubleSide, roughness: 0.65 }, [0.12, 0.06, 0.03]);
  // 主堡
  K.loft(red, SQ, [[0, hu * 1.03, hv * 1.03], [0.2, hu, hv], [1.3, hu, hv]], { cell: [0.8, 0.65] });
  K.box(redD, hu * 2 + 0.06, 0.06, hv * 2 + 0.06, 0, 1.3, 0);
  for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) { K.box(red, 0.12, 0.12, 0.06, L(-hu + 0.06, hu - 0.06, i / 6), 1.39, sd * (hv - 0.03)); K.box(red, 0.06, 0.12, 0.12, sd * (hu - 0.03), 1.39, L(-hv + 0.06, hv - 0.06, i / 6)); }   // 雉堞
  for (const [sx, sz] of [[1, -1], [-1, 1]]) {                                                                   // 對角的兩座角樓
    K.cyl(red, 0.15, 0.15, 0.5, 10, sx * hu, 1.25, sz * hv);
    K.cyl(redD, 0.02, 0.19, 0.22, 10, sx * hu, 1.61, sz * hv);
  }
  for (const sd of [-1, 1]) for (const u of [-0.45, 0.45]) { K.box(dark, 0.1, 0.18, 0.02, u * hu, 0.95, sd * (hv + 0.005)); K.box(dark, 0.02, 0.18, 0.1, sd * (hu + 0.005), 0.95, u * hv); K.box(dark, 0.1, 0.16, 0.02, u * hu, 0.45, sd * (hv + 0.005)); }
  K.box(dark, 0.16, 0.3, 0.02, 0, 0.15, hv + 0.03);
  K.cyl(white, 0.008, 0.012, 0.9, 6, 0, 1.75, 0);
  // 領事官邸：兩層紅磚樓，正面與側面是連續拱圈的迴廊，四坡屋頂
  K.at(5.6, 0, -1.14, 0);
  K.box(white, 3.1, 0.12, 2.3, 0, 0.06, 0);
  K.box(brick, 2.9, 0.95, 2.1, 0, 0.12 + 0.475, 0, { cell: [0.9, 0.95] });
  for (let i = 0; i <= 8; i++) for (const y of [0.12, 0.6]) K.box(white, 0.05, 0.42, 0.05, L(-1.45, 1.45, i / 8), y + 0.21, 1.08);
  K.box(white, 2.96, 0.05, 0.1, 0, 0.58, 1.08);
  K.box(white, 3.0, 0.06, 2.2, 0, 1.1, 0);
  K.skirt(roof, { hu: 1.6, hv: 1.2, iu: 0.7, iv: 0.03, h: 0.5, y: 1.13, p: 1.1, fascia: roofD, fasciaH: 0.03, ridge: roofD, ridgeR: 0.02, ns: 3, nt: 6, cell: 0.14, soffit: 0.9 });
  for (const sx of [-0.7, 0.7]) K.box(brick, 0.14, 0.5, 0.14, sx, 1.6, 0);                                         // 煙囪
  K.at(0, 0, 0, 0);
  K.done();
};

// ---------------------------------------------------------------- 大龍峒保安宮
// 供奉保生大帝的三進廟宇，配置跟龍山寺相近；橘紅屋瓦、藍綠色的屋脊裝飾。
LM.baoan = (c, S) => {
  const K = Kit(c), tt = tileTex();
  const ww = winTex('temple', { nx: 6, ny: 1, frame: '#7c1d14', glass: ['#3a1d12', '#b98b2a', '#4a2415'], gx: 0.3, gy: 0.2, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 23 });
  temple(K, {
    base: c.stdMat(0.74, 0.72, 0.67, { roughness: 0.85 }, [0.25, 0.22, 0.17]),
    wall: c.stdMat(1, 0.95, 0.9, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.36],
    col: c.stdMat(0.6, 0.13, 0.09, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
    beam: c.stdMat(0.14, 0.3, 0.5, { roughness: 0.6 }, [0.05, 0.1, 0.2]),
    tile: c.stdMat(0.84, 0.36, 0.15, { roughness: 0.5, map: tt }, [0.22, 0.09, 0.03]),
    tileD: c.stdMat(0.62, 0.25, 0.09, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
    ridge: c.stdMat(0.2, 0.44, 0.62, { roughness: 0.5 }, [0.08, 0.2, 0.3]),
  }, S);
  K.done();
};

// ---------------------------------------------------------------- 臺北孔廟（大成殿）
// 重簷歇山頂的大成殿立在兩層台基上，前面有祭孔用的月台；屋脊中央是七層寶塔、兩端是通天筒。
LM.confucius = (c, S) => {
  const K = Kit(c), tt = tileTex();
  const m = {
    base: c.stdMat(0.78, 0.76, 0.7, { roughness: 0.85 }, [0.28, 0.25, 0.2]),
    wall: c.stdMat(0.6, 0.14, 0.1, { roughness: 0.7 }, [0.5, 0.14, 0.06]),
    col: c.stdMat(0.64, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
    beam: c.stdMat(0.16, 0.36, 0.34, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
    tile: c.stdMat(0.93, 0.56, 0.16, { roughness: 0.48, map: tt }, [0.3, 0.16, 0.03]),
    tileD: c.stdMat(0.72, 0.4, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.24, 0.12, 0.02]),
    ridge: c.stdMat(0.24, 0.5, 0.4, { roughness: 0.5 }, [0.08, 0.2, 0.16]),
  };
  K.box(m.base, 2.5, 0.12, 3.7, 0, 0.06, 0.1);
  K.ring(m.base, 1.22, 1.82, 0.12, 0.08, 0.03);
  K.box(m.base, 1.5, 0.1, 1.3, 0, 0.17, 1.15);                                                   // 月台
  K.stairs(m.base, 0.6, 0.22, 3, 0.07, 0, 0, 1.8);
  K.at(0, 0, -0.5, 0);
  const top = hall(K, m, { hu: 1.0, hv: 0.8, y0: 0.24, H: 0.6, nu: 6, nv: 4, r: 0.034, ov: 0.36, gh: 0.42, dbl: true, H2: 0.18, swallow: true });
  for (const sx of [-0.45, 0.45]) K.cyl(m.ridge, 0.035, 0.04, 0.2, 8, sx, top + 0.14, 0);          // 通天筒
  K.lathe(m.ridge, [[0.07, top + 0.06], [0.05, top + 0.14], [0.065, top + 0.15], [0.04, top + 0.23], [0.055, top + 0.24], [0.0, top + 0.4]], 6, 0, 0, 0, { flat: true });   // 寶塔
  K.at(0, 0, 0, 0);
  K.done();
};

// ---------------------------------------------------------------- 司法大廈
// 1934 年的官廳：淺綠褐色面磚的三層樓（後來加蓋第四層），正面朝東；中央塔頂是像頭盔的八角尖頂，平面有兩個天井。
LM.judicial = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv, H = 1.75;
  const ww = winTex('judicial', { nx: 8, ny: 4, frame: '#b9b08a', glass: ['#2e3438', '#363c40', '#3d4347'], gx: 0.5, gy: 0.42, lit: 0.4, sill: '#d9d2b4', seed: 15 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
  const stone = c.stdMat(0.8, 0.77, 0.64, { roughness: 0.75 }, [0.45, 0.4, 0.28]);
  const roof = c.stdMat(0.2, 0.34, 0.3, { roughness: 0.55 }, [0.05, 0.09, 0.08]);
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
  const cell = [1.6, H * 0.8];
  const wing = (sx, sz, x, z, h) => { K.box(wall, sx, h, sz, x, h / 2, z, { cell }); K.box(stone, sx + 0.06, 0.08, sz + 0.06, x, h + 0.04, z); K.box(roof, sx - 0.16, 0.16, sz - 0.16, x, h + 0.16, z); K.box(stone, sx + 0.05, 0.22, sz + 0.05, x, 0.11, z); };
  wing(hu * 2, 1.4, 0, hv - 0.7, H);
  wing(hu * 2, 1.2, 0, -hv + 0.6, H);
  for (const sx of [-1, 1]) wing(1.3, hv * 2 - 2.5, sx * (hu - 0.65), -0.1, H);
  wing(1.5, hv * 2 - 2.5, 0, -0.1, H);
  // 正面入口：三個拱門的門廊
  K.box(wall, 2.4, H + 0.3, 0.9, 0, (H + 0.3) / 2, hv + 0.3, { cell });
  K.box(stone, 2.5, 0.1, 1.0, 0, H + 0.35, hv + 0.3);
  for (const x of [-0.7, 0, 0.7]) { K.box(dark, 0.4, 0.5, 0.05, x, 0.25, hv + 0.76); K.cyl(dark, 0.2, 0.2, 0.05, 12, x, 0.5, hv + 0.76, { rx: Math.PI / 2 }); }
  // 中央塔：方塔上面接八角鼓座與尖頂
  const tz = hv - 0.6;
  K.loft(wall, SQ, [[0, 0.85], [3.0, 0.85]], { z: tz, cell: [1.0, H * 0.8] });
  K.loft(stone, SQ, [[3.0, 0.93], [3.12, 0.93]], { z: tz });
  K.cyl(wall, 0.72, 0.76, 0.7, 8, 0, 3.47, tz, { ry: Math.PI / 8, flat: true, cell: [1.0, 0.7] });
  K.cyl(stone, 0.8, 0.8, 0.07, 8, 0, 3.85, tz, { ry: Math.PI / 8, flat: true });
  K.lathe(roof, [[0.84, 3.88], [0.7, 4.1], [0.46, 4.42], [0.24, 4.86], [0.1, 5.2], [0.0, 5.5]], 8, 0, 0, tz, { ry: Math.PI / 8, flat: true });
  K.cyl(stone, 0.012, 0.02, 0.5, 6, 0, 5.75, tz);
  K.done();
};

// ---------------------------------------------------------------- 臺北賓館
// 1901 年的巴洛克式洋樓（原總督官邸）：兩層都有拱廊陽台，深色的馬薩式斜屋頂上開著老虎窗，中央與兩端稍微凸出。
LM.guesthouse = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const ww = winTex('guest', { nx: 8, ny: 2, frame: '#d8d2c2', glass: ['#34383c', '#3c4044', '#2c3034'], gx: 0.5, gy: 0.3, lit: 0.6, seed: 33 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
  const stone = c.stdMat(0.88, 0.85, 0.78, { roughness: 0.75 }, [0.5, 0.45, 0.35]);
  const roof = c.stdMat(0.26, 0.3, 0.34, { roughness: 0.55, map: tileTex() }, [0.06, 0.07, 0.08]);
  const roofD = c.stdMat(0.2, 0.23, 0.26, { side: T.DoubleSide, roughness: 0.6 }, [0.05, 0.06, 0.07]);
  const H = 1.15;
  K.box(stone, hu * 2 + 0.2, 0.14, hv * 2 + 0.2, 0, 0.07, 0);
  K.box(wall, hu * 1.8, H, hv * 1.5, 0, 0.14 + H / 2, 0, { cell: [1.4, H] });
  // 兩層的迴廊：柱子、樓板與欄杆
  for (const y of [0.14, 0.14 + H / 2]) { K.colonnade(stone, hu * 0.97, hv * 0.93, y, y + H / 2 - 0.04, 12, 6, 0.035); K.box(stone, hu * 2, 0.05, hv * 1.92, 0, y + H / 2 - 0.02, 0); }
  K.ring(stone, hu * 0.97, hv * 0.93, 0.14 + H / 2, 0.09, 0.02);
  K.box(stone, hu * 2.04, 0.08, hv * 1.96, 0, 0.14 + H + 0.04, 0);
  // 馬薩式屋頂：下段很陡、上段平緩，四周開老虎窗
  const yr = 0.14 + H + 0.08;
  K.skirt(roof, { hu: hu * 0.98, hv: hv * 0.94, iu: hu * 0.84, iv: hv * 0.7, h: 0.5, y: yr, p: 0.7, fascia: roofD, fasciaH: 0.03, ns: 4, cell: 0.18 });
  K.skirt(roof, { hu: hu * 0.84, hv: hv * 0.7, iu: hu * 0.5, iv: 0.04, h: 0.24, y: yr + 0.5, p: 1, ns: 2, cell: 0.18 });
  for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) { K.box(stone, 0.2, 0.22, 0.16, L(-hu * 0.8, hu * 0.8, i / 6), yr + 0.24, sd * hv * 0.86); K.box(roofD, 0.26, 0.04, 0.2, L(-hu * 0.8, hu * 0.8, i / 6), yr + 0.37, sd * hv * 0.86); }
  // 中央的門廊與塔樓
  K.box(wall, 1.2, H + 0.5, 0.7, 0, 0.14 + (H + 0.5) / 2, hv * 0.9, { cell: [1.4, H] });
  K.box(stone, 1.3, 0.08, 0.8, 0, 0.14 + H + 0.54, hv * 0.9);
  K.at(0, 0, hv * 0.9, 0);
  K.skirt(roof, { hu: 0.62, hv: 0.38, iu: 0.3, iv: 0.12, h: 0.5, y: 0.14 + H + 0.58, p: 0.7, ns: 4, cell: 0.18 });
  K.box(roofD, 0.62, 0.04, 0.26, 0, 0.14 + H + 1.1, 0);
  K.at(0, 0, 0, 0);
  K.colonnade(stone, 0.7, 0.3, 0, 0.7, 3, 1, 0.045);
  K.done();
};

// ---------------------------------------------------------------- 臺北清真寺
// 1960 年落成：中央禮拜殿上面是綠色大圓頂，正面兩側各一座宣禮塔，外圍是連續拱圈的迴廊。
LM.mosque = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const ww = winTex('mosque', { nx: 8, ny: 1, frame: '#d9cfb4', glass: ['#3a4046', '#d9cfb4', '#42484e'], gx: 0.5, gy: 0.3, lit: 0.5, seed: 37 });
  const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
  const m = { white: c.stdMat(0.88, 0.84, 0.72, { roughness: 0.75 }, [0.5, 0.45, 0.32]) };
  const dome = c.stdMat(0.22, 0.5, 0.36, { roughness: 0.4, metalness: 0.35 }, [0.08, 0.2, 0.14]);
  const gold = c.stdMat(0.9, 0.72, 0.24, { roughness: 0.35, metalness: 0.5 }, [0.7, 0.5, 0.1]);
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
  K.box(m.white, hu * 2, 0.14, hv * 2, 0, 0.07, 0);
  K.box(wall, hu * 1.7, 0.75, hv * 1.6, 0, 0.14 + 0.375, 0, { cell: [1.2, 0.75] });                // 外圍一層樓的迴廊
  K.box(m.white, hu * 1.74, 0.07, hv * 1.64, 0, 0.92, 0);
  K.colonnade(m.white, hu * 0.9, hv * 0.86, 0.14, 0.86, 12, 8, 0.03);
  K.box(wall, 2.5, 1.5, 2.3, 0, 0.14 + 0.75, -0.1, { cell: [1.2, 0.75] });                        // 中央禮拜殿
  K.box(m.white, 2.6, 0.08, 2.4, 0, 1.68, -0.1);
  const top = cupola(K, m, 0, -0.1, 1.72, 0.82, dome);
  K.cyl(gold, 0.006, 0.014, 0.3, 6, 0, top + 0.12, -0.1);
  for (const sx of [-1, 1]) {
    cupola(K, m, sx * hu * 0.62, -0.1, 0.96, 0.3, dome);                                          // 兩側的小圓頂
    // 宣禮塔
    const x = sx * 1.55, z = hv * 0.8;
    K.loft(wall, SQ, [[0, 0.2], [1.8, 0.17]], { x, z, cell: [0.4, 0.75] });
    K.box(m.white, 0.5, 0.05, 0.5, x, 1.8, z);
    K.ring(m.white, 0.24, 0.24, 1.82, 0.08, 0.02);
    K.cyl(wall, 0.11, 0.12, 0.45, 8, x, 2.05, z);
    K.add(dome, new T.SphereGeometry(0.14, 10, 8), x, 2.36, z, { sy: 1.2 });
    K.cyl(gold, 0.004, 0.012, 0.22, 6, x, 2.62, z);
  }
  K.box(dark, 0.5, 0.6, 0.05, 0, 0.44, hv * 0.8 + 0.01);
  K.cyl(dark, 0.25, 0.25, 0.05, 12, 0, 0.74, hv * 0.8 + 0.01, { rx: Math.PI / 2 });
  K.done();
};

// ---------------------------------------------------------------- 監察院
// 1915 年的巴洛克式官廳（原臺北州廳）：西北角的入口上面是大圓頂，兩翼沿著兩條路展開，紅磚配白色橫帶。
LM.control = (c) => {
  const K = Kit(c), m = brickMats(c), H = 1.35, cell = [1.6, H * 0.8];
  const dome = c.stdMat(0.3, 0.38, 0.4, { roughness: 0.45, metalness: 0.3 }, [0.08, 0.1, 0.11]);
  const wing = (x0, x1, z0, z1, h) => { const sx = x1 - x0, sz = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2; K.box(m.brick, sx, h, sz, x, h / 2, z, { cell }); K.box(m.white, sx + 0.06, 0.08, sz + 0.06, x, h + 0.04, z); K.box(m.roof, sx - 0.1, 0.24, sz - 0.1, x, h + 0.18, z); K.box(m.white, sx + 0.05, 0.18, sz + 0.05, x, 0.09, z); };
  wing(1.0, 13.0, -0.3, 1.9, H);                       // 北翼：沿著路往東
  wing(-1.0, 1.6, 1.0, 6.3, H);                        // 西翼：往南
  wing(11.6, 13.4, -0.5, 2.2, H + 0.3);                // 北翼尽頭的塔樓
  wing(-1.2, 3.6, 5.6, 8.4, H + 0.2);                  // 西翼尽頭的樓
  cupola(K, m, 12.5, 0.85, H + 0.6, 0.5, dome);
  cupola(K, m, 1.2, 7.0, H + 0.5, 0.6, dome);
  // 轉角的入口：八角形的門廳、兩側小塔、上面是大圓頂
  K.cyl(m.brick, 1.7, 1.7, H + 0.5, 8, 0.3, (H + 0.5) / 2, 0.5, { ry: Math.PI / 8, flat: true, cell });
  K.cyl(m.white, 1.78, 1.78, 0.1, 8, 0.3, H + 0.55, 0.5, { ry: Math.PI / 8, flat: true });
  cupola(K, m, 0.3, 0.5, H + 0.6, 1.15, dome);
  for (const [x, z] of [[-1.1, 1.3], [1.1, -0.9]]) { K.loft(m.brick, chamfer(0.3), [[0, 0.36], [H + 0.9, 0.36]], { x, z, cell }); cupola(K, m, x, z, H + 0.9, 0.3, dome); }
  // 朝西北的門廊：四根柱子、三角形山牆
  K.at(-0.75, 0, -0.55, -Math.PI * 0.75);
  K.box(m.white, 1.5, 0.1, 0.7, 0, 0.05, 0.35);
  for (let i = 0; i < 4; i++) K.rod(m.white, V3(L(-0.6, 0.6, i / 3), 0.1, 0.6), V3(L(-0.6, 0.6, i / 3), 1.0, 0.6), 0.05);
  K.box(m.white, 1.5, 0.1, 0.7, 0, 1.05, 0.35);
  K.box(m.dark, 0.5, 0.7, 0.05, 0, 0.45, 0.02);
  K.at(0, 0, 0, 0);
  K.done();
};

// 一棟方盒子樓：牆、勒腳、簷口與屋頂。m = { wall, trim, roof }
function block(K, m, x0, x1, z0, z1, h, cell) {
  const sx = x1 - x0, sz = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  K.box(m.wall, sx, h, sz, x, h / 2, z, { cell });
  K.box(m.trim, sx + 0.06, 0.08, sz + 0.06, x, h + 0.04, z);
  K.box(m.roof, sx - 0.12, 0.14, sz - 0.12, x, h + 0.13, z);
  K.box(m.trim, sx + 0.05, 0.16, sz + 0.05, x, 0.08, z);
}

// ---------------------------------------------------------------- 臺北市政府
// 十二層的「雙十」形大樓：一道南北向的主體，兩道東西向的橫翼，中間夾著中庭；正門朝西對著市民廣場。
LM.cityhall = (c, S) => {
  const K = Kit(c), H = 4.8;
  const ww = winTex('cityhall', { nx: 8, ny: 8, frame: '#cfc8b6', glass: ['#3f5263', '#485c6d', '#37495a'], gx: 0.4, gy: 0.45, lit: 0.4, seed: 91 });
  const m = { wall: c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), trim: c.stdMat(0.84, 0.82, 0.76, { roughness: 0.7 }, [0.4, 0.36, 0.28]), roof: c.stdMat(0.4, 0.41, 0.42, { roughness: 0.7 }, [0.08, 0.08, 0.08]) };
  const glass = c.stdMat(0.3, 0.46, 0.56, { roughness: 0.2, metalness: 0.2 }, [0.7, 0.66, 0.5]);
  const cell = [2.4, 3.2];
  block(K, m, -1.95, 1.95, -13.35, 13.35, H, cell);
  for (const z of [3.7, -3.5]) { block(K, m, -7.3, 7.3, z - 1.2, z + 1.2, H, cell); for (const sx of [-1, 1]) block(K, m, sx * 7.3 - 0.9, sx * 7.3 + 0.9, z - 1.5, z + 1.5, H + 0.5, cell); }
  block(K, m, -5.4, 5.4, -2.3, 2.5, H * 0.72, cell);
  K.box(glass, 3.2, 0.3, 4.0, 0, H * 0.72 + 0.3, 0.1);                                             // 中庭的採光頂
  block(K, m, -1.5, 1.5, -1.6, 1.8, H + 0.9, cell);                                                // 中央高起的塔樓
  for (const sz of [-1, 1]) block(K, m, -1.6, 1.6, sz * 13.35 - 1.0, sz * 13.35 + 1.0, H + 0.4, cell);
  // 西側正門：挑高的門廊與雨遮
  K.box(m.trim, 1.4, 0.12, 4.2, -6.2, 1.3, 0.1);
  K.colonnade(m.trim, 0.6, 2.0, 0, 1.3, 1, 4, 0.1);
  K.box(glass, 0.1, 1.1, 3.6, -5.42, 0.65, 0.1);
  for (const z of [-0.6, 0.1, 0.8]) K.cyl(m.trim, 0.012, 0.02, 1.4, 6, -7.6, 0.7, z);              // 旗桿
  K.done();
};

// ---------------------------------------------------------------- 中山堂
// 1936 年的臺北公會堂：淺綠褐色面磚的四層樓，正面三個拱門上面是陽台，後面高起來的是大會堂的舞台。
LM.zhongshan = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const ww = winTex('judicial', { nx: 8, ny: 4, frame: '#b9b08a', glass: ['#2e3438', '#363c40', '#3d4347'], gx: 0.5, gy: 0.42, lit: 0.4, sill: '#d9d2b4', seed: 15 });
  const m = { wall: c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT), trim: c.stdMat(0.8, 0.77, 0.64, { roughness: 0.75 }, [0.45, 0.4, 0.28]), roof: c.stdMat(0.36, 0.36, 0.34, { roughness: 0.7 }, [0.07, 0.07, 0.06]) };
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
  const cell = [1.6, 1.5];
  block(K, m, -hu, hu * 0.55, -hv * 0.85, hv * 0.85, 1.9, cell);
  block(K, m, -hu * 0.75, -hu * 0.1, -hv * 0.6, hv * 0.6, 3.1, cell);                              // 舞台上方的高樓
  block(K, m, -hu * 0.1, hu * 0.5, -hv * 0.6, hv * 0.6, 2.4, cell);                                // 觀眾席
  block(K, m, hu * 0.55, hu, -hv * 0.6, hv * 0.6, 1.6, cell);                                      // 正面的門廳
  for (const sz of [-1, 1]) block(K, m, hu * 0.3, hu * 0.8, sz * hv - 0.5, sz * hv + 0.1 * sz + (sz > 0 ? 0 : 0.5), 1.3, cell);
  // 正面：三個拱門的車寄，上面是陽台與四根壁柱
  K.box(m.trim, 0.9, 0.7, 2.6, hu + 0.45, 0.35, 0);
  K.box(m.trim, 1.0, 0.08, 2.7, hu + 0.45, 0.74, 0);
  K.ring(m.trim, 0.45, 1.3, 0.78, 0.1, 0.03);
  for (const z of [-0.8, 0, 0.8]) { K.box(dark, 0.94, 0.36, 0.5, hu + 0.45, 0.18, z); K.cyl(dark, 0.25, 0.25, 0.94, 12, hu + 0.45, 0.36, z, { rz: Math.PI / 2 }); }
  for (const z of [-1.2, -0.4, 0.4, 1.2]) K.box(m.trim, 0.08, 0.8, 0.14, hu + 0.03, 1.2, z);
  K.done();
};

// ---------------------------------------------------------------- 臺大醫院舊館
// 1916 年起分期落成的紅磚醫院：前後兩道長長的病房樓以走廊相連，正面中央是有山牆與小圓頂的門廳，兩端各一座凸出的樓。
LM.ntuh = (c, S) => {
  const K = Kit(c), b = brickMats(c), H = 1.3, cell = [1.6, H * 0.8];
  const m = { wall: b.brick, trim: b.white, roof: b.roof };
  const dome = c.stdMat(0.3, 0.38, 0.4, { roughness: 0.45, metalness: 0.3 }, [0.08, 0.1, 0.11]);
  block(K, m, -8.4, 8.4, 1.4, 2.9, H, cell);
  block(K, m, -8.0, 8.4, -2.9, -1.4, H, cell);
  for (const x of [-5.2, 0, 5.2]) block(K, m, x - 0.5, x + 0.5, -1.4, 1.4, H * 0.85, cell);
  for (const sx of [-1, 1]) { block(K, m, sx * 8.0 - 0.7, sx * 8.0 + 0.7, 1.1, 3.3, H + 0.3, cell); K.at(sx * 8.0, 0, 2.2, 0); K.skirt(b.roof, { hu: 0.72, hv: 1.12, iu: 0.3, iv: 0.5, h: 0.4, y: H + 0.44, p: 0.8 }); K.at(0, 0, 0, 0); }
  // 正面的拱廊
  for (let i = 0; i <= 28; i++) { const x = L(-7.2, 7.2, i / 28); if (Math.abs(x) > 1.4) K.box(b.white, 0.07, H * 0.9, 0.07, x, H * 0.45, 2.96); }
  // 中央門廳：山牆、門廊與小圓頂
  block(K, m, -1.3, 1.3, 2.5, 3.7, H + 0.5, cell);
  K.at(0, 0, 3.1, Math.PI / 2);
  K.gable(b.white, b.white, { hu: 0.62, hv: 1.3, h: 0.45, y: H + 0.62, over: 0.02, p: 1 });
  K.at(0, 0, 0, 0);
  for (let i = 0; i < 4; i++) K.rod(b.white, V3(L(-0.75, 0.75, i / 3), 0.1, 4.15), V3(L(-0.75, 0.75, i / 3), H * 0.8, 4.15), 0.05);
  K.box(b.white, 1.9, 0.1, 0.6, 0, H * 0.8 + 0.05, 3.95);
  K.box(b.dark, 0.5, 0.7, 0.05, 0, 0.4, 3.71);
  cupola(K, b, 0, 2.6, H + 0.75, 0.42, dome);
  K.done();
};

// ---------------------------------------------------------------- 臺北郵局（北門郵局）
// 1930 年的古典式郵局：轉角是入口，兩翼沿著兩條路展開；下面兩層有通高的壁柱，上面是後來加蓋的樓層。
LM.post = (c) => {
  const K = Kit(c), H = 1.9, cell = [1.6, 1.9];
  const ww = winTex('post', { nx: 8, ny: 4, frame: '#d6cdb6', glass: ['#333a40', '#3b4248', '#2b3238'], gx: 0.5, gy: 0.4, lit: 0.45, seed: 95 });
  const m = { wall: c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT), trim: c.stdMat(0.86, 0.83, 0.74, { roughness: 0.75 }, [0.45, 0.4, 0.3]), roof: c.stdMat(0.4, 0.4, 0.38, { roughness: 0.7 }, [0.07, 0.07, 0.06]) };
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
  block(K, m, 0.6, 8.0, -0.35, 1.45, H, cell);
  block(K, m, -1.25, 0.75, 0.6, 5.8, H, cell);
  K.cyl(m.wall, 1.5, 1.5, H + 0.25, 8, 0, (H + 0.25) / 2, 0.45, { ry: Math.PI / 8, flat: true, cell });
  K.cyl(m.trim, 1.58, 1.58, 0.1, 8, 0, H + 0.3, 0.45, { ry: Math.PI / 8, flat: true });
  K.cyl(m.roof, 1.3, 1.4, 0.14, 8, 0, H + 0.42, 0.45, { ry: Math.PI / 8, flat: true });
  K.box(m.trim, 8.9, 0.07, 1.95, 4.0, H * 0.52, 0.55);                                              // 二樓上緣的腰線
  for (let i = 0; i <= 12; i++) K.box(m.trim, 0.1, H * 0.5, 0.06, L(1.6, 7.9, i / 12), H * 0.27, -0.37);   // 北面的通高壁柱
  for (let i = 0; i <= 8; i++) K.box(m.trim, 0.06, H * 0.5, 0.1, -1.27, H * 0.27, L(1.6, 5.7, i / 8));
  // 朝西北的入口門廊
  K.at(-0.75, 0, -0.55, -Math.PI * 0.75);
  K.box(m.trim, 1.8, 0.1, 0.8, 0, 0.05, 0.45);
  for (let i = 0; i < 4; i++) K.rod(m.trim, V3(L(-0.7, 0.7, i / 3), 0.1, 0.7), V3(L(-0.7, 0.7, i / 3), 0.95, 0.7), 0.055);
  K.box(m.trim, 1.8, 0.12, 0.8, 0, 1.0, 0.45);
  K.box(dark, 0.6, 0.7, 0.05, 0, 0.45, 0.1);
  K.at(0, 0, 0, 0);
  K.done();
};

// ---------------------------------------------------------------- 新莊體育館
// 圓形的體育館：一圈玻璃立面與斜柱，上面是銀色的大圓頂，頂端有採光的天窗。
LM.gym = (c, S) => {
  const K = Kit(c), R = S.hu;
  const gw = winTex('arena', { nx: 16, ny: 4, frame: '#b8c2c8', glass: ['#4d7088', '#567a92', '#466a82', '#5f839b'], gx: 0.1, gy: 0.16, lit: 0.5, litCols: ['#fff1c9', '#d9f2ff', '#ffe2a0'], seed: 61 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const metal = c.stdMat(0.8, 0.82, 0.85, { roughness: 0.35, metalness: 0.45, map: lineTex('dome', 4, 4, '#ffffff', '#a9afb8', 3) }, [0.14, 0.16, 0.2]);
  const rim = c.stdMat(0.62, 0.64, 0.68, { roughness: 0.5, metalness: 0.3 }, [0.3, 0.32, 0.4]);
  const sky = c.stdMat(0.5, 0.7, 0.8, { roughness: 0.15, metalness: 0.2 }, [0.7, 0.8, 0.9]);
  K.cyl(rim, R, R * 1.02, 0.25, 48, 0, 0.125, 0);
  K.cyl(glass, R * 0.94, R * 0.9, 1.5, 48, 0, 1.0, 0, { cell: [6.4, 1.5], open: true });
  K.cyl(rim, R * 1.03, R * 0.96, 0.22, 48, 0, 1.86, 0);
  const prof = [];
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; prof.push([Math.max(0.12, Math.cos(a)) * R * 0.99, 1.97 + Math.sin(a) * R * 0.42]); }
  K.lathe(metal, prof, 48, 0, 0, 0, { cell: [12, 5] });
  K.cyl(rim, R * 0.13, R * 0.14, 0.12, 24, 0, 1.97 + R * 0.42, 0);
  K.add(sky, new T.SphereGeometry(R * 0.11, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 2.03 + R * 0.42, 0, { sy: 0.5 });
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a);
    K.rod(rim, V3(sn * R * 1.0, 0.25, cs * R * 1.0), V3(sn * R * 0.96, 1.8, cs * R * 0.96), 0.05);
    if (i % 2 === 0) for (let k = 0; k + 1 < prof.length; k++) K.rod(rim, V3(sn * prof[k][0], prof[k][1] + 0.01, cs * prof[k][0]), V3(sn * prof[k + 1][0], prof[k + 1][1] + 0.01, cs * prof[k + 1][0]), 0.03);
  }
  K.done();
};

// ---------------------------------------------------------------- 臺北市立天文科學教育館
// 白色的展示大樓，屋頂有兩座觀測圓頂；旁邊一顆大球是宇宙劇場。
LM.astro = (c, S) => {
  const K = Kit(c), hu = 3.4, hv = 4.2;
  const ww = winTex('astro', { nx: 8, ny: 4, frame: '#e6e7e4', glass: ['#48606e', '#506a78', '#405864'], gx: 0.3, gy: 0.5, lit: 0.4, seed: 97 });
  const m = { wall: c.stdMat(1, 1, 1, { roughness: 0.6, map: ww.map, emissiveMap: ww.emis }, LIT), trim: c.stdMat(0.9, 0.9, 0.88, { roughness: 0.6 }, [0.4, 0.4, 0.38]), roof: c.stdMat(0.5, 0.51, 0.52, { roughness: 0.7 }, [0.08, 0.08, 0.08]) };
  const ball = c.stdMat(0.86, 0.88, 0.9, { roughness: 0.3, metalness: 0.45, map: lineTex('dome', 4, 4, '#ffffff', '#a9afb8', 3) }, [0.24, 0.26, 0.3]);
  const glass = c.stdMat(0.3, 0.46, 0.56, { roughness: 0.2, metalness: 0.2 }, [0.7, 0.66, 0.5]);
  const cell = [2.0, 1.6];
  block(K, m, -hu, hu, -hv, hv, 2.2, cell);
  block(K, m, -hu * 0.6, hu * 0.6, -hv * 0.5, hv * 0.7, 2.9, cell);
  K.box(glass, 2.4, 2.0, 0.1, 0, 1.0, hv + 0.02);
  for (const [x, z, r] of [[-1.0, 1.6, 0.55], [1.0, 0.2, 0.42]]) { K.cyl(m.trim, r, r, 0.3, 16, x, 3.2, z); K.add(ball, new T.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), x, 3.35, z); }
  // 宇宙劇場
  K.cyl(m.trim, 1.5, 1.7, 0.7, 32, 0.16, 0.35, -6.6);
  K.add(ball, new T.SphereGeometry(1.9, 32, 20), 0.16, 2.0, -6.6);
  block(K, m, -0.9, 1.2, -5.2, -hv, 1.2, cell);
  K.done();
};

// ---------------------------------------------------------------- 桃園機場第一航廈
// 1979 年啟用、2013 年改建：原本的方盒子兩側各加上一片往外往下垂的白色大屋頂，底下是整片斜玻璃。
LM.tpe1 = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const gw = winTex('tpe', { nx: 16, ny: 2, frame: '#c9d2d6', glass: ['#49687c', '#527286', '#426074', '#5b7b8f'], gx: 0.08, gy: 0.14, lit: 0.6, litCols: ['#fff1c9', '#ffe2a0', '#d9f2ff'], seed: 101 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const white = c.stdMat(0.93, 0.94, 0.94, { side: T.DoubleSide, roughness: 0.5, map: lineTex('panel2', 4, 2, '#ffffff', '#d8d8d4', 2) }, [0.4, 0.4, 0.42]);
  const grey = c.stdMat(0.6, 0.62, 0.64, { roughness: 0.6 }, [0.2, 0.2, 0.22]);
  const core = hv * 0.52;
  K.box(grey, hu * 2, 0.3, hv * 2, 0, 0.15, 0);
  K.box(glass, hu * 1.96, 2.3, core * 2, 0, 0.3 + 1.15, 0, { cell: [6.4, 2.3] });
  K.box(white, hu * 2, 0.25, core * 2 + 0.3, 0, 2.72, 0);
  K.box(grey, hu * 1.6, 0.3, core * 1.2, 0, 2.98, 0);
  for (const sd of [-1, 1]) {
    // 垂下來的大屋頂：從中央屋頂邊緣一路往外往下，尾端微微上揚
    K.grid(white, (s, t) => [L(-hu, hu, t), 2.85 - 2.0 * s + 0.75 * s * s * s, sd * (core + s * (hv - core + 0.6))], 10, 12, [0, 1, 0], (s, t) => [t * 8, s * 3]);
    // 屋頂底下的斜玻璃
    K.grid(glass, (s, t) => [L(-hu * 0.98, hu * 0.98, t), 0.3 + 1.9 * (1 - s), sd * (core + s * (hv - core) * 0.8)], 2, 2, [0, 0.4, sd], (s, t) => [t * hu * 2 / 6.4, 1 - s]);
    for (let i = 0; i <= 12; i++) K.rod(white, V3(L(-hu, hu, i / 12), 0.3, sd * (hv + 0.3)), V3(L(-hu, hu, i / 12), 1.5, sd * (hv + 0.45)), 0.07);
  }
  K.done();
};

// ---------------------------------------------------------------- 桃園機場第二航廈
// 2000 年啟用：整棟罩在一道弧形的銀色大屋頂下面，兩側是高高的玻璃立面。
LM.tpe2 = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const gw = winTex('tpe', { nx: 16, ny: 2, frame: '#c9d2d6', glass: ['#49687c', '#527286', '#426074', '#5b7b8f'], gx: 0.08, gy: 0.14, lit: 0.6, litCols: ['#fff1c9', '#ffe2a0', '#d9f2ff'], seed: 101 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const metal = c.stdMat(0.8, 0.82, 0.85, { side: T.DoubleSide, roughness: 0.35, metalness: 0.45, map: lineTex('dome', 4, 4, '#ffffff', '#a9afb8', 3) }, [0.14, 0.16, 0.2]);
  const grey = c.stdMat(0.6, 0.62, 0.64, { roughness: 0.6 }, [0.2, 0.2, 0.22]);
  const sky = c.stdMat(0.5, 0.7, 0.8, { roughness: 0.15, metalness: 0.2 }, [0.7, 0.8, 0.9]);
  K.box(grey, hu * 2, 0.3, hv * 2, 0, 0.15, 0);
  K.box(glass, hu * 1.9, 2.2, hv * 1.8, 0, 0.3 + 1.1, 0, { cell: [6.4, 2.2] });
  // 弧形屋頂：橫跨短邊的扁拱，兩端出挑
  const arch = (u) => 2.5 + 1.5 * Math.cos(u * Math.PI / 2);
  K.grid(metal, (s, t) => [L(-hu - 0.4, hu + 0.4, t), arch(L(-1, 1, s)), L(-hv - 0.8, hv + 0.8, s)], 16, 12, [0, 1, 0], (s, t) => [t * 6, s * 4]);
  for (const sx of [-1, 1]) { const P = []; for (let i = 0; i < 16; i++) { const a = L(-1, 1, i / 16), b = L(-1, 1, (i + 1) / 16), x = sx * hu * 0.95; P.push(x, 2.5, a * hv * 0.9, x, 2.5, b * hv * 0.9, x, arch(b) - 0.05, b * (hv + 0.8) * 0.9, x, 2.5, a * hv * 0.9, x, arch(b) - 0.05, b * (hv + 0.8) * 0.9, x, arch(a) - 0.05, a * (hv + 0.8) * 0.9); } for (let i = 0, n = P.length; i < n; i += 9) P.push(P[i], P[i + 1], P[i + 2], P[i + 6], P[i + 7], P[i + 8], P[i + 3], P[i + 4], P[i + 5]); K.tris(glass, P); }   // 兩端山牆的玻璃
  K.box(sky, hu * 1.5, 0.08, 1.2, 0, 4.0, 0);                                                    // 屋脊的採光帶
  for (let i = 0; i <= 10; i++) for (const sd of [-1, 1]) K.rod(metal, V3(L(-hu, hu, i / 10), 0.3, sd * (hv + 0.5)), V3(L(-hu, hu, i / 10), arch(sd * 0.95), sd * (hv + 0.8) * 0.95), 0.08);
  K.done();
};

// ---------------------------------------------------------------- 高鐵桃園站
// 青埔的高鐵站：月台在地下，地面上是十字形的玻璃站體，中央大廳上面蓋著一片出挑的白色平屋頂。
LM.thsr = (c) => {
  const K = Kit(c);
  const gw = winTex('tpe', { nx: 16, ny: 2, frame: '#c9d2d6', glass: ['#49687c', '#527286', '#426074', '#5b7b8f'], gx: 0.08, gy: 0.14, lit: 0.6, litCols: ['#fff1c9', '#ffe2a0', '#d9f2ff'], seed: 101 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const white = c.stdMat(0.93, 0.94, 0.94, { roughness: 0.5 }, [0.4, 0.4, 0.42]);
  const grey = c.stdMat(0.62, 0.63, 0.65, { roughness: 0.6 }, [0.2, 0.2, 0.22]);
  const orange = c.stdMat(0.92, 0.45, 0.12, { roughness: 0.5 }, [0.9, 0.4, 0.1]);
  K.box(grey, 15, 0.16, 3.8, 0, 0.08, 0); K.box(grey, 3.8, 0.16, 15, 0, 0.08, 0);
  K.box(glass, 14.4, 1.3, 3.4, 0, 0.16 + 0.65, 0, { cell: [6.4, 1.3] });
  K.box(glass, 3.4, 1.3, 14.4, 0, 0.16 + 0.65, 0, { cell: [6.4, 1.3] });
  K.box(white, 14.7, 0.12, 3.7, 0, 1.52, 0); K.box(white, 3.7, 0.12, 14.7, 0, 1.52, 0);
  K.box(glass, 7.0, 2.1, 7.0, 0, 0.16 + 1.05, 0, { cell: [6.4, 2.1] });                          // 中央大廳
  K.box(white, 9.4, 0.2, 9.4, 0, 2.46, 0);
  K.box(grey, 9.0, 0.1, 9.0, 0, 2.3, 0);
  K.colonnade(white, 4.4, 4.4, 0.16, 2.3, 4, 4, 0.09);
  K.box(orange, 2.4, 0.3, 0.08, 0, 1.95, 3.54);                                                  // 高鐵的橘色招牌
  K.done();
};

// ---------------------------------------------------------------- 樂天桃園棒球場
// 看台用資料裡原本的建築，這裡補上球場本身：草皮、紅土內野、壘包、界線與全壘打牆。本壘在東南角，外野朝西北。
LM.ballpark = (c) => {
  const K = Kit(c);
  const grass = c.stdMat(0.28, 0.56, 0.24, { roughness: 0.9 }, [0.1, 0.2, 0.08]);
  const grass2 = c.stdMat(0.24, 0.5, 0.21, { roughness: 0.9 }, [0.09, 0.18, 0.07]);
  const dirt = c.stdMat(0.66, 0.42, 0.26, { roughness: 0.95 }, [0.24, 0.15, 0.09]);
  const white = c.stdMat(0.95, 0.95, 0.93, { roughness: 0.7 }, [0.6, 0.6, 0.58]);
  const wall = c.stdMat(0.1, 0.3, 0.2, { roughness: 0.8 }, [0.04, 0.12, 0.08]);
  const Q = { th0: Math.PI, thL: Math.PI / 2 };                                                    // 外野在 -x、-z 那一個象限
  const fan = (mat, r, y) => K.cyl(mat, r, r, 0.04, 40, 0, y, 0, Q);
  K.at(0.6, 0, 0.6, 0);
  fan(dirt, 13.6, 0.1);                                                                            // 警戒區（連同本壘後方的紅土）
  fan(grass, 12.9, 0.115);
  for (let i = 0; i < 5; i++) fan(i % 2 ? grass : grass2, 11.5 - i * 1.6, 0.12 + i * 0.002);        // 割草的條紋
  K.at(0, 0, 0, 0);
  fan(dirt, 4.3, 0.14);                                                                            // 內野紅土
  K.box(grass, 2.3, 0.03, 2.3, -1.6, 0.155, -1.6);                                                // 內野草皮
  K.cyl(dirt, 0.28, 0.28, 0.05, 16, -1.37, 0.16, -1.37);                                           // 投手丘
  K.cyl(dirt, 0.4, 0.4, 0.04, 16, 0, 0.15, 0);                                                     // 本壘區
  for (const [x, z] of [[-2.74, 0], [-2.74, -2.74], [0, -2.74]]) K.box(white, 0.12, 0.04, 0.12, x, 0.17, z);   // 一、二、三壘
  K.box(white, 12.2, 0.03, 0.05, -6.1, 0.165, 0); K.box(white, 0.05, 0.03, 12.2, 0, 0.165, -6.1);  // 界線
  for (let i = 0; i < 24; i++) {                                                                    // 全壘打牆
    const a0 = Math.PI + i / 24 * Math.PI / 2, a1 = Math.PI + (i + 1) / 24 * Math.PI / 2, r = 12.3;
    K.rod(wall, V3(Math.sin(a0) * r, 0.3, Math.cos(a0) * r), V3(Math.sin(a1) * r, 0.3, Math.cos(a1) * r), 0.16);
  }
  for (const [x, z] of [[-12.3, 0], [0, -12.3]]) K.cyl(c.stdMat(0.95, 0.85, 0.2, {}, [0.8, 0.7, 0.1]), 0.03, 0.03, 1.6, 6, x, 0.9, z);   // 全壘打標竿
  // 看台：沿一壘側（南）與三壘側（東）兩道階梯座位，本壘後方轉角相接；最上面是包廂層與遮棚
  const seat = [c.stdMat(0.16, 0.34, 0.62, { roughness: 0.8 }, [0.06, 0.12, 0.22]), c.stdMat(0.72, 0.16, 0.2, { roughness: 0.8 }, [0.26, 0.06, 0.07])];
  const conc = c.stdMat(0.74, 0.73, 0.7, { roughness: 0.85 }, [0.24, 0.23, 0.2]);
  const sw = winTex('stand', { nx: 8, ny: 2, frame: '#b9b4a8', glass: ['#3a4650', '#44505a'], gx: 0.3, gy: 0.4, lit: 0.6, seed: 111 });
  const fac = c.stdMat(1, 1, 1, { roughness: 0.7, map: sw.map, emissiveMap: sw.emis }, LIT);
  const roofW = c.stdMat(0.93, 0.94, 0.95, { roughness: 0.5 }, [0.4, 0.4, 0.42]);
  const NR = 7, d0 = 1.0, dd = 0.38, len = 11.5;
  for (let k = 0; k < NR; k++) {
    const off = d0 + k * dd + dd / 2, h = 0.35 + k * 0.33, m = seat[k < 4 ? 0 : 1];
    K.box(m, len + off, h, dd, -len / 2 + off / 2, h / 2, off);                                    // 南側（沿 x）
    K.box(m, dd, h, len + off - dd, off, h / 2, -len / 2 + off / 2 - dd / 2);                      // 東側（沿 z）
  }
  const back = d0 + NR * dd, top = 0.35 + NR * 0.33;
  K.box(fac, len + back + 0.9, top + 0.9, 0.9, -len / 2 + back / 2 + 0.45, (top + 0.9) / 2, back + 0.45, { cell: [1.6, 1.0] });
  K.box(fac, 0.9, top + 0.9, len + back, back + 0.45, (top + 0.9) / 2, -len / 2 + back / 2, { cell: [1.6, 1.0] });
  K.box(roofW, len + back + 1.0, 0.08, 1.4, -len / 2 + back / 2 + 0.4, top + 1.5, back + 0.05, { rx: -0.1 });      // 遮棚
  K.box(roofW, 1.4, 0.08, len + back, back + 0.05, top + 1.5, -len / 2 + back / 2, { rz: 0.1 });
  for (let i = 0; i <= 8; i++) { K.rod(roofW, V3(L(-len, back, i / 8), top + 0.9, back + 0.3), V3(L(-len, back, i / 8), top + 1.45, back + 0.3), 0.04); K.rod(roofW, V3(back + 0.3, top + 0.9, L(-len, back, i / 8)), V3(back + 0.3, top + 1.45, L(-len, back, i / 8)), 0.04); }
  K.box(conc, 1.6, 0.5, 1.6, 0.3, 0.25, 0.3);                                                     // 本壘後方的擋網基座
  // 四座照明塔
  for (const [x, z] of [[-len, back + 1.2], [-len * 0.4, back + 1.2], [back + 1.2, -len], [back + 1.2, -len * 0.4]]) { K.cyl(conc, 0.05, 0.08, 4.6, 8, x, 2.3, z); K.box(roofW, x > 0 ? 0.1 : 1.0, 0.6, x > 0 ? 1.0 : 0.1, x, 4.7, z); }
  K.done();
};

// ---------------------------------------------------------------- 陶朱隱園
// 信義區的住宅大樓（約 93 公尺、21 層）：每一層比下一層多轉 4.5 度，整棟扭了 90 度，像 DNA 的雙螺旋；每層陽台都種滿樹。
LM.agora = (c) => {
  const K = Kit(c);
  const white = c.stdMat(0.93, 0.93, 0.91, { roughness: 0.55 }, [0.36, 0.36, 0.34]);
  const gw = winTex('agora', { nx: 12, ny: 1, frame: '#d8dcd9', glass: ['#3f5f6c', '#486976', '#375662'], gx: 0.12, gy: 0.1, lit: 0.5, seed: 121 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const green = [c.stdMat(0.22, 0.48, 0.2, { roughness: 0.9 }, [0.05, 0.12, 0.05]), c.stdMat(0.3, 0.55, 0.22, { roughness: 0.9 }, [0.07, 0.14, 0.05])];
  const stone = c.stdMat(0.7, 0.7, 0.68, { roughness: 0.8 }, [0.22, 0.22, 0.2]);
  K.cyl(stone, 3.2, 3.3, 0.3, 32, 0, 0.15, 0);
  K.cyl(green[0], 3.0, 3.0, 0.06, 32, 0, 0.33, 0);
  K.cyl(white, 0.62, 0.62, 9.4, 16, 0, 4.7, 0);                                                    // 中央的核心筒
  const FH = 0.43, N = 21;
  for (let i = 0; i < N; i++) {
    const a = i * 4.5 * Math.PI / 180, y = 0.36 + i * FH, cs = Math.cos(a), sn = Math.sin(a);
    K.box(white, 5.3, 0.09, 2.1, 0, y + FH - 0.045, 0, { ry: a });                                 // 樓板
    K.box(glass, 4.5, FH - 0.09, 1.5, 0, y + (FH - 0.09) / 2, 0, { ry: a, cell: [4.5, FH] });
    // 兩端與兩側陽台上的樹
    for (const [u, v, r] of [[2.4, 0.6, 0.2], [2.4, -0.6, 0.17], [-2.4, 0.6, 0.17], [-2.4, -0.6, 0.2], [1.2, 0.9, 0.13], [-1.2, -0.9, 0.13]]) {
      const x = u * cs + v * sn, z = -u * sn + v * cs;
      K.add(green[(i + (u > 0 ? 0 : 1)) % 2], new T.IcosahedronGeometry(r, 0), x, y + FH + r * 0.7, z, { sy: 1.2, flat: true });
    }
  }
  const yt = 0.36 + N * FH, at = N * 4.5 * Math.PI / 180;
  K.box(white, 5.3, 0.12, 2.1, 0, yt + 0.06, 0, { ry: at });
  K.box(c.stdMat(0.12, 0.16, 0.24, { roughness: 0.3, metalness: 0.4 }, [0.04, 0.05, 0.08]), 4.2, 0.05, 1.7, 0, yt + 0.5, 0, { ry: at });   // 屋頂的太陽能棚
  for (const u of [-1.8, 0, 1.8]) for (const v of [-0.7, 0.7]) K.cyl(white, 0.03, 0.03, 0.4, 6, u * Math.cos(at) + v * Math.sin(at), yt + 0.3, -u * Math.sin(at) + v * Math.cos(at));
  K.done();
};

// ---------------------------------------------------------------- 臺北田徑場
// 橢圓形的田徑場：一圈階梯看台（東西兩側比較高、上面有白色遮棚），中間是紅色跑道和草地球場，四角有照明塔。
LM.stadium = (c, S) => {
  const K = Kit(c), a = S.hu, b = S.hv, ia = a - 3.1, ib = b - 1.35, TAU = Math.PI * 2;
  const seat = c.stdMat(0.2, 0.42, 0.72, { roughness: 0.8, map: tileTex() }, [0.07, 0.14, 0.24]);
  const wall = c.stdMat(0.8, 0.8, 0.78, { side: T.DoubleSide, roughness: 0.7, map: lineTex('panel', 6, 6, '#ffffff', '#b8bcc0', 2) }, [0.3, 0.3, 0.28]);
  const roofW = c.stdMat(0.95, 0.95, 0.96, { side: T.DoubleSide, roughness: 0.5 }, [0.45, 0.45, 0.47]);
  const track = c.stdMat(0.7, 0.3, 0.22, { roughness: 0.9 }, [0.24, 0.1, 0.07]);
  const grass = c.stdMat(0.28, 0.56, 0.24, { roughness: 0.9 }, [0.1, 0.2, 0.08]);
  const white = c.stdMat(0.95, 0.95, 0.93, { roughness: 0.7 }, [0.6, 0.6, 0.58]);
  const top = (ang) => 0.9 + 1.9 * Math.pow(Math.abs(Math.sin(ang)), 1.3);                    // 看台頂的高度：兩側高、兩端低
  K.grid(seat, (s, t) => { const g = t * TAU; return [Math.sin(g) * L(ia, a - 0.3, s), 0.3 + s * (top(g) - 0.3), Math.cos(g) * L(ib, b - 0.3, s)]; }, 8, 72, [0, 1, 0], (s, t) => [t * 60, s * 4]);
  K.grid(wall, (s, t) => { const g = t * TAU; return [Math.sin(g) * (a - 0.3 + 0.3 * (1 - s)), s * (top(g) + 0.25), Math.cos(g) * (b - 0.3 + 0.3 * (1 - s))]; }, 2, 72, [0, 1, 0], (s, t) => [t * 40, s * 1.5]);
  K.cyl(wall, 1, 1, 0.3, 64, 0, 0.15, 0, { sx: ia, sz: ib, open: true });
  for (const sx of [-1, 1]) {                                                                  // 東西兩側的遮棚
    K.grid(roofW, (s, t) => { const g = sx * Math.PI / 2 + L(-0.95, 0.95, t); return [Math.sin(g) * L(a + 0.3, a - 2.7, s), top(g) + 0.9 + 0.55 * s, Math.cos(g) * L(b + 0.3, b - 1.2, s)]; }, 3, 24, [0, 1, 0]);
    for (let i = 0; i <= 10; i++) { const g = sx * Math.PI / 2 + L(-0.95, 0.95, i / 10); K.rod(roofW, V3(Math.sin(g) * a, top(g), Math.cos(g) * b), V3(Math.sin(g) * (a + 0.25), top(g) + 0.92, Math.cos(g) * (b + 0.25)), 0.05); }
  }
  K.cyl(track, 1, 1, 0.04, 64, 0, 0.1, 0, { sx: ia - 0.15, sz: ib - 0.15 });
  K.cyl(grass, 1, 1, 0.04, 64, 0, 0.115, 0, { sx: ia - 1.25, sz: ib - 1.25 });
  K.ring(white, 3.3, 5.2, 0.135, 0.01, 0.05);
  K.box(white, 6.6, 0.01, 0.05, 0, 0.14, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.cyl(wall, 0.06, 0.09, 4.6, 8, sx * (a - 0.4), 2.3, sz * (b - 2.6)); K.box(roofW, 0.9, 0.6, 0.1, sx * (a - 0.4), 4.8, sz * (b - 2.6), { ry: sx * sz * 0.8 }); }
  K.done();
};

// ---------------------------------------------------------------- 臺大總圖書館
// 椰林大道盡頭的圖書館（1998 年）：淺褐色面磚、成排的拱窗，正面中央是高起的門樓與大拱門，朝西對著椰林大道。
LM.ntulib = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv, H = 1.7;
  const ww = winTex('ntu', { nx: 8, ny: 4, frame: '#b79a7c', glass: ['#2e353b', '#363d43', '#3d444a'], gx: 0.5, gy: 0.36, lit: 0.5, sill: '#d9cdb8', seed: 131 });
  const m = { wall: c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT), trim: c.stdMat(0.85, 0.8, 0.7, { roughness: 0.75 }, [0.45, 0.4, 0.3]), roof: c.stdMat(0.5, 0.3, 0.24, { roughness: 0.6, map: tileTex() }, [0.14, 0.08, 0.06]) };
  const roofD = c.stdMat(0.4, 0.24, 0.19, { side: T.DoubleSide, roughness: 0.65 }, [0.12, 0.07, 0.05]);
  const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
  const cell = [1.6, H * 0.8];
  block(K, m, -hu, hu, -hv, hv * 0.35, H, cell);
  for (const sx of [-1, 1]) { block(K, m, sx * hu - 1.3 * (sx > 0 ? 1 : 0), sx * hu + 1.3 * (sx > 0 ? 0 : 1), hv * 0.35, hv * 0.8, H, cell); K.at(sx * (hu - 0.65), 0, hv * 0.3, 0); K.skirt(m.roof, { hu: 0.85, hv: hv * 0.55, iu: 0.1, iv: hv * 0.3, h: 0.5, y: H + 0.2, p: 1, fascia: roofD, cell: 0.2 }); K.at(0, 0, 0, 0); }
  K.at(0, 0, -hv * 0.32, 0);
  K.skirt(m.roof, { hu: hu + 0.1, hv: hv * 0.7, iu: hu * 0.7, iv: 0.3, h: 0.7, y: H + 0.2, p: 1, fascia: roofD, cell: 0.2 });
  K.at(0, 0, 0, 0);
  // 正面中央的門樓：大拱門、山牆
  block(K, m, -1.5, 1.5, hv * 0.35, hv * 0.95, H + 0.8, cell);
  K.at(0, 0, hv * 0.65, Math.PI / 2);
  K.gable(m.roof, m.wall, { hu: hv * 0.3 + 0.1, hv: 1.6, h: 0.7, y: H + 1.0, over: 0.08, ridge: roofD, p: 1, cell: 0.2 });
  K.at(0, 0, 0, 0);
  K.box(dark, 1.3, 1.1, 0.06, 0, 0.55, hv * 0.95 + 0.01); K.cyl(dark, 0.65, 0.65, 0.06, 16, 0, 1.1, hv * 0.95 + 0.01, { rx: Math.PI / 2 });
  K.stairs(m.trim, 2.6, 0.2, 3, 0.1, 0, 0, hv * 0.95);
  for (let i = 0; i < 10; i++) for (const sx of [-1, 1]) { const x = sx * L(1.9, hu - 1.6, i / 9); K.box(dark, 0.22, 0.5, 0.04, x, 0.45, hv * 0.35 + 0.01); K.cyl(dark, 0.11, 0.11, 0.04, 10, x, 0.7, hv * 0.35 + 0.01, { rx: Math.PI / 2 }); }   // 一樓的拱窗
  K.done();
};

// ---------------------------------------------------------------- 松山機場航廈
// 市區裡的機場：中央是第一航廈（國際線）與屋頂上的塔台，東邊接第二航廈（國內線），北側一排空橋對著停機坪，正面朝南。
LM.tsa = (c) => {
  const K = Kit(c);
  const ww = winTex('tsa', { nx: 8, ny: 3, frame: '#d8d4c8', glass: ['#3c5566', '#456070', '#34505f'], gx: 0.2, gy: 0.4, lit: 0.6, seed: 141 });
  const m = { wall: c.stdMat(1, 1, 1, { roughness: 0.65, map: ww.map, emissiveMap: ww.emis }, LIT), trim: c.stdMat(0.9, 0.89, 0.85, { roughness: 0.65 }, [0.45, 0.43, 0.38]), roof: c.stdMat(0.55, 0.56, 0.57, { roughness: 0.7 }, [0.1, 0.1, 0.1]) };
  const glass = c.stdMat(0.25, 0.4, 0.5, { roughness: 0.2, metalness: 0.2 }, [0.7, 0.66, 0.5]);
  const cell = [2.4, 1.8];
  block(K, m, -8.1, 8.1, -4.3, 4.3, 1.8, cell);                                                // 第一航廈
  block(K, m, -5.0, 5.0, -2.6, 2.6, 2.5, cell);
  block(K, m, 8.1, 27.9, -4.7, -0.7, 1.3, cell);                                               // 第二航廈
  block(K, m, -16.4, -8.1, -4.1, -3.0, 0.8, cell);
  K.box(m.trim, 13.0, 0.14, 1.8, 0, 1.25, 5.2);                                                // 正面的大雨遮
  K.colonnade(m.trim, 6.2, 0.01, 0, 1.2, 8, 1, 0.09);
  K.box(glass, 12.0, 1.0, 0.1, 0, 0.6, 4.33);
  // 塔台
  K.cyl(m.trim, 0.42, 0.5, 2.0, 12, 0, 3.5, -1.2);
  K.cyl(m.roof, 0.7, 0.46, 0.25, 12, 0, 4.62, -1.2);
  K.cyl(glass, 0.78, 0.66, 0.5, 12, 0, 5.0, -1.2);
  K.cyl(m.roof, 0.6, 0.84, 0.14, 12, 0, 5.32, -1.2);
  K.cyl(m.trim, 0.015, 0.03, 0.9, 6, 0, 5.85, -1.2);
  // 北側的空橋
  for (const x of [-2.9, 2.4, 8.5, 15.5, 22.4, 27.9]) { K.box(m.trim, 0.45, 0.4, 2.6, x, 0.75, -5.8); K.cyl(m.roof, 0.3, 0.3, 0.5, 10, x, 0.75, -7.2); K.box(m.roof, 0.12, 0.55, 0.12, x, 0.28, -6.4); }
  K.done();
};

// ---------------------------------------------------------------- 臺中國家歌劇院（中區）
// 伊東豊雄設計（2016 年）：方盒子的外牆被一個個葫蘆形的曲面「聲音涵洞」切開，露出整片玻璃；屋頂是起伏的白色小丘與花園。
LM.opera = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv, H = 3.3;
  const wall = c.stdMat(0.86, 0.86, 0.84, { roughness: 0.7 }, [0.3, 0.3, 0.29]);
  const gw = winTex('opera', { nx: 12, ny: 6, frame: '#7f95a0', glass: ['#3f5a68', '#486472', '#37515e'], gx: 0.08, gy: 0.08, lit: 0.7, litCols: ['#ffe2a0', '#fff1c9', '#ffd27a'], seed: 151 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const green = c.stdMat(0.3, 0.55, 0.26, { roughness: 0.9 }, [0.08, 0.14, 0.07]);
  const white = c.stdMat(0.95, 0.95, 0.94, { roughness: 0.5 }, [0.4, 0.4, 0.4]);
  const stone = c.stdMat(0.72, 0.72, 0.7, { roughness: 0.8 }, [0.22, 0.22, 0.2]);
  K.box(stone, hu * 2 + 1.6, 0.12, hv * 2 + 2.4, 0, 0.06, 0.4);
  K.box(wall, hu * 2, H, hv * 2, 0, 0.12 + H / 2, 0);
  // 外牆上的葫蘆形玻璃：上下兩個橢圓疊在一起，一個大一個小，相鄰的上下顛倒
  const gourd = (x, z, ry, w, flip) => {
    const big = H * 0.36, small = H * 0.24, yb = flip ? 0.12 + H - big * 0.95 : 0.12 + big * 0.95, ys = flip ? 0.12 + small * 0.9 : 0.12 + H - small * 0.9;
    K.cyl(glass, 1, 1, 0.08, 28, x, yb, z, { rx: Math.PI / 2, ry, sx: w, sz: big, cell: [1.2, 1.2] });
    K.cyl(glass, 1, 1, 0.08, 24, x, ys, z, { rx: Math.PI / 2, ry, sx: w * 0.62, sz: small, cell: [1.2, 1.2] });
    K.box(glass, w * 0.7, Math.abs(yb - ys), 0.08, x, (yb + ys) / 2, z, { ry, cell: [1.2, 1.2] });
  };
  for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) gourd(L(-hu * 0.78, hu * 0.78, i / 4), sd * (hv + 0.02), sd > 0 ? 0 : Math.PI, 0.95, (i + (sd > 0 ? 0 : 1)) % 2 === 1);
  for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) gourd(sd * (hu + 0.02), L(-hv * 0.62, hv * 0.62, i / 2), sd * Math.PI / 2, 0.85, i % 2 === 1);
  // 屋頂：女兒牆、花園，以及幾座圓滾滾的白色通風塔
  K.ring(wall, hu - 0.06, hv - 0.06, 0.12 + H, 0.22, 0.12);
  K.box(green, hu * 1.86, 0.06, hv * 1.8, 0, 0.12 + H + 0.03, 0);
  for (const [x, z, r] of [[-3.6, 0.8, 0.9], [-1.2, -1.0, 1.1], [1.6, 0.9, 0.85], [3.8, -0.7, 1.0], [0.2, 1.6, 0.6]]) K.add(white, new T.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), x, 0.12 + H + 0.05, z, { sy: 0.75 });
  K.box(white, 2.4, 1.0, 2.0, -4.0, 0.12 + H + 0.5, -1.6);                                         // 大劇院的舞台塔
  K.box(c.stdMat(0.3, 0.5, 0.6, { roughness: 0.2 }, [0.2, 0.3, 0.36]), hu * 1.4, 0.03, 1.4, 0, 0.14, hv + 1.4);   // 前廣場的水池
  K.done();
};

// ---------------------------------------------------------------- 高雄 85 大樓（南區）
// 1997 年完工，高 347.5 公尺（含天線 378）：兩支 35 層的塔樓在上面合成一支，中間留一個大洞，造型像「高」字。
LM.tuntex = (c, S) => {
  const K = Kit(c), hu = S.hu, hv = S.hv;
  const gw = winTex('tuntex', { nx: 8, ny: 8, frame: '#c8d0d2', glass: ['#48687a', '#517283', '#405f70', '#5a7b8c'], gx: 0.22, gy: 0.3, lit: 0.35, seed: 161 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.3, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const trim = c.stdMat(0.86, 0.87, 0.86, { roughness: 0.55 }, [0.45, 0.45, 0.42]);
  const roof = c.stdMat(0.22, 0.36, 0.34, { roughness: 0.5, metalness: 0.2 }, [0.06, 0.1, 0.1]);
  const cell = [2.4, 3.2], C = chamfer(0.12);
  K.box(glass, hu * 2, 3.6, hv * 2, 0, 1.8, 0, { cell });                                          // 裙樓
  K.box(trim, hu * 2 + 0.1, 0.14, hv * 2 + 0.1, 0, 3.67, 0);
  for (const sx of [-1, 1]) { K.loft(glass, C, [[3.7, 2.3, 2.7], [14.2, 2.3, 2.7]], { x: sx * 4.5, cell }); K.box(trim, 0.2, 10.5, 0.2, sx * 2.2, 8.9, 2.7); K.box(trim, 0.2, 10.5, 0.2, sx * 2.2, 8.9, -2.7); }   // 兩支塔腳
  K.loft(trim, C, [[14.2, 6.9, 2.8], [14.45, 6.9, 2.8]]);
  K.loft(glass, C, [[14.45, 6.8, 2.7], [17.4, 6.0, 2.7]], { cell });                                // 合起來的那一段（「高」字的橫樑）
  K.loft(trim, C, [[17.4, 6.1, 2.8], [17.6, 6.1, 2.8]]);
  K.loft(glass, C, [[17.6, 3.3, 2.6], [30.2, 3.3, 2.6]], { cell });                                 // 中央主塔
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(trim, 0.22, 12.6, 0.22, sx * 3.25, 23.9, sz * 2.55);
  let y = 30.2;
  for (const [h, a, b] of [[0.2, 3.5, 2.8], [2.2, 2.7, 2.2], [0.16, 2.9, 2.4], [1.6, 2.0, 1.7], [0.14, 2.2, 1.9], [1.1, 1.3, 1.2]]) { K.loft(h < 0.3 ? trim : glass, C, [[y, a, b], [y + h, a, b]], { cell }); y += h; }
  K.at(0, 0, 0, 0);
  K.skirt(roof, { hu: 1.5, hv: 1.4, iu: 0.15, iv: 0.15, h: 1.1, y, p: 1.2, cell: 0.3 });               // 塔頂的尖帽
  K.cyl(trim, 0.03, 0.12, 37.8 - y - 1.1, 8, 0, y + 1.1 + (37.8 - y - 1.1) / 2, 0);                 // 天線
  K.done();
};

// ---------------------------------------------------------------- 赤崁樓（南區）
// 臺南最有名的古蹟：荷蘭人 1653 年建的普羅民遮城，城基上現在是兩座並排的閩式樓閣，南邊海神廟、北邊文昌閣；紅牆、橘紅瓦、重簷歇山頂。
LM.chihkan = (c) => {
  const K = Kit(c), tt = tileTex();
  const m = {
    base: c.stdMat(0.62, 0.3, 0.22, { roughness: 0.85, map: lineTex('brick', 4, 12, '#ffffff', '#c9b0a6', 2) }, [0.3, 0.14, 0.1]),
    wall: c.stdMat(0.9, 0.86, 0.78, { roughness: 0.75 }, [0.5, 0.42, 0.3]),
    col: c.stdMat(0.62, 0.13, 0.09, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
    beam: c.stdMat(0.16, 0.38, 0.34, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
    tile: c.stdMat(0.86, 0.4, 0.17, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
    tileD: c.stdMat(0.64, 0.27, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
    ridge: c.stdMat(0.22, 0.5, 0.42, { roughness: 0.5 }, [0.08, 0.22, 0.18]),
  };
  const stone = c.stdMat(0.74, 0.72, 0.66, { roughness: 0.85 }, [0.25, 0.22, 0.17]);
  for (const [x, z] of [[-0.28, 0.93], [0.28, -0.95]]) {
    K.at(x, 0, z, 0);
    K.loft(m.base, SQ, [[0, 1.12, 0.92], [0.42, 1.06, 0.87]], { cell: [0.3, 0.42] });               // 紅磚城基
    K.ring(m.beam, 1.03, 0.84, 0.42, 0.07, 0.025);
    K.stairs(stone, 0.5, 0.42, 6, 0.07, 0, 0, 0.87);
    K.at(x, 0.42, z, 0);
    hall(K, m, { hu: 0.8, hv: 0.62, y0: 0, H: 0.42, nu: 4, nv: 3, r: 0.026, ov: 0.26, gh: 0.3, dbl: true, H2: 0.3, swallow: true });
  }
  // 海神廟前面的九座贔屭碑
  K.at(0, 0, 0, 0);
  for (let i = 0; i < 9; i++) { const x = L(-1.2, 0.7, i / 8); K.box(stone, 0.09, 0.26, 0.03, x, 0.2, 2.05); K.box(stone, 0.12, 0.07, 0.16, x, 0.035, 2.05); }
  K.done();
};

// ---------------------------------------------------------------- 佛光山佛陀紀念館（南區）
// 中軸線由西北往東南：最後面是坐在高臺上的銅色大佛，前面是覆缽塔造型的本館和四個角落的四聖塔，
// 再往前是成佛大道，兩旁各四座中國式的七層塔，用長廊串起來。基地是斜坡，每一塊各自貼著地面（S.gh）。
LM.foguang = (c, S) => {
  const K = Kit(c), gh = S.gh || (() => 0);
  const sand = c.stdMat(0.8, 0.68, 0.5, { roughness: 0.85, map: lineTex('fgs', 6, 6, '#ffffff', '#d8c8ae', 2) }, [0.4, 0.3, 0.18]);
  const sandD = c.stdMat(0.66, 0.54, 0.38, { roughness: 0.85 }, [0.3, 0.22, 0.12]);
  const bronze = c.stdMat(0.56, 0.42, 0.24, { roughness: 0.42, metalness: 0.55 }, [0.5, 0.36, 0.16]);
  const gold = c.stdMat(0.86, 0.68, 0.28, { roughness: 0.35, metalness: 0.6 }, [0.6, 0.45, 0.15]);
  const wall = c.stdMat(0.88, 0.78, 0.6, { roughness: 0.8 }, [0.5, 0.4, 0.24]);
  const eave = c.stdMat(0.42, 0.28, 0.18, { roughness: 0.6 }, [0.14, 0.09, 0.05]);
  const dark = c.stdMat(0.3, 0.2, 0.14, { roughness: 0.7 }, [0.3, 0.2, 0.08]);
  const sph = (mat, r, sx, sy, sz, x, y, z) => K.add(mat, new T.SphereGeometry(r, 20, 14).scale(sx, sy, sz), x, y, z);
  // 覆缽塔：方座、半球、平頭、相輪
  const stupa = (x, y, z, r) => {
    K.cyl(sand, r * 1.0, r * 1.08, r * 0.35, 28, x, y + r * 0.175, z);
    K.lathe(sand, [[r, 0], [r * 0.98, r * 0.3], [r * 0.86, r * 0.62], [r * 0.62, r * 0.88], [r * 0.3, r * 1.02], [0.001, r * 1.06]], 28, x, y + r * 0.35, z, { cell: [8, 2] });
    K.box(sandD, r * 0.42, r * 0.22, r * 0.42, x, y + r * 1.5, z);
    K.cyl(gold, r * 0.03, r * 0.16, r * 0.8, 10, x, y + r * 2.0, z);
    sph(gold, r * 0.09, 1, 1, 1, x, y + r * 2.42, z);
  };
  // 大佛的高臺與後方的建築
  let y0 = gh(0, -21.5);
  K.box(sandD, 7, 1.6 + 2, 5, 0, y0 + 0.8 - 1, -25.7);
  K.loft(sand, SQ, [[y0 - 2, 2.7, 2.7], [y0 + 4.2, 2.3, 2.3], [y0 + 4.5, 2.5, 2.5], [y0 + 4.8, 2.5, 2.5]], { z: -21.5, cell: [1.5, 1.5] });
  K.box(sandD, 5, 0.06, 5, 0, y0 + 4.83, -21.5);
  K.cyl(bronze, 2.15, 1.8, 0.5, 24, 0, y0 + 5.1, -21.5);                                             // 蓮花座
  K.cyl(bronze, 1.9, 2.15, 0.25, 24, 0, y0 + 5.45, -21.5);
  const by = y0 + 5.55, bz = -21.6, k = 1.3, B = (sx, sy, sz, x, y, z) => sph(bronze, 1, sx * k, sy * k, sz * k, x * k, by + y * k, bz + z * k);
  B(2.05, 0.62, 1.45, 0, 0.55, 0.1);                                                                 // 盤腿
  B(1.3, 1.55, 0.95, 0, 2.0, -0.15);                                                                 // 身體
  B(1.5, 0.6, 0.9, 0, 2.9, -0.15);                                                                   // 肩
  for (const sx of [-1, 1]) { B(0.4, 1.0, 0.5, sx * 1.3, 1.95, 0.05); B(0.42, 0.34, 0.8, sx * 1.0, 1.05, 0.75); }
  B(0.5, 0.2, 0.36, 0, 1.0, 1.25);                                                                   // 放在腿上的手
  K.cyl(bronze, 0.3 * k, 0.36 * k, 0.4 * k, 14, 0, by + 3.45 * k, bz - 0.1 * k);
  B(0.56, 0.66, 0.6, 0, 4.1, -0.05);                                                                 // 頭
  B(0.3, 0.26, 0.3, 0, 4.78, -0.12);                                                                 // 肉髻
  for (const sx of [-1, 1]) B(0.09, 0.3, 0.14, sx * 0.57, 3.95, -0.08);                              // 耳
  // 本館
  y0 = gh(0, -13.2);
  K.loft(sand, SQ, [[y0 - 2.5, 5.3, 5.3], [y0 + 0.9, 5.0, 5.0], [y0 + 1.05, 5.15, 5.15], [y0 + 1.2, 5.15, 5.15]], { z: -13.2, cell: [1.5, 1.5] });
  K.box(sandD, 10.3, 0.06, 10.3, 0, y0 + 1.23, -13.2);
  K.box(sandD, 5.6, 0.4, 5.6, 0, y0 + 1.45, -13.2);
  stupa(0, y0 + 1.65, -13.2, 2.0);
  for (const [sx, sz] of [[-1, -19.1], [1, -19.1], [1, -10.5], [-1, -10.5]]) { const gy = gh(sx * 4.6, sz); K.box(sandD, 1.5, 1.6 + 1.5, 1.5, sx * 4.6, gy + 0.8 - 0.75, sz); stupa(sx * 4.6, gy + 1.6, sz, 0.62); }
  K.box(dark, 2.2, 0.8, 0.1, 0, y0 + 0.4, -13.2 + 5.2);                                              // 正門
  K.box(sandD, 3.4, 0.14, 0.9, 0, y0 + 0.92, -13.2 + 5.45);
  for (const sx of [-1.5, -0.5, 0.5, 1.5]) K.cyl(sandD, 0.08, 0.08, 0.86, 10, sx, y0 + 0.43, -13.2 + 5.8);
  K.stairs(sandD, 3.4, 0.3, 4, 0.09, 0, y0, -13.2 + 5.95);
  // 八塔與長廊
  const ZP = [9.58, 15.94, 22.52, 28.96];
  for (const sx of [-1, 1]) {
    const x = sx * 4.5;
    for (let i = 0; i < 4; i++) {
      const z = ZP[i], y = gh(x, z);
      K.box(sandD, 2.5, 1.2, 2.5, x, y - 0.4, z);
      let yy = y + 0.2, w = 1.02;
      for (let f = 0; f < 7; f++) {
        const hh = f ? 0.36 : 0.52;
        K.box(wall, w * 2, hh, w * 2, x, yy + hh / 2, z);
        if (!f) for (const [ax, az] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) K.box(dark, ax ? 0.04 : 0.5, 0.34, az ? 0.04 : 0.5, x + ax * w, yy + 0.19, z + az * w);
        yy += hh;
        K.loft(eave, SQ, [[yy, w + 0.3, w + 0.3], [yy + 0.04, w + 0.3, w + 0.3], [yy + 0.15, w - 0.08, w - 0.08]], { x, z });
        yy += 0.13; w -= 0.085;
      }
      K.loft(eave, SQ, [[yy, w + 0.36, w + 0.36], [yy + 0.04, w + 0.36, w + 0.36], [yy + 0.5, 0.05, 0.05]], { x, z });
      K.cyl(gold, 0.015, 0.06, 0.6, 8, x, yy + 0.75, z);
      sph(gold, 0.07, 1, 1, 1, x, yy + 0.56, z);
    }
    for (let i = -1; i < 4; i++) {                                                                     // 長廊：第一座塔往本館方向也有一段
      const za = i < 0 ? -7.6 : ZP[i] + 1.2, zb = i < 0 ? ZP[0] - 1.2 : i < 3 ? ZP[i + 1] - 1.2 : ZP[3] + 5, n = Math.max(1, Math.round((zb - za) / 2.4));
      for (let j = 0; j < n; j++) {
        const z0 = L(za, zb, j / n), z1 = L(za, zb, (j + 1) / n), zc = (z0 + z1) / 2, y = gh(x, zc), ln = z1 - z0;
        K.box(wall, 0.9, 0.62 + 1, ln, x, y + 0.31 - 0.5, zc);
        K.box(dark, 0.93, 0.3, ln - 0.5, x, y + 0.3, zc);
        K.loft(eave, SQ, [[y + 0.62, 0.62, ln / 2 + 0.04], [y + 0.66, 0.62, ln / 2 + 0.04], [y + 0.86, 0.08, ln / 2 + 0.04]], { x, z: zc });
      }
    }
  }
  K.done();
};

// ---------------------------------------------------------------- 玉山主峰（中區、南區都看得到）
// 山頂的石碑、石堆和一面會飄的中華民國國旗。為了遠一點也看得到，旗桿和旗子比實物放大了幾倍。
// 地形網格在相機靠近時才換成細的高度，所以每秒找一次附近最高點，把整組搬過去貼著山頂。
function rocFlagTex() {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 256;
  const x = cv.getContext('2d');
  x.fillStyle = '#e8001c'; x.fillRect(0, 0, 384, 256);
  x.fillStyle = '#000095'; x.fillRect(0, 0, 192, 128);
  const cx = 96, cy = 64, R = 48, r = R * 0.53;
  x.fillStyle = '#ffffff'; x.beginPath();
  for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + i * Math.PI / 12, rr = i % 2 ? r : R; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fill();
  x.fillStyle = '#000095'; x.beginPath(); x.arc(cx, cy, R * 0.5, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, R * 0.44, 0, Math.PI * 2); x.fill();
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
LM.yushan = (c, S) => {
  const K = Kit(c), g = c.g;
  const rock = c.stdMat(0.62, 0.6, 0.56, { roughness: 0.95, flatShading: true }, [0.12, 0.12, 0.11]);
  const stele = c.stdMat(0.78, 0.76, 0.7, { roughness: 0.8 }, [0.25, 0.24, 0.2]);
  const metal = c.stdMat(0.85, 0.85, 0.86, { roughness: 0.3, metalness: 0.7 }, [0.3, 0.3, 0.3]);
  const R = rng(3952);
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * 0.32, s = 0.12 + R() * 0.16; K.add(rock, new T.DodecahedronGeometry(s, 0), Math.cos(a) * d, -0.05 + s * 0.3, Math.sin(a) * d, { ry: R() * 3 }); }
  K.box(stele, 0.12, 0.42, 0.06, 0.2, 0.2, 0.12);                                                     // 玉山主峰碑（放大）
  K.box(stele, 0.18, 0.06, 0.1, 0.2, 0.0, 0.12);
  const PH = 1.6;
  K.cyl(metal, 0.016, 0.022, PH + 0.3, 8, -0.15, PH / 2 - 0.15, -0.05);
  K.add(metal, new T.SphereGeometry(0.035, 10, 8), -0.15, PH + 0.03, -0.05);
  K.done();
  // 旗子：細分的平面，每一幀依時間讓它像波浪一樣飄
  const FW = 1.05, FH = 0.7, NX = 16, NY = 6, geo = new T.PlaneGeometry(FW, FH, NX, NY);
  geo.translate(FW / 2, 0, 0);
  const base = Float32Array.from(geo.attributes.position.array);
  const fmat = new T.MeshStandardMaterial({ map: rocFlagTex(), side: T.DoubleSide, roughness: 0.75 });
  const flag = new T.Mesh(geo, fmat);
  flag.position.set(-0.13, PH - FH / 2 - 0.02, -0.05); flag.castShadow = true;
  g.add(flag);
  const tx = S.x, tz = S.z;
  let last = -1e9, yaw = 0;
  flag.onBeforeRender = () => {
    const now = performance.now() / 1000, P = geo.attributes.position.array;
    for (let i = 0; i < P.length; i += 3) { const u = base[i] / FW; P[i + 2] = Math.sin(base[i] * 6.5 - now * 4.2 + base[i + 1] * 1.5) * 0.08 * u; P[i] = base[i] * (1 - 0.04 * u * u); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    flag.rotation.y = yaw + Math.sin(now * 0.37) * 0.12;
    if (now - last > 1 && c.heightAt) {
      last = now;
      let bx = tx, bz = tz, by = -1e9;
      for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const x = tx + i * 0.12, z = tz + j * 0.12, h = c.heightAt(x, z); if (h > by) { by = h; bx = x; bz = z; } }
      g.position.set(bx, by - 0.04, bz);
    }
  };
  // 風從東北吹來，旗子往西南飄（旗子的 +x 是飄出去的方向）
  yaw = Math.atan2(1, -1) - S.angle;
};

// ---------------------------------------------------------------- 花蓮車站（東區）
// 2018 年啟用的新站：跨在鐵軌上方的長條站體，上面一整片像波浪（也像中央山脈稜線）起伏的白色大屋頂，兩端是前、後站的入口大廳。
LM.hualien = (c, S) => {
  const K = Kit(c), hu = S.hu;
  const gw = winTex('tpe', { nx: 16, ny: 2, frame: '#c9d2d6', glass: ['#49687c', '#527286', '#426074', '#5b7b8f'], gx: 0.08, gy: 0.14, lit: 0.6, litCols: ['#fff1c9', '#ffe2a0', '#d9f2ff'], seed: 101 });
  const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
  const white = c.stdMat(0.94, 0.95, 0.95, { side: T.DoubleSide, roughness: 0.5 }, [0.42, 0.42, 0.44]);
  const grey = c.stdMat(0.6, 0.62, 0.64, { roughness: 0.6 }, [0.2, 0.2, 0.22]);
  K.box(glass, hu * 2 - 3.0, 0.9, 2.4, 0, 1.25, 0, { cell: [6.4, 0.9] });                            // 跨站的長廊
  K.box(grey, hu * 2 - 3.0, 0.14, 2.6, 0, 0.75, 0);
  for (let i = 0; i <= 8; i++) for (const sz of [-1, 1]) K.box(grey, 0.2, 0.7, 0.2, L(-hu + 2.2, hu - 2.2, i / 8), 0.35, sz * 1.0);
  for (const sx of [-1, 1]) { K.box(glass, 3.0, 1.9, 4.2, sx * (hu - 1.5), 0.95, 0, { cell: [6.4, 1.9] }); K.box(grey, 3.1, 0.12, 4.3, sx * (hu - 1.5), 0.06, 0); }   // 兩端的入口大廳
  // 波浪屋頂
  const wave = (t) => 2.35 + 0.45 * Math.sin(t * Math.PI * 5) + 0.2 * Math.sin(t * Math.PI * 2 + 1);
  K.grid(white, (s, t) => [L(-hu - 0.6, hu + 0.6, t), wave(t) - 0.18 * Math.pow(Math.abs(s * 2 - 1), 2), L(-2.9, 2.9, s)], 6, 60, [0, 1, 0]);
  for (let i = 0; i <= 14; i++) { const t = i / 14, x = L(-hu, hu, t); for (const sz of [-1, 1]) K.rod(white, V3(x, i === 0 || i === 14 || (i > 1 && i < 13) ? 1.7 : 0.1, sz * 2.2), V3(x, wave(L(0.04, 0.96, t)) - 0.15, sz * 2.5), 0.05); }
  K.done();
};

window.TT_LM = LM;
window.TT_LM_SITES = SITES;
window.TT_LMKIT = { Kit, winTex, tileTex, lineTex, mkTex, rng, chamfer, notch, SQ, face, bbox, LIT, L, V3, hall, temple, brickMats, cupola, block };
})();
