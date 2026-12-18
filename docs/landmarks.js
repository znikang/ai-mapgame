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
  const t = c.toLocal(bb.x1 - 3.7, bb.z1 - 4.6), m = c.toLocal(bb.x0 + 4.6, (bb.z0 + bb.z1) / 2);
  K.at(m[0], 2.64, m[1], -c.angle);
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

window.TT_LM = LM;
window.TT_LMKIT = { Kit, winTex, tileTex, lineTex, chamfer, notch, SQ, face, bbox, LIT, L, V3 };
})();
