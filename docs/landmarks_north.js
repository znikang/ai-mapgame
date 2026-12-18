// 地標的細緻造型（north 區，第二批以後的新地標）。用法同 landmarks.js：在 LM 加造型函式、在 SITES 加位置（region 寫 'north'）。
// 工具都從 landmarks.js 的 window.TT_LMKIT 拿；這個檔出錯只會影響這個檔裡的地標。
(() => {
  const T = window.THREE, X = window.TT_LMKIT, LM = window.TT_LM, SITES = window.TT_LM_SITES;
  if (!T || !X || !LM || !SITES) return;
  const { Kit, winTex, tileTex, lineTex, mkTex, rng, chamfer, notch, SQ, face, bbox, LIT, L, V3, hall, temple, brickMats, cupola, block } = X;

  // 世界座標 → 模型座標（原點在 S.x, S.z，轉 S.angle）
  const toL = (S, wx, wz) => { const dx = wx - S.x, dz = wz - S.z, cs = Math.cos(S.angle), sn = Math.sin(S.angle); return [dx * cs - dz * sn, dx * sn + dz * cs]; };
  // 一串世界座標（x, z, x, z…）→ 模型座標的輪廓
  const poly = (S, a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(toL(S, a[i], a[i + 1])); return o; };
  // 歇山頂（日式入母屋造、中式都可）：下半四坡、上半兩坡；lift 是屋角起翹
  const irimoya = (K, m, o) => {
    const ov = o.ov, y = o.y, a = o.hu * (o.ak || 0.7), b = o.hv * (o.bk || 0.45);
    K.skirt(m.tile, { hu: o.hu + ov, hv: o.hv + ov, iu: a, iv: b, h: o.h1, y, p: o.p || 1.15, lift: o.lift || 0, fascia: m.tileD, fasciaH: 0.04, ridge: m.ridge, ridgeR: 0.022, ns: 4, nt: 6, cell: o.cell || 0.16 });
    K.gable(m.tile, m.gableWall || m.tileD, { hu: a, hv: b, h: o.h2, y: y + o.h1, ridge: m.ridge, over: ov * 0.3, ridgeH: 0.05, ridgeW: 0.06, cell: o.cell || 0.16 });
    return y + o.h1 + o.h2;
  };
  // 輪廓化簡：太近的點併掉、幾乎共線的點拿掉
  const simp = (P, tol) => {
    let Q = [];
    for (const p of P) if (!Q.length || Math.hypot(p[0] - Q[Q.length - 1][0], p[1] - Q[Q.length - 1][1]) > tol) Q.push(p);
    if (Q.length > 3 && Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][1] - Q[Q.length - 1][1]) < tol) Q.pop();
    for (let it = 0; it < 3; it++) Q = Q.filter((p, i) => { const a = Q[(i + Q.length - 1) % Q.length], b = Q[(i + 1) % Q.length]; const cr = (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]); return Math.abs(cr) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) > tol * 0.3; });
    return Q;
  };
  // 輪廓往內縮 d（負的就是往外擴），尖角的斜接長度有上限
  const offs = (P, d) => {
    const n = P.length; let A = 0;
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
    const s = A > 0 ? 1 : -1, nrm = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l * s, dx / l * s]; };
    return P.map((p, i) => {
      const n1 = nrm(P[(i + n - 1) % n], p), n2 = nrm(p, P[(i + 1) % n]); let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      const k = Math.min(2.5, 1 / Math.max(0.2, mx * n1[0] + mz * n1[1]));
      return [p[0] + mx * d * k, p[1] + mz * d * k];
    });
  };
  // 照輪廓蓋的坡屋頂：屋簷外挑 over，往內收 d、升高 h，中間是平的屋脊面（或往上再收一段）
  const tri = (K, mat, out, a, b, c) => { const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (ny >= 0) out.push(...a, ...b, ...c); else out.push(...a, ...c, ...b); };
  const roofP = (K, mat, P, y0, h, d, over, capMat) => {
    const O = offs(P, -over), I = offs(P, d), n = P.length, out = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = [O[i][0], y0, O[i][1]], b = [O[j][0], y0, O[j][1]], c = [I[j][0], y0 + h, I[j][1]], e = [I[i][0], y0 + h, I[i][1]];
      tri(K, mat, out, a, b, c); tri(K, mat, out, a, c, e);
    }
    K.tris(mat, out);
    const cap = [];
    for (const f of T.ShapeUtils.triangulateShape(I.map((p) => new T.Vector2(p[0], p[1])), [])) tri(K, mat, cap, [I[f[0]][0], y0 + h, I[f[0]][1]], [I[f[1]][0], y0 + h, I[f[1]][1]], [I[f[2]][0], y0 + h, I[f[2]][1]]);
    K.tris(capMat || mat, cap);
    // 屋簷下緣
    const und = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; und.push(O[i][0], y0 - 0.03, O[i][1], O[j][0], y0 - 0.03, O[j][1], O[j][0], y0, O[j][1], O[i][0], y0 - 0.03, O[i][1], O[j][0], y0, O[j][1], O[i][0], y0, O[i][1]); }
    for (let i = 0, m = und.length; i < m; i += 9) und.push(und[i], und[i + 1], und[i + 2], und[i + 6], und[i + 7], und[i + 8], und[i + 3], und[i + 4], und[i + 5]);
    K.tris(mat, und);
    return I;
  };
  // 四坡頂（寄棟／廡殿）
  const hip =(K, m, o) => {
    const ov = o.ov, rr = Math.max(0.02, o.hu - o.hv * 0.95);
    K.skirt(m.tile, { hu: o.hu + ov, hv: o.hv + ov, iu: rr, iv: 0.01, h: o.h, y: o.y, p: o.p || 1.05, lift: o.lift || 0, fascia: m.tileD, fasciaH: 0.04, ridge: m.ridge, ridgeR: 0.02, ns: 4, nt: 6, cell: o.cell || 0.16 });
    if (m.ridge) K.box(m.ridge, rr * 2 + 0.06, 0.05, 0.06, 0, o.y + o.h + 0.01, 0);
    return o.y + o.h;
  };

  // ---------------------------------------------------------------- 北投圖書館
  // 2006 年的綠建築：木構的兩層樓，四周是木格柵與深陽臺，大屋簷上是種草的屋頂和太陽能板；蓋在北投公園溪邊的斜坡上。
  SITES.push({ region: 'north', key: 'btlib', name: '北投圖書館', x: -945.85, z: -1508.5, angle: 0, hu: 2.75, hv: 1.7, skip: [[-947.71, -1509.7]] });
  LM.btlib = (c, S) => {
    const K = Kit(c);
    const P = poly(S, [-947.7, -1509.7, -948.6, -1509.3, -948.5, -1508.9, -946.9, -1508, -946.7, -1507.9, -945.1, -1506.8, -943.1, -1510.2]);
    const gw = winTex('n_btlg', { nx: 6, ny: 1, frame: '#6b4a2c', glass: ['#3c5560', '#46626c', '#4c6a70'], gx: 0.12, gy: 0.12, lit: 0.8, litCols: ['#ffe6b0', '#fff3d6'], seed: 21 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
    const slat = c.stdMat(1, 1, 1, { roughness: 0.8, map: lineTex('n_slat', 48, 1, '#9a6a3e', '#4b3020', 3) }, [0.25, 0.16, 0.08]);
    const wood = c.stdMat(0.55, 0.36, 0.2, { roughness: 0.75 }, [0.2, 0.12, 0.06]);
    const conc = c.stdMat(0.72, 0.71, 0.68, { roughness: 0.9 }, [0.2, 0.2, 0.18]);
    const grass = c.stdMat(0.36, 0.56, 0.26, { roughness: 0.95 }, [0.04, 0.08, 0.03]);
    const pv = c.stdMat(0.12, 0.17, 0.28, { roughness: 0.2, metalness: 0.5 }, [0.02, 0.03, 0.06]);
    const gh = S.gh || (() => 0), y0 = Math.min(gh(-2, 0), gh(2, 0), gh(0, -1.2), gh(0, 1.2), 0);
    K.at(0, y0, 0, 0);
    K.loft(conc, P, [[-0.6, 0.94], [0.08, 0.94]]);                                          // 斜坡上的基座（半地下室）
    K.loft(glass, P, [[0.08, 0.86], [0.46, 0.86]], { cell: [0.8, 0.38] });                // 一樓：退縮的玻璃牆
    K.loft(wood, P, [[0.46, 1.02], [0.52, 1.02]]);                                          // 二樓樓板外伸成陽臺
    K.loft(glass, P, [[0.52, 0.84], [0.92, 0.84]], { cell: [0.8, 0.4] });
    K.loft(slat, P, [[0.52, 0.99], [0.62, 0.99]], { cap: false, cell: [0.6, 0.1] });        // 陽臺木欄杆
    K.loft(slat, P, [[0.7, 0.99], [0.92, 0.99]], { cap: false, cell: [0.6, 0.22] });        // 上半截的木格柵遮陽
    K.loft(slat, P, [[0.08, 0.97], [0.18, 0.97]], { cap: false, cell: [0.6, 0.1] });        // 一樓外廊的欄杆
    // 陽臺的細柱
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.45));
      for (let k = 0; k < n; k++) { const t = k / n, x = L(a[0], b[0], t) * 1.0, z = L(a[1], b[1], t) * 1.0; K.box(wood, 0.04, 0.92, 0.04, x, 0.5, z); }
    }
    // 大屋簷與草屋頂
    K.loft(wood, P, [[0.92, 1.1], [0.98, 1.1]]);
    K.loft(grass, P, [[0.98, 1.06], [1.02, 1.02]]);
    // 太陽能板：屋頂上一排一排斜放
    for (let i = -3; i <= 2; i++) K.box(pv, 0.5, 0.025, 0.28, i * 0.55 + 0.2, 1.08, -0.7, { rx: -0.25 });
    for (let i = -1; i <= 2; i++) K.box(pv, 0.5, 0.025, 0.28, i * 0.55 + 0.6, 1.08, -0.2, { rx: -0.25 });
    K.done();
  };

  // ---------------------------------------------------------------- 北投溫泉博物館
  // 1913 年的北投公共浴場：一樓紅磚（裡面是羅馬式大浴池的拱廊），二樓是日式木造、灰黑瓦的入母屋造大屋頂。
  SITES.push({ region: 'north', key: 'bthot', name: '北投溫泉博物館', x: -936.73, z: -1510.45, angle: -0.133, hu: 1.92, hv: 1.66, skip: [[-938.41, -1511.73]] });
  LM.bthot = (c, S) => {
    const K = Kit(c);
    const P = poly(S, [-938.4, -1511.7, -938.5, -1511.7, -938.6, -1510.7, -937.8, -1510.6, -937.9, -1509.8, -938.2, -1509.8, -938.2, -1509.1, -937.7, -1509, -937.7, -1509, -936.9, -1508.9, -936.9, -1508.8, -935.4, -1508.6, -935.3, -1509.5, -935.9, -1509.6, -935.9, -1509.8, -934.9, -1509.7, -934.8, -1510.8, -936, -1510.9, -935.9, -1511.4, -936.4, -1511.5, -936.4, -1511.9, -936.8, -1511.9, -936.8, -1512.1, -937.3, -1512.2, -937.3, -1512, -938.4, -1512.1]);
    const bw = winTex('n_bthb', { nx: 5, ny: 1, frame: '#a4472f', glass: ['#2c3238', '#343a40'], gx: 0.5, gy: 0.38, lit: 0.6, sill: '#e6dccb', seed: 13 });
    const brick = c.stdMat(1, 1, 1, { roughness: 0.8, map: bw.map, emissiveMap: bw.emis }, LIT);
    const ww = winTex('n_bthw', { nx: 6, ny: 1, frame: '#e8e0cc', glass: ['#5a4632', '#4a3a2a', '#6a5440'], gx: 0.3, gy: 0.35, lit: 0.6, seed: 14 });
    const upper = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const white = c.stdMat(0.9, 0.87, 0.8, { roughness: 0.7 }, [0.4, 0.37, 0.3]);
    const timber = c.stdMat(0.36, 0.25, 0.17, { roughness: 0.8 }, [0.1, 0.07, 0.04]);
    const tt = tileTex();
    const m = {
      tile: c.stdMat(0.42, 0.44, 0.46, { roughness: 0.6, map: tt }, [0.06, 0.06, 0.07]),
      tileD: c.stdMat(0.3, 0.31, 0.32, { roughness: 0.7, side: T.DoubleSide }, [0.04, 0.04, 0.05]),
      ridge: c.stdMat(0.24, 0.25, 0.27, { roughness: 0.6 }, [0.04, 0.04, 0.05]),
      gableWall: c.stdMat(0.86, 0.82, 0.74, { roughness: 0.7 }, [0.35, 0.32, 0.26]),
    };
    // 一樓：紅磚，白色腰帶與窗臺
    K.loft(brick, P, [[-0.2, 1], [0.42, 1]], { cell: [0.5, 0.42] });
    K.loft(white, P, [[0.06, 1.01], [0.1, 1.01]], { cap: false });
    K.loft(white, P, [[0.4, 1.02], [0.45, 1.02]]);
    // 一樓四周的單坡簷（腰簷）
    K.skirt(m.tile, { hu: 1.95, hv: 1.62, iu: 1.55, iv: 1.2, h: 0.12, y: 0.42, p: 1, fascia: m.tileD, fasciaH: 0.03, ns: 2, nt: 6, cell: 0.16 });
    // 二樓：木造，米白灰泥牆配深色木框
    K.box(upper, 3.1, 0.36, 2.4, 0, 0.6, 0, { cell: [0.52, 0.36] });
    for (const sx of [-1, 1]) for (let i = 0; i <= 6; i++) { K.box(timber, 0.03, 0.36, 0.02, L(-1.55, 1.55, i / 6), 0.6, sx * 1.205); }
    K.box(timber, 3.12, 0.03, 2.42, 0, 0.77, 0);
    // 大屋頂：入母屋造
    irimoya(K, m, { hu: 1.55, hv: 1.2, ov: 0.22, y: 0.78, h1: 0.36, h2: 0.4 });
    // 北面（往中山路）的入口：小型唐破風的玄關
    K.at(0.35, 0, -1.55, 0);
    K.box(brick, 0.7, 0.42, 0.45, 0, 0.21, 0, { cell: [0.35, 0.42] });
    irimoya(K, m, { hu: 0.34, hv: 0.24, ov: 0.08, y: 0.44, h1: 0.1, h2: 0.14, ak: 0.9, bk: 0.5 });
    K.at(0, 0, 0, 0);
    // 一樓南側的拱窗（羅馬式浴池）
    const dark = c.stdMat(0.15, 0.17, 0.2, { roughness: 0.4 }, [0.6, 0.45, 0.25]);
    for (let i = 0; i < 5; i++) { const x = L(-1.2, 1.2, i / 4); K.box(dark, 0.22, 0.24, 0.03, x, 0.2, 1.62); K.cyl(dark, 0.11, 0.11, 0.03, 12, x, 0.32, 1.62, { rx: Math.PI / 2, thL: Math.PI, th0: -Math.PI / 2 }); }
    K.done();
  };

  // ---------------------------------------------------------------- 士林官邸正館
  // 蔣中正夫婦住了二十多年的官邸：兩層樓的洋式住宅，米白外牆、綠色窗框、灰黑色四坡屋頂；西邊是池塘與花園。
  SITES.push({ region: 'north', key: 'shilin', name: '士林官邸', x: -681.84, z: -1028.53, angle: -1.429, hu: 2.76, hv: 1.75, skip: [[-683.26, -1027.9]] });
  LM.shilin = (c, S) => {
    const K = Kit(c);
    const P = poly(S, [-683.3, -1027.9, -683.5, -1027.8, -683.2, -1025.9, -682.2, -1026.1, -682.1, -1025.7, -681, -1025.9, -681.3, -1026.9, -681.9, -1026.8, -682.1, -1027.7, -681.6, -1027.8, -681.5, -1027.1, -680.5, -1027.3, -680.9, -1028.7, -680.4, -1028.8, -680.5, -1029.5, -681.7, -1029.3, -681.8, -1029.8, -680.3, -1030.1, -680.6, -1031.5, -683.4, -1030.8, -683.3, -1030.1, -683.7, -1030]);
    const ww = winTex('n_shl', { nx: 4, ny: 2, frame: '#efeadb', glass: ['#3c5a48', '#446650', '#2f4a3a'], gx: 0.5, gy: 0.4, lit: 0.5, sill: '#dcd4c0', seed: 31 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT);
    const trim = c.stdMat(0.92, 0.9, 0.84, { roughness: 0.7 }, [0.4, 0.38, 0.32]);
    const green = c.stdMat(0.2, 0.36, 0.26, { roughness: 0.6 }, [0.05, 0.1, 0.07]);
    const roof = c.stdMat(0.3, 0.32, 0.33, { roughness: 0.65, map: tileTex() }, [0.05, 0.05, 0.06]);
    const H = 0.72;
    K.loft(trim, P, [[-0.2, 1.01], [0.08, 1.01]]);
    K.loft(wall, P, [[0.08, 1], [H, 1]], { cell: [0.42, (H - 0.08) / 2] });
    K.loft(green, P, [[0.4, 1.01], [0.42, 1.01]], { cap: false });
    K.loft(trim, P, [[H, 1.04], [H + 0.05, 1.04]]);
    // 四坡屋頂：照平面往內收
    roofP(K, roof, simp(P, 0.2), H + 0.05, 0.3, 0.45, 0.1);
    // 東側正門的門廊（車寄）
    K.at(0.3, 0, -1.6, 0);
    K.box(trim, 0.9, 0.06, 0.5, 0, 0.42, -0.1);
    for (const sx of [-1, 1]) K.box(trim, 0.07, 0.4, 0.07, sx * 0.38, 0.2, -0.3);
    K.box(green, 0.36, 0.3, 0.03, 0, 0.15, 0.13);
    K.at(0, 0, 0, 0);
    // 煙囪兩支
    K.box(trim, 0.12, 0.25, 0.12, -1.2, H + 0.3, 0.3); K.box(trim, 0.12, 0.25, 0.12, 1.3, H + 0.3, -0.2);
    K.done();
  };

  // ---------------------------------------------------------------- 二二八國家紀念館（原臺北放送局）
  // 1931 年的臺灣廣播電台：兩層的米黃色洋館，一樓是半圓拱窗，中間一座方塔，灰瓦的四坡頂；正面朝東對著凱達格蘭大道。
  SITES.push({ region: 'north', key: 'tpe228', name: '台北二二八紀念館', x: -852.68, z: -446.43, angle: 1.326, hu: 3.17, hv: 1.3, skip: [[-851.1, -449.23], [-853.97, -445.47], [-852.72, -446.67]] });
  LM.tpe228 = (c, S) => {
    const K = Kit(c);
    const P = poly(S, [-851.1, -449.2, -853.1, -449.8, -853.3, -449.2, -853.3, -449, -853.5, -448.5, -852.2, -448.2, -852.3, -447.9, -851.8, -447.8, -851.9, -447.6, -852.4, -447.8, -852.7, -446.8, -852.7, -446.7, -852.6, -446.7, -852.8, -446.1, -852.8, -445.9, -852.6, -445.9, -852.8, -445.2, -852.9, -444.8, -852.8, -444.8, -852.8, -444.6, -854.1, -444.9, -854.2, -444.7, -854.4, -444.8, -854.6, -444.1, -854.4, -444, -854.5, -443.7, -853.6, -443.4, -853.1, -443.3, -852.2, -443.1, -851.1, -447.4, -851.5, -447.6, -851.4, -448.2]);
    const ww = winTex('n_228', { nx: 4, ny: 2, frame: '#e6d7b4', glass: ['#3a4650', '#42505a', '#34404a'], gx: 0.55, gy: 0.42, lit: 0.5, sill: '#cdbf9e', seed: 41 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT);
    const trim = c.stdMat(0.86, 0.8, 0.66, { roughness: 0.7 }, [0.35, 0.3, 0.22]);
    const roof = c.stdMat(0.4, 0.36, 0.33, { roughness: 0.65, map: tileTex() }, [0.06, 0.05, 0.05]);
    const dark = c.stdMat(0.16, 0.18, 0.2, { roughness: 0.4 }, [0.6, 0.45, 0.25]);
    const H = 0.78;
    K.loft(trim, P, [[-0.2, 1.01], [0.1, 1.01]]);
    K.loft(wall, P, [[0.1, 1], [H, 1]], { cell: [0.4, (H - 0.1) / 2] });
    K.loft(trim, P, [[0.43, 1.012], [0.47, 1.012]], { cap: false });
    K.loft(trim, P, [[H, 1.03], [H + 0.06, 1.03]]);
    roofP(K, roof, simp(P, 0.25), H + 0.06, 0.3, 0.42, 0.1);
    // 正面（東）中間的方塔與門廊
    const tx = -0.2, tz = 1.0;
    K.box(wall, 0.7, 1.4, 0.7, tx, 0.7, tz, { cell: [0.35, 0.35] });
    K.box(trim, 0.78, 0.06, 0.78, tx, 1.41, tz);
    K.loft(roof, SQ, [[1.44, 0.44], [1.78, 0.04]], { x: tx, z: tz });
    K.box(trim, 0.9, 0.06, 0.55, tx, 0.42, tz + 0.6);
    for (const sx of [-1, 1]) K.box(trim, 0.08, 0.4, 0.08, tx + sx * 0.38, 0.21, tz + 0.82);
    K.box(dark, 0.3, 0.32, 0.03, tx, 0.2, tz + 0.36);
    K.done();
  };

  // ---------------------------------------------------------------- 大稻埕霞海城隍廟
  // 迪化街上的小廟：一進的單殿，燕尾脊、紅牆，正面朝西對著迪化街；廟小香火旺，以月老聞名。
  SITES.push({ region: 'north', key: 'xiahai', name: '霞海城隍廟', x: -905.86, z: -614.75, angle: -1.471, hu: 0.71, hv: 0.64, skip: [[-905.32, -615.47]] });
  LM.xiahai = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.7, 0.68, 0.64, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(0.7, 0.22, 0.15, { roughness: 0.75 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.6, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.2, 0.36, 0.34, { roughness: 0.6 }, [0.07, 0.14, 0.13]),
      tile: c.stdMat(0.86, 0.38, 0.16, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
      tileD: c.stdMat(0.64, 0.27, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.86, 0.36, 0.16, { roughness: 0.5 }, [0.3, 0.1, 0.04]),
    };
    K.at(0, 0, -0.1, 0); hall(K, m, { hu: 0.6, hv: 0.45, y0: 0.06, H: 0.4, nu: 3, r: 0.025, ov: 0.14, gh: 0.22, swallow: true });
    K.at(0, 0, 0.48, 0); hall(K, m, { hu: 0.62, hv: 0.14, y0: 0.06, H: 0.34, nu: 3, r: 0.022, ov: 0.08, gh: 0.12, swallow: true });   // 拜亭
    K.at(0, 0, 0, 0);
    const gold = c.stdMat(0.9, 0.72, 0.3, { roughness: 0.35, metalness: 0.6 }, [0.5, 0.36, 0.1]);
    K.add(gold, new T.SphereGeometry(0.05, 10, 8), 0, 0.92, -0.1);
    K.done();
  };

  // ---------------------------------------------------------------- 天母棒球場
  // 本壘在西南角、中外野朝東北；內野後方與一壘、三壘側是看臺，本壘後的主看臺上有屋頂，四周六支照明塔。
  SITES.push({ region: 'north', key: 'tianmu', name: '天母棒球場', x: -676.6, z: -1254.2, angle: 2.115, hu: 1, hv: 1, skip: [[-672.70, -1264.76]], zone: [-673, -1257, 12, 12] });
  LM.tianmu = (c, S) => {
    const K = Kit(c);
    const turf = c.stdMat(0.3, 0.6, 0.26, { roughness: 0.9 }, [0.04, 0.1, 0.04]);
    const turf2 = c.stdMat(0.26, 0.54, 0.22, { roughness: 0.9 }, [0.04, 0.09, 0.03]);
    const dirt = c.stdMat(0.72, 0.46, 0.3, { roughness: 0.95 }, [0.12, 0.07, 0.04]);
    const white = c.stdMat(0.95, 0.95, 0.93, { roughness: 0.6 }, [0.5, 0.5, 0.48]);
    const seat = c.stdMat(1, 1, 1, { roughness: 0.8, map: lineTex('n_tmseat', 1, 12, '#3f6fb0', '#2c4f84', 6) }, [0.1, 0.14, 0.22]);
    const conc = c.stdMat(0.78, 0.77, 0.74, { roughness: 0.85 }, [0.25, 0.25, 0.23]);
    const roofM = c.stdMat(0.88, 0.9, 0.92, { roughness: 0.4, metalness: 0.3, side: T.DoubleSide }, [0.3, 0.32, 0.34]);
    const fence = c.stdMat(0.12, 0.3, 0.22, { roughness: 0.7 }, [0.03, 0.08, 0.05]);
    const steel = c.stdMat(0.6, 0.62, 0.64, { roughness: 0.5, metalness: 0.4 }, [0.2, 0.2, 0.2]);
    const lamp = c.stdMat(1, 1, 0.92, { roughness: 0.3 }, [1, 0.98, 0.85]);
    const board = c.stdMat(0.08, 0.1, 0.12, { roughness: 0.5 }, [0.25, 0.35, 0.5]);
    // 球場：本壘在原點，+z 朝中外野；一壘線朝 (+x?) —— 兩條邊線各離中線 45 度
    const R = 11.6, LINE = 9.9, y0 = 0.03;
    const pts = [[0, -0.3]];
    for (let i = 0; i <= 24; i++) { const a = L(-Math.PI / 4, Math.PI / 4, i / 24), r = i === 0 || i === 24 ? LINE : L(LINE, R, Math.sin(L(0, Math.PI, i / 24))); pts.push([Math.sin(a) * r, Math.cos(a) * r]); }
    const P = [];
    for (let i = 1; i + 1 < pts.length; i++) P.push(pts[0][0], y0, pts[0][1], pts[i + 1][0], y0, pts[i + 1][1], pts[i][0], y0, pts[i][1]);
    K.tris(turf, P);
    // 內野紅土（扇形）與內野草皮（菱形）
    const Q = [];
    for (let i = 0; i < 16; i++) { const a0 = L(-Math.PI / 4, Math.PI / 4, i / 16), a1 = L(-Math.PI / 4, Math.PI / 4, (i + 1) / 16), r = 3.9; Q.push(0, y0 + 0.005, 0, Math.sin(a1) * r, y0 + 0.005, Math.cos(a1) * r, Math.sin(a0) * r, y0 + 0.005, Math.cos(a0) * r); }
    K.tris(dirt, Q);
    const d = 2.74 / Math.SQRT2;
    K.tris(turf2, [0.35, y0 + 0.01, 0.6, d - 0.3, y0 + 0.01, d + 0.1, 0, y0 + 0.01, 2 * d - 0.45, 0.35, y0 + 0.01, 0.6, 0, y0 + 0.01, 2 * d - 0.45, -d + 0.3, y0 + 0.01, d + 0.1].map((v, i) => v));
    K.tris(turf2, [-0.35, y0 + 0.01, 0.6, -d + 0.3, y0 + 0.01, d + 0.1, 0, y0 + 0.01, 2 * d - 0.45]);
    K.cyl(dirt, 0.28, 0.3, 0.03, 16, 0, y0 + 0.01, d);                                                      // 投手丘
    for (const [x, z] of [[d, d], [0, 2 * d], [-d, d]]) K.box(white, 0.06, 0.02, 0.06, x, y0 + 0.02, z);     // 壘包
    for (const sx of [-1, 1]) K.at(0, 0, 0, sx * Math.PI / 4), K.box(white, 0.02, 0.012, LINE, 0, y0 + 0.015, LINE / 2), K.at(0, 0, 0, 0);
    // 全壘打牆與記分板
    for (let i = 0; i < 24; i++) {
      const a0 = L(-Math.PI / 4, Math.PI / 4, i / 24), a1 = L(-Math.PI / 4, Math.PI / 4, (i + 1) / 24);
      const r0 = L(LINE, R, Math.sin(L(0, Math.PI, i / 24))), r1 = L(LINE, R, Math.sin(L(0, Math.PI, (i + 1) / 24)));
      const x0 = Math.sin(a0) * r0, z0 = Math.cos(a0) * r0, x1 = Math.sin(a1) * r1, z1 = Math.cos(a1) * r1;
      K.at((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0)); K.box(fence, 0.04, 0.3, Math.hypot(x1 - x0, z1 - z0) + 0.02, 0, 0.15, 0); K.at(0, 0, 0, 0);
    }
    K.at(0, 0, R + 1.0, 0); K.box(board, 2.6, 1.1, 0.12, 0, 1.0, 0); K.box(steel, 2.7, 0.08, 0.2, 0, 1.58, 0); for (const sx of [-1, 1]) K.box(steel, 0.15, 0.5, 0.15, sx * 1.0, 0.25, 0); K.at(0, 0, 0, 0);
    // 外野草坡（外野沒有看臺，是一片緩坡）
    // 看臺：本壘後方到一、三壘外側，往外一階一階升高
    const stand = (a0, a1, r0, depth, h, n) => {
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, b0 = L(a0, a1, t0), b1 = L(a0, a1, t1);
        for (let k = 0; k < 6; k++) {
          const ra = r0 + depth * k / 6, rb = r0 + depth * (k + 1) / 6, ya = h * k / 6, yb = h * (k + 1) / 6;
          const p = (b, r) => [Math.sin(b) * r, Math.cos(b) * r];
          const A = p(b0, ra), B = p(b1, ra), C = p(b1, rb), D = p(b0, rb);
          // 踏面
          K.tris(seat, [A[0], yb, A[1], B[0], yb, B[1], C[0], yb, C[1], A[0], yb, A[1], C[0], yb, C[1], D[0], yb, D[1]]);
          // 豎面
          K.tris(conc, [A[0], ya, A[1], B[0], ya, B[1], B[0], yb, B[1], A[0], ya, A[1], B[0], yb, B[1], A[0], yb, A[1]]);
        }
        // 背牆
        const E = [Math.sin(b0) * (r0 + depth), Math.cos(b0) * (r0 + depth)], F = [Math.sin(b1) * (r0 + depth), Math.cos(b1) * (r0 + depth)];
        K.tris(conc, [E[0], 0, E[1], E[0], h + 0.15, E[1], F[0], h + 0.15, F[1], E[0], 0, E[1], F[0], h + 0.15, F[1], F[0], 0, F[1]]);
      }
    };
    // 沿兩條邊線的看臺用長方形，本壘後方用弧形
    stand(Math.PI * 0.75, Math.PI * 1.25, 1.6, 2.6, 1.3, 12);
    for (const sx of [-1, 1]) {
      K.at(0, 0, 0, sx * Math.PI / 4);
      const P2 = [];
      for (let k = 0; k < 6; k++) {
        const xa = sx * (1.6 + 2.2 * k / 6), xb = sx * (1.6 + 2.2 * (k + 1) / 6), yb = 1.1 * (k + 1) / 6, ya = 1.1 * k / 6;
        K.box(seat, Math.abs(xb - xa), 0.02, 7.2, (xa + xb) / 2, yb, 3.2, { cell: [0.4, 0.4] });
        K.box(conc, 0.02, yb - ya, 7.2, xa, (ya + yb) / 2, 3.2);
      }
      K.box(conc, 0.1, 1.25, 7.2, sx * 3.85, 0.62, 3.2);
      K.box(conc, 2.4, 1.1, 0.1, sx * 2.7, 0.55, 6.8);
      K.at(0, 0, 0, 0);
    }
    // 主看臺的屋頂：懸臂鋼架
    const rr = 3.9;
    for (let i = 0; i <= 8; i++) {
      const b = L(Math.PI * 0.78, Math.PI * 1.22, i / 8), x = Math.sin(b), z = Math.cos(b);
      K.rod(steel, V3(x * rr, 0, z * rr), V3(x * rr, 1.75, z * rr), 0.06);
      K.rod(steel, V3(x * rr, 1.75, z * rr), V3(x * 2.0, 1.6, z * 2.0), 0.04);
    }
    K.grid(roofM, (s, t) => { const b = L(Math.PI * 0.78, Math.PI * 1.22, t), r = L(rr + 0.1, 1.9, s); return [Math.sin(b) * r, L(1.78, 1.6, s), Math.cos(b) * r]; }, 2, 16, [0, 1, 0]);
    // 照明塔：六支
    for (const [b, r] of [[0.6, 6.5], [-0.6, 6.5], [1.05, 9], [-1.05, 9], [0.95, 3.8], [-0.95, 3.8]].map(([b, r]) => [b + (b > 0 ? 0.25 : -0.25), r + 1.5])) {
      const x = Math.sin(b) * r, z = Math.cos(b) * r;
      K.rod(steel, V3(x, 0, z), V3(x, 3.6, z), 0.06);
      K.at(x, 3.7, z, Math.atan2(-x, -z + 5)); K.box(steel, 0.8, 0.5, 0.06, 0, 0, 0); K.box(lamp, 0.7, 0.4, 0.03, 0, 0, 0.04); K.at(0, 0, 0, 0);
    }
    K.done();
  };
  // ---------------------------------------------------------------- 十三行博物館
  // 八里海邊的考古博物館（簡學義設計）：清水混凝土的主體，上面斜插一塊鏽鐵板包覆的量體，旁邊一座細高的觀景塔，以及一道從地面斜上屋頂的坡道。
  SITES.push({ region: 'north', key: 'shisan', name: '十三行博物館', x: -1969.14, z: -1735.8, angle: 0.695, hu: 4.53, hv: 3.24, skip: [[-1964.33, -1736.65]] });
  LM.shisan = (c, S) => {
    const K = Kit(c);
    const P = poly(S, [-1964.3, -1736.7, -1966.5, -1737.8, -1965.8, -1738.5, -1967.1, -1740.3, -1967.5, -1740.9, -1969.7, -1739.2, -1971.8, -1737.8, -1973.6, -1735.4, -1973.7, -1734.2, -1969, -1731.7, -1968.2, -1732.8, -1967.5, -1733.7, -1968.3, -1736.2, -1968, -1736.3, -1967.8, -1735.7, -1967, -1735.2, -1966.3, -1735.3, -1966, -1735.6, -1965.5, -1734.8, -1965.1, -1735.6, -1964.9, -1736.2]);
    const conc = c.stdMat(1, 1, 1, { roughness: 0.9, map: lineTex('n_ssc', 10, 5, '#b9b8b2', '#a3a29c', 2) }, [0.22, 0.22, 0.2]);
    const rust = c.stdMat(1, 1, 1, { roughness: 0.85, metalness: 0.2, map: lineTex('n_ssr', 8, 6, '#8a4a28', '#6e3a20', 3) }, [0.2, 0.09, 0.04]);
    const gw = winTex('n_ssg', { nx: 6, ny: 1, frame: '#55585a', glass: ['#30424e', '#385060', '#2c3c48'], gx: 0.06, gy: 0.1, lit: 0.7, seed: 51 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.2, metalness: 0.3, map: gw.map, emissiveMap: gw.emis }, LIT);
    const dark = c.stdMat(0.22, 0.22, 0.22, { roughness: 0.8 }, [0.05, 0.05, 0.05]);
    K.loft(conc, P, [[-0.3, 1], [0.15, 1]], { cell: [0.8, 0.4] });
    K.loft(glass, P, [[0.15, 0.97], [0.45, 0.97]], { cell: [0.8, 0.3] });
    K.loft(conc, P, [[0.45, 1], [1.0, 1]], { cell: [0.8, 0.4] });
    K.loft(dark, P, [[1.0, 1.01], [1.05, 1.01]]);
    // 斜插的鏽鐵量體：從東南角的地面往西北翹起
    K.at(-0.6, 0, -0.4, 0);
    K.box(rust, 4.4, 0.9, 2.6, 0, 1.25, 0, { rz: 0.16, rx: -0.05, cell: [0.55, 0.3] });
    K.box(glass, 0.06, 0.6, 2.0, 2.2, 1.6, 0, { rz: 0.16 });
    K.at(0, 0, 0, 0);
    // 觀景塔：細高的方柱，頂上一圈玻璃
    K.box(rust, 0.7, 2.6, 0.7, -3.4, 1.3, -1.6, { cell: [0.35, 0.4] });
    K.box(glass, 0.8, 0.35, 0.8, -3.4, 2.4, -1.6);
    K.box(dark, 0.9, 0.06, 0.9, -3.4, 2.62, -1.6);
    K.done();
  };

  // ---------------------------------------------------------------- 基隆中正公園大觀音像
  // 中正公園山頭上的白色觀音立像（1969 年），連蓮座高約 22.5 公尺，面向西邊的基隆港；腳下是一圈石欄杆的平臺。
  SITES.push({ region: 'north', key: 'klguanyin', name: '基隆大觀音像', x: 1518.53, z: -1474.95, angle: -Math.PI / 2, hu: 0.7, hv: 0.7, skip: [] });
  LM.klguanyin = (c, S) => {
    const K = Kit(c);
    const white = c.stdMat(0.96, 0.96, 0.94, { roughness: 0.55 }, [0.55, 0.55, 0.52]);
    const shade = c.stdMat(0.86, 0.86, 0.84, { roughness: 0.6 }, [0.45, 0.45, 0.42]);
    const stone = c.stdMat(0.72, 0.7, 0.66, { roughness: 0.85 }, [0.25, 0.23, 0.2]);
    const gold = c.stdMat(0.9, 0.74, 0.32, { roughness: 0.35, metalness: 0.6 }, [0.6, 0.45, 0.15]);
    const lotus = c.stdMat(0.95, 0.88, 0.86, { roughness: 0.6 }, [0.5, 0.42, 0.4]);
    // 平臺與石欄
    K.cyl(stone, 0.85, 0.9, 0.18, 24, 0, 0.0, 0);
    K.add(stone, new T.TorusGeometry(0.82, 0.02, 4, 32), 0, 0.17, 0, { rx: Math.PI / 2 });
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; K.box(stone, 0.03, 0.08, 0.03, Math.sin(a) * 0.82, 0.13, Math.cos(a) * 0.82); }
    // 基座（裡面是可以爬上去的樓梯間）
    K.cyl(white, 0.42, 0.46, 0.35, 8, 0, 0.27, 0, { flat: true });
    // 蓮座：兩層往外翻的花瓣
    for (const [y, r, n] of [[0.46, 0.4, 16], [0.54, 0.34, 12]]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; K.add(lotus, new T.SphereGeometry(0.1, 8, 6), Math.sin(a) * r, y, Math.cos(a) * r, { sx: 0.9, sy: 0.6, sz: 1.5, ry: a }); }
    K.cyl(lotus, 0.36, 0.3, 0.12, 20, 0, 0.56, 0);
    // 身體：長袍往下張開，袖子垂在兩側
    const y0 = 0.6;
    K.lathe(white, [[0.001, 0], [0.34, 0], [0.33, 0.12], [0.29, 0.5], [0.26, 0.9], [0.25, 1.15], [0.23, 1.32], [0.17, 1.42], [0.08, 1.47], [0.06, 1.5]], 20, 0, y0, 0);
    for (const sx of [-1, 1]) {
      K.add(shade, new T.CylinderGeometry(0.06, 0.12, 0.9, 10), sx * 0.27, y0 + 0.82, 0.02, { rz: sx * 0.08, sz: 0.7 });   // 下垂的袖子
      K.add(white, new T.CylinderGeometry(0.06, 0.07, 0.4, 10), sx * 0.24, y0 + 1.2, 0.02, { rz: sx * 0.15 });          // 上臂
    }
    // 雙手在胸前捧著淨瓶
    K.add(white, new T.CylinderGeometry(0.05, 0.05, 0.36, 10), 0, y0 + 1.04, 0.2, { rz: Math.PI / 2 });
    K.add(gold, new T.SphereGeometry(0.05, 10, 8), 0, y0 + 1.1, 0.27, { sy: 1.2 });
    K.cyl(gold, 0.015, 0.025, 0.1, 8, 0, y0 + 1.2, 0.27);
    // 頭、披著頭巾、髮髻
    K.add(white, new T.SphereGeometry(0.11, 16, 12), 0, y0 + 1.6, 0.02, { sy: 1.15 });
    K.lathe(shade, [[0.001, 0.36], [0.08, 0.34], [0.13, 0.26], [0.15, 0.12], [0.18, 0], [0.22, -0.12], [0.24, -0.14]], 18, 0, y0 + 1.46, -0.03, { thL: Math.PI * 1.3 });
    K.add(white, new T.SphereGeometry(0.07, 12, 8), 0, y0 + 1.79, -0.02);
    K.add(gold, new T.SphereGeometry(0.025, 8, 6), 0, y0 + 1.66, 0.13);
    // 前面兩隻石獅
    for (const sx of [-1, 1]) { K.box(stone, 0.12, 0.08, 0.2, sx * 0.62, 0.22, 0.45); K.add(stone, new T.SphereGeometry(0.07, 8, 6), sx * 0.62, 0.33, 0.52); }
    K.done();
  };

  // ---------------------------------------------------------------- 淡水漁人碼頭情人橋
  // 2003 年的白色斜張人行橋，長約 165 公尺：一支往外傾的白色橋塔，鋼索像帆一樣拉住彎彎的橋面；晚上橋身會打燈。
  SITES.push({ region: 'north', key: 'loverbr', name: '情人橋', x: -1908.79, z: -2024.63, angle: -0.168, hu: 0.6, hv: 7.5, skip: [] });
  LM.loverbr = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const white = c.stdMat(0.96, 0.96, 0.97, { roughness: 0.4, metalness: 0.2 }, [0.75, 0.72, 0.85]);
    const deck = c.stdMat(0.78, 0.66, 0.54, { roughness: 0.8 }, [0.25, 0.2, 0.18]);
    const cable = c.stdMat(0.9, 0.9, 0.92, { roughness: 0.4, metalness: 0.5 }, [0.6, 0.6, 0.75]);
    // 橋面本身由地圖的人行橋畫（離岸邊地面約 0.78 高）；這裡只加白色的側梁、欄杆、橋塔與鋼索
    const HL = 7.36, y0 = Math.max(gh(0, -HL), gh(0, HL), 0) + 0.78, N = 12;
    const yd = () => y0, xd = () => 0;
    for (const sx of [-1, 1]) { K.box(white, 0.06, 0.16, HL * 2, sx * 0.3, y0 - 0.06, 0); K.box(white, 0.03, 0.03, HL * 2, sx * 0.3, y0 + 0.14, 0); }
    for (let i = 0; i <= N * 2; i++) for (const sx of [-1, 1]) K.box(white, 0.02, 0.14, 0.02, sx * 0.3, y0 + 0.07, L(-HL, HL, i / (N * 2)));
    // 橋墩
    for (const z of [-4.5, 4.5]) K.cyl(white, 0.1, 0.12, y0 + 0.5, 10, 0, (y0 - 0.5) / 2, z);
    // 橋塔：從橋面西側的基座往上、往外斜
    const bz = 1.6, base = V3(-0.45, yd(bz) - 0.1, bz), top = V3(-1.1, yd(bz) + 3.6, bz - 0.9);
    const n = 8;
    for (let i = 0; i < n; i++) { const a = base.clone().lerp(top, i / n), b = base.clone().lerp(top, (i + 1) / n), r = L(0.13, 0.06, i / n); K.rod(white, a, b, r); }
    K.add(white, new T.SphereGeometry(0.07, 8, 6), top.x, top.y, top.z);
    // 鋼索：塔上一排錨點，扇形拉到橋面兩側
    for (let i = 0; i < 11; i++) {
      const t = 0.45 + 0.5 * i / 10, a = base.clone().lerp(top, t), z = L(-6.6, 6.2, i / 10);
      K.rod(cable, a, V3(-0.3, y0 + 0.05, z), 0.012);
    }
    K.done();
  };
  // ---------------------------------------------------------------- 板橋林本源園邸（林家花園）
  // 清代板橋林家的園林：紅磚牆、灰紅瓦的閩南式樓閣，散在榕蔭大池四周。最高的是兩層的來青閣，旁邊有戲臺方鑑齋、觀稼樓、汲古書屋、香玉簃。
  SITES.push({ region: 'north', key: 'lingarden', name: '林本源園邸', x: -1458.0, z: -115.5, angle: 0, hu: 4.6, hv: 5.6, skip: [[-1455.4, -116.73], [-1461.71, -119.34], [-1456.92, -112.05], [-1457.41, -110.39], [-1457.28, -111.64], [-1456.74, -120.67]] });
  LM.lingarden = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const bw = winTex('n_lgb', { nx: 3, ny: 1, frame: '#a8452f', glass: ['#3a2a22', '#4a3428'], gx: 0.6, gy: 0.45, lit: 0.5, seed: 61 });
    const m = {
      base: c.stdMat(0.68, 0.66, 0.62, { roughness: 0.85 }, [0.2, 0.19, 0.16]),
      wall: c.stdMat(1, 1, 1, { roughness: 0.8, map: bw.map, emissiveMap: bw.emis }, LIT),
      cell: [0.3, 0.3],
      col: c.stdMat(0.5, 0.16, 0.1, { roughness: 0.7 }, [0.3, 0.08, 0.04]),
      beam: c.stdMat(0.3, 0.2, 0.14, { roughness: 0.7 }, [0.08, 0.05, 0.03]),
      wall2: c.stdMat(0.62, 0.26, 0.18, { roughness: 0.75 }, [0.3, 0.1, 0.06]),
      tile: c.stdMat(0.6, 0.4, 0.34, { roughness: 0.6, map: tt }, [0.12, 0.07, 0.05]),
      tileD: c.stdMat(0.42, 0.28, 0.24, { side: T.DoubleSide, roughness: 0.65 }, [0.08, 0.05, 0.04]),
      ridge: c.stdMat(0.62, 0.3, 0.22, { roughness: 0.55 }, [0.18, 0.08, 0.05]),
      gableWall: c.stdMat(0.66, 0.28, 0.2, { roughness: 0.75 }, [0.2, 0.08, 0.05]),
    };
    const put = (wx, wz, a, f) => { const l = toL(S, wx, wz); K.at(l[0], 0, l[1], a - S.angle); f(); K.at(0, 0, 0, 0); };
    put(-1455.59, -115.55, -1.279, () => hall(K, m, { hu: 0.95, hv: 0.5, y0: 0.08, H: 0.3, nu: 4, r: 0.02, ov: 0.14, gh: 0.18, dbl: true, H2: 0.26, swallow: true }));   // 來青閣
    put(-1461.3, -118.3, -0.666, () => hall(K, m, { hu: 0.85, hv: 0.48, y0: 0.06, H: 0.3, nu: 4, r: 0.02, ov: 0.12, gh: 0.16, dbl: true, H2: 0.22, swallow: true }));    // 觀稼樓
    put(-1456.45, -112.5, 0.349, () => hall(K, m, { hu: 0.52, hv: 0.28, y0: 0.1, H: 0.26, nu: 2, r: 0.018, ov: 0.1, gh: 0.12, swallow: true }));                         // 方鑑齋（戲亭）
    put(-1458.08, -110.91, -1.292, () => hall(K, m, { hu: 0.6, hv: 0.45, y0: 0.05, H: 0.28, nu: 3, r: 0.018, ov: 0.1, gh: 0.14, swallow: true }));                      // 汲古書屋
    put(-1457.25, -110.9, -1.272, () => hall(K, m, { hu: 0.64, hv: 0.22, y0: 0.05, H: 0.26, nu: 4, r: 0.016, ov: 0.08, gh: 0.1 }));                                    // 書屋前的捲棚
    put(-1456.73, -119.96, -1.326, () => hall(K, m, { hu: 0.66, hv: 0.19, y0: 0.05, H: 0.24, nu: 4, r: 0.016, ov: 0.08, gh: 0.1, swallow: true }));                   // 香玉簃
    // 花園的紅磚圍牆與漏窗（沿東、南兩側）
    const brick = c.stdMat(0.64, 0.27, 0.18, { roughness: 0.8 }, [0.3, 0.1, 0.06]);
    put(-1453.2, -115.5, 0, () => { K.box(brick, 0.08, 0.28, 9.5, 0, 0.14, 0); K.box(m.tile, 0.16, 0.04, 9.6, 0, 0.29, 0); });
    K.done();
  };

  // ---------------------------------------------------------------- 三峽清水祖師廟（長福巖）
  // 李梅樹主持重建、以石雕與木雕聞名的廟：三進格局、層層燕尾脊，坐北朝南，前面是三峽河邊的廣場。
  SITES.push({ region: 'north', key: 'sanxia', name: '三峽祖師廟', x: -2315.05, z: 728.46, angle: 0.375, hu: 1.55, hv: 1.55, skip: [[-2314.26, 729.79]] });
  LM.sanxia = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.78, 0.76, 0.72, { roughness: 0.85 }, [0.25, 0.23, 0.2]),
      wall: c.stdMat(0.8, 0.76, 0.68, { roughness: 0.8 }, [0.3, 0.27, 0.2]),
      col: c.stdMat(0.72, 0.7, 0.66, { roughness: 0.7 }, [0.3, 0.28, 0.24]),          // 石雕龍柱是青斗石的灰色
      beam: c.stdMat(0.62, 0.18, 0.1, { roughness: 0.6 }, [0.3, 0.08, 0.04]),
      tile: c.stdMat(0.9, 0.42, 0.18, { roughness: 0.5, map: tt }, [0.28, 0.12, 0.04]),
      tileD: c.stdMat(0.66, 0.28, 0.12, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.3, 0.5, 0.42, { roughness: 0.5 }, [0.08, 0.16, 0.12]),
    };
    temple(K, m, S);
    K.done();
  };

  // ---------------------------------------------------------------- 松山文創園區鍋爐房與大煙囪
  // 松山菸廠的鍋爐房：兩層高的工業廠房，旁邊立著園區的地標──紅磚色的高煙囪。
  SITES.push({ region: 'north', key: 'ssboiler', name: '松山文創園區', x: -387.35, z: -475.28, angle: 1.531, hu: 1.25, hv: 0.8, skip: [[-386.47, -476.47]] });
  LM.ssboiler = (c, S) => {
    const K = Kit(c);
    const ww = winTex('n_ssb', { nx: 6, ny: 2, frame: '#d9cfb6', glass: ['#3b4a52', '#44545c'], gx: 0.35, gy: 0.35, lit: 0.5, seed: 71 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const trim = c.stdMat(0.82, 0.78, 0.68, { roughness: 0.7 }, [0.3, 0.28, 0.22]);
    const roof = c.stdMat(0.42, 0.44, 0.45, { roughness: 0.6 }, [0.06, 0.06, 0.06]);
    const brick = c.stdMat(1, 1, 1, { roughness: 0.85, map: lineTex('n_ssch', 1, 24, '#a65a3c', '#8a4a30', 3) }, [0.25, 0.12, 0.07]);
    K.box(wall, 2.4, 1.2, 1.5, 0, 0.6, 0, { cell: [0.8, 0.6] });
    K.box(trim, 2.46, 0.08, 1.56, 0, 1.24, 0);
    K.loft(roof, SQ, [[1.28, 1.2, 0.75], [1.62, 1.2, 0.08]]);
    K.box(trim, 2.42, 0.05, 0.12, 0, 1.64, 0);
    K.box(wall, 1.0, 0.3, 0.3, 0, 1.75, 0, { cell: [0.5, 0.3] });                                         // 屋頂的通氣樓
    // 大煙囪：方形底座、往上收的圓筒、頂上一圈黑色的帶
    const cx = 0, cz = 1.35;
    K.box(trim, 0.6, 0.5, 0.6, cx, 0.25, cz);
    K.cyl(brick, 0.17, 0.27, 4.4, 20, cx, 2.7, cz, { cell: [0.5, 0.6] });
    K.cyl(roof, 0.19, 0.19, 0.18, 20, cx, 4.85, cz);
    for (const y of [1.6, 2.9, 4.1]) K.add(trim, new T.TorusGeometry(L(0.26, 0.18, (y - 0.5) / 4.4), 0.02, 4, 20), cx, y, cz, { rx: Math.PI / 2 });
    K.done();
  };

  // ---------------------------------------------------------------- 野柳女王頭
  // 野柳岬上的蕈狀岩：細長的脖子撐著一顆側臉像古埃及女王的頭（高約 2 公尺，這裡放大一倍）；四周是一顆顆的蕈狀岩與燭臺石。
  SITES.push({ region: 'north', key: 'queenhead', name: '野柳女王頭', x: 939.62, z: -2308.57, angle: 0.5, hu: 1.0, hv: 1.0, skip: [] });
  LM.queenhead = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(7);
    const rock = c.stdMat(0.78, 0.66, 0.48, { roughness: 0.95 }, [0.2, 0.16, 0.1]);
    const rock2 = c.stdMat(0.66, 0.54, 0.4, { roughness: 0.95 }, [0.16, 0.12, 0.08]);
    const shelf = c.stdMat(0.74, 0.68, 0.56, { roughness: 0.95 }, [0.15, 0.13, 0.1]);
    const y0 = Math.max(gh(0, 0), 0);
    K.at(0, y0, 0, 0);
    // 砂岩平臺
    K.add(shelf, new T.CylinderGeometry(1.0, 1.15, 0.12, 14), 0, 0.0, 0, { sx: 1.3 });
    // 女王頭：底座、細脖子、往後梳的髮髻、往前的臉
    K.lathe(rock2, [[0.001, 0], [0.17, 0], [0.11, 0.06], [0.06, 0.13], [0.035, 0.22], [0.03, 0.3], [0.04, 0.34]], 12, 0, 0.06, 0);
    K.add(rock, new T.SphereGeometry(0.1, 14, 10), 0, 0.44, 0.02, { sx: 0.7, sy: 0.75, sz: 1.5, rx: 0.25 });           // 頭
    K.add(rock, new T.SphereGeometry(0.08, 12, 8), 0, 0.53, -0.14, { sx: 0.65, sy: 0.8, sz: 1.3, rx: -0.9 });          // 往後上方翹的髮髻
    K.add(rock2, new T.SphereGeometry(0.045, 10, 8), 0, 0.4, 0.15, { sx: 0.6, sy: 0.6, sz: 1.3, rx: 0.4 });             // 臉與下巴
    // 其他蕈狀岩
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2, d = 0.35 + r() * 0.85, x = Math.cos(a) * d * 1.3, z = Math.sin(a) * d, s = 0.6 + r() * 0.6;
      K.cyl(rock2, 0.03 * s, 0.07 * s, 0.14 * s, 8, x, 0.06 + 0.07 * s, z);
      K.add(rock, new T.SphereGeometry(0.09 * s, 10, 8), x, 0.06 + 0.17 * s, z, { sy: 0.7 });
    }
    K.done();
  };
  // ---------------------------------------------------------------- 淡水小白宮（前清淡水關稅務司官邸）
  // 1870 年代的白色殖民地式洋樓：三面是白色拱廊的迴廊，灰黑色四坡頂，坐在面向淡水河的山坡上。
  SITES.push({ region: 'north', key: 'xbgong', name: '淡水小白宮', x: -1652.1, z: -1925.31, angle: -0.51, hu: 1.43, hv: 0.93, skip: [[-1652.91, -1926.83]] });
  LM.xbgong = (c, S) => {
    const K = Kit(c), hu = 1.38, hv = 0.88;
    const white = c.stdMat(0.97, 0.97, 0.95, { roughness: 0.6 }, [0.55, 0.55, 0.52]);
    const stone = c.stdMat(0.62, 0.6, 0.56, { roughness: 0.9 }, [0.18, 0.17, 0.15]);
    const dark = c.stdMat(0.2, 0.24, 0.26, { roughness: 0.5 }, [0.6, 0.48, 0.28]);
    const m = { tile: c.stdMat(0.32, 0.34, 0.36, { roughness: 0.6, map: tileTex() }, [0.05, 0.05, 0.06]), tileD: c.stdMat(0.9, 0.9, 0.88, { roughness: 0.6, side: T.DoubleSide }, [0.4, 0.4, 0.38]), ridge: c.stdMat(0.26, 0.27, 0.28, { roughness: 0.6 }, [0.04, 0.04, 0.05]) };
    const gh = S.gh || (() => 0), lo = Math.min(gh(-hu, hv), gh(hu, hv), gh(0, hv), 0);
    K.box(stone, hu * 2 + 0.1, 0.16 - lo, hv * 2 + 0.1, 0, (0.16 + lo) / 2, 0);                          // 石砌的臺基（坡下那側比較高）
    K.box(white, hu * 1.5, 0.48, hv * 1.3, 0, 0.4, -0.1);                                                 // 屋身
    for (let i = 0; i < 4; i++) K.box(dark, 0.14, 0.26, 0.02, L(-0.8, 0.8, i / 3), 0.34, hv * 0.65 - 0.09);
    // 迴廊：正面七個拱、兩側各四個拱
    const H = 0.5, arc = (x, z, ry, w) => { K.at(x, 0.16, z, ry); K.box(white, 0.07, H - 0.1, 0.07, -w / 2, (H - 0.1) / 2, 0); K.add(white, new T.TorusGeometry(w / 2 - 0.035, 0.035, 4, 10, Math.PI), 0, H - 0.18, 0); K.at(0, 0, 0, 0); };
    for (let i = 0; i < 7; i++) arc(L(-hu, hu, i / 7) + hu / 7, hv, 0, hu * 2 / 7);
    K.box(white, 0.07, H - 0.1, 0.07, hu, 0.16 + (H - 0.1) / 2, hv);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) arc(sx * hu, L(hv, -hv, i / 4) - hv / 4, Math.PI / 2, hv * 2 / 4);
    K.box(white, hu * 2 + 0.06, 0.08, hv * 2 + 0.06, 0, 0.16 + H - 0.04, 0);                               // 簷口
    K.ring(white, hu, hv, 0.16, 0.08, 0.03);                                                                // 迴廊欄杆
    hip(K, m, { hu, hv, y: 0.16 + H, ov: 0.08, h: 0.42 });
    K.box(white, 0.1, 0.24, 0.1, -0.5, 0.16 + H + 0.3, -0.2); K.box(white, 0.1, 0.24, 0.1, 0.55, 0.16 + H + 0.3, -0.2);   // 煙囪
    K.done();
  };

  // ---------------------------------------------------------------- 指南宮凌霄寶殿
  // 貓空山腰的指南宮主殿：三層樓高的宮殿式建築，紅柱、黃橙色琉璃瓦的重簷，面向臺北盆地。
  SITES.push({ region: 'north', key: 'zhinan', name: '指南宮', x: -113.59, z: 216.34, angle: 2.926, hu: 2.42, hv: 2.72, skip: [[-115.12, 213.68]] });
  LM.zhinan = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.86, 0.84, 0.8, { roughness: 0.85 }, [0.3, 0.28, 0.24]),
      wall: c.stdMat(0.72, 0.16, 0.1, { roughness: 0.7 }, [0.45, 0.1, 0.05]),
      col: c.stdMat(0.7, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.18, 0.38, 0.36, { roughness: 0.6 }, [0.06, 0.14, 0.13]),
      wall2: c.stdMat(0.7, 0.14, 0.09, { roughness: 0.7 }, [0.45, 0.1, 0.05]),
      tile: c.stdMat(0.95, 0.66, 0.18, { roughness: 0.45, map: tt }, [0.35, 0.22, 0.04]),
      tileD: c.stdMat(0.7, 0.42, 0.1, { side: T.DoubleSide, roughness: 0.5 }, [0.22, 0.12, 0.02]),
      ridge: c.stdMat(0.92, 0.6, 0.16, { roughness: 0.45 }, [0.35, 0.2, 0.04]),
    };
    const gh = S.gh || (() => 0), lo = Math.min(gh(-2, 2.4), gh(2, 2.4), gh(-2, -2.4), gh(2, -2.4), 0);
    K.box(m.base, 4.9, 0.3 - lo, 5.4, 0, (0.3 + lo) / 2, 0);                                                // 臺基（山坡下那邊墊高）
    K.stairs(m.base, 1.2, 0.3, 4, 0.12, 0, 0, 2.7);
    // 一樓：寬大的殿身與一圈腰簷
    K.box(m.wall, 3.9, 0.55, 4.4, 0, 0.3 + 0.275, 0);
    K.colonnade(m.col, 2.05, 2.3, 0.3, 0.85, 8, 9, 0.04);
    K.skirt(m.tile, { hu: 2.35, hv: 2.6, iu: 1.75, iv: 2.0, h: 0.22, y: 0.88, p: 1.4, lift: 0.12, fascia: m.tileD, fasciaH: 0.04, ridge: m.ridge, ridgeR: 0.025, ns: 4, nt: 8, cell: 0.14 });
    // 二樓
    K.box(m.wall2, 3.3, 0.45, 3.8, 0, 1.1 + 0.225, 0);
    K.colonnade(m.col, 1.7, 1.95, 1.1, 1.55, 6, 7, 0.035);
    K.box(m.beam, 3.5, 0.06, 4.0, 0, 1.58, 0);
    K.skirt(m.tile, { hu: 2.05, hv: 2.3, iu: 1.45, iv: 1.7, h: 0.22, y: 1.6, p: 1.4, lift: 0.12, fascia: m.tileD, fasciaH: 0.04, ridge: m.ridge, ridgeR: 0.025, ns: 4, nt: 8, cell: 0.14 });
    // 三樓：重簷歇山頂
    K.at(0, 1.72, 0, 0);
    const top = hall(K, m, { hu: 1.4, hv: 1.6, y0: 0.08, H: 0.45, nu: 6, nv: 6, r: 0.032, ov: 0.42, gh: 0.5, dbl: true, H2: 0.16, swallow: false });
    K.at(0, 0, 0, 0);
    const gold = c.stdMat(0.95, 0.75, 0.3, { roughness: 0.3, metalness: 0.6 }, [0.6, 0.45, 0.12]);
    K.cyl(gold, 0.03, 0.08, 0.16, 10, 0, 1.72 + top + 0.1, 0);
    K.add(gold, new T.SphereGeometry(0.08, 10, 8), 0, 1.72 + top + 0.24, 0);
    K.done();
  };
  // ---------------------------------------------------------------- 燈塔（富貴角、三貂角、鼻頭角）
  // 共用的燈塔：塔身（n 邊形或圓）、可選的黑白橫紋、陽臺欄杆、玻璃燈籠室、頂上的圓頂與避雷針
  const lighthouse = (c, K, o) => {
    const white = c.stdMat(0.96, 0.96, 0.95, { roughness: 0.55 }, [0.5, 0.5, 0.48]);
    const black = c.stdMat(0.1, 0.1, 0.11, { roughness: 0.5 }, [0.04, 0.04, 0.05]);
    const glass = c.stdMat(0.85, 0.9, 0.85, { roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.6 }, [1, 0.95, 0.7]);
    const lamp = c.stdMat(1, 0.95, 0.75, { roughness: 0.3 }, [1, 0.92, 0.6]);
    const seg = o.seg || 20, H = o.H, r0 = o.r0, r1 = o.r1, y0 = o.y0 || 0;
    if (o.bands) {
      for (let i = 0; i < o.bands; i++) { const t0 = i / o.bands, t1 = (i + 1) / o.bands; K.cyl(i % 2 ? white : black, L(r0, r1, t1), L(r0, r1, t0), H / o.bands, seg, 0, y0 + H * (t0 + t1) / 2, 0, { flat: seg < 12 }); }
    } else K.cyl(white, r1, r0, H, seg, 0, y0 + H / 2, 0, { flat: seg < 12 });
    K.cyl(o.bands ? black : white, r1 + 0.1, r1 + 0.06, 0.05, seg, 0, y0 + H + 0.025, 0, { flat: seg < 12 });                        // 陽臺
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.box(black, 0.012, 0.09, 0.012, Math.sin(a) * (r1 + 0.08), y0 + H + 0.1, Math.cos(a) * (r1 + 0.08)); }
    K.add(black, new T.TorusGeometry(r1 + 0.08, 0.008, 4, 24), 0, y0 + H + 0.145, 0, { rx: Math.PI / 2 });
    const lr = r1 * 0.62;
    K.cyl(o.bands ? black : white, lr, lr, 0.06, 12, 0, y0 + H + 0.08, 0);
    K.cyl(glass, lr, lr, 0.2, 12, 0, y0 + H + 0.21, 0, { open: true });
    K.cyl(lamp, 0.05, 0.05, 0.1, 8, 0, y0 + H + 0.2, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; K.box(black, 0.012, 0.2, 0.012, Math.sin(a) * lr, y0 + H + 0.21, Math.cos(a) * lr); }
    K.add(o.dome || black, new T.SphereGeometry(lr * 1.08, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, y0 + H + 0.31, 0, { sy: 0.8 });
    K.cyl(black, 0.006, 0.012, 0.16, 6, 0, y0 + H + 0.31 + lr * 0.85 + 0.08, 0);
    return { white, black };
  };
  SITES.push({ region: 'north', key: 'fugui', name: '富貴角燈塔', x: -638.38, z: -3300.97, angle: 0.3, hu: 0.45, hv: 0.45, skip: [[-639.52, -3299.72], [-638.24, -3299.15]] });
  LM.fugui = (c, S) => {
    // 臺灣本島最北端的燈塔：八角形、黑白相間的橫紋塔身，高 14.3 公尺
    const K = Kit(c), gh = S.gh || (() => 0), y0 = Math.max(0, gh(0, 0));
    K.at(0, y0, 0, 0);
    const m = lighthouse(c, K, { H: 1.2, r0: 0.34, r1: 0.27, seg: 8, bands: 6 });
    // 燈塔旁的白色值班室（原本資料裡的高度太高，換成一層樓）
    const roofM = c.stdMat(0.3, 0.32, 0.34, { roughness: 0.6 }, [0.05, 0.05, 0.06]);
    for (const [wx, wz, w, d] of [[-640.38, -3299.48, 1.39, 1.1], [-638.67, -3299.02, 0.75, 0.5]]) {
      const l = toL(S, wx, wz), y = Math.max(0, gh(l[0], l[1])) - y0;
      K.at(l[0], y0 + y, l[1], 0.94 - S.angle); K.box(m.white, w, 0.3, d, 0, 0.15, 0); K.box(roofM, w + 0.06, 0.04, d + 0.06, 0, 0.32, 0);
    }
    K.at(0, 0, 0, 0);
    K.done();
  };
  SITES.push({ region: 'north', key: 'sandiao', name: '三貂角燈塔', x: 4055.3, z: -83.35, angle: 0, hu: 0.6, hv: 0.5, skip: [[4055.19, -84.09]] });
  LM.sandiao = (c, S) => {
    // 臺灣本島最東端的燈塔：白色圓塔，高 16.5 公尺，塔身西側接著一棟白色的值班室
    const K = Kit(c);
    const m = lighthouse(c, K, { H: 1.4, r0: 0.34, r1: 0.28, seg: 24 });
    K.box(m.white, 0.6, 0.4, 1.0, -0.55, 0.2, -0.05);
    K.box(m.white, 0.66, 0.05, 1.06, -0.55, 0.42, -0.05);
    K.done();
  };
  SITES.push({ region: 'north', key: 'bitou', name: '鼻頭角燈塔', x: 3264.08, z: -1423.64, angle: 0.75, hu: 0.4, hv: 0.4, skip: [[3264.69, -1421.99], [3264.27, -1424.8], [3265.09, -1426.48]] });
  LM.bitou = (c, S) => {
    // 鼻頭角岬角上的白色燈塔，塔身矮（約 12 公尺），蓋在海拔 60 公尺的崖頂
    const K = Kit(c), gh = S.gh || (() => 0), y0 = Math.max(0, gh(0, 0));
    K.at(0, y0, 0, 0);
    const m = lighthouse(c, K, { H: 0.85, r0: 0.28, r1: 0.24, seg: 24 });
    K.at(0, 0, 0, 0);
    // 旁邊的值班宿舍：低矮的白色平房（原本資料裡的高度太高，換成一層樓）
    const roofM = c.stdMat(0.36, 0.42, 0.46, { roughness: 0.6 }, [0.05, 0.06, 0.07]);
    for (const [wx, wz, w, d] of [[3263.83, -1422.16, 1.49, 0.92], [3263.72, -1424.6, 0.62, 1.06], [3264.6, -1426.38, 0.62, 0.86]]) {
      const l = toL(S, wx, wz), y = gh(l[0], l[1]);
      K.at(l[0], y, l[1], -1.49); K.box(m.white, w, 0.72, d, 0, -0.04, 0); K.box(roofM, w + 0.06, 0.05, d + 0.06, 0, 0.34, 0); K.at(0, 0, 0, 0);
    }
    K.done();
  };
  // ---------------------------------------------------------------- 國民革命忠烈祠
  // 圓山腳下仿北京太和殿的祠廟：紅牆紅柱、黃色琉璃瓦；南邊是山門（儀隊交接的地方），進去是廣場、鐘鼓樓，最北是重簷廡殿頂的大殿。
  SITES.push({ region: 'north', key: 'martyrs', name: '國民革命忠烈祠', x: -677.5, z: -878.5, angle: 0.165, hu: 6.5, hv: 13.5, skip: [[-681.28, -888.31], [-685.36, -888.53], [-681.37, -876.74], [-670.62, -878.21], [-685.18, -874.62], [-685.23, -869.3], [-680.74, -880.77], [-673.08, -885.28]] });
  LM.martyrs = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.9, 0.89, 0.86, { roughness: 0.8 }, [0.35, 0.34, 0.3]),
      wall: c.stdMat(0.7, 0.15, 0.1, { roughness: 0.7 }, [0.45, 0.1, 0.05]),
      col: c.stdMat(0.72, 0.12, 0.08, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.16, 0.36, 0.38, { roughness: 0.6 }, [0.05, 0.13, 0.14]),
      wall2: c.stdMat(0.7, 0.15, 0.1, { roughness: 0.7 }, [0.45, 0.1, 0.05]),
      tile: c.stdMat(0.98, 0.72, 0.18, { roughness: 0.4, map: tt }, [0.38, 0.25, 0.04]),
      tileD: c.stdMat(0.72, 0.48, 0.1, { side: T.DoubleSide, roughness: 0.5 }, [0.24, 0.14, 0.02]),
      ridge: c.stdMat(0.95, 0.66, 0.16, { roughness: 0.4 }, [0.36, 0.22, 0.04]),
    };
    const put = (wx, wz, a, f) => { const l = toL(S, wx, wz); K.at(l[0], 0, l[1], a - S.angle); f(); K.at(0, 0, 0, 0); };
    // 大殿：三層白石臺基、重簷廡殿頂
    put(-678.6, -889.6, 0.171, () => {
      K.box(m.base, 6.2, 0.12, 3.7, 0, 0.06, 0); K.box(m.base, 5.9, 0.12, 3.4, 0, 0.18, 0);
      K.ring(m.base, 3.05, 1.82, 0.12, 0.08, 0.04);
      K.stairs(m.base, 1.2, 0.24, 4, 0.1, 0, 0, 1.7);
      hall(K, m, { hu: 2.6, hv: 1.4, y0: 0.26, H: 0.62, nu: 9, nv: 5, r: 0.045, ov: 0.42, gh: 0.55, dbl: true, H2: 0.22, hip: true });
    });
    // 山門：五開間、歇山頂，正中三個門洞
    const dark = c.stdMat(0.28, 0.08, 0.05, { roughness: 0.6 }, [0.2, 0.06, 0.03]);
    put(-674.85, -867.3, 0.165, () => {
      K.box(m.base, 3.6, 0.1, 1.2, 0, 0.05, 0);
      hall(K, m, { hu: 1.6, hv: 0.5, y0: 0.1, H: 0.5, nu: 5, r: 0.035, ov: 0.3, gh: 0.32 });
      for (const x of [-0.7, 0, 0.7]) K.box(dark, 0.36, 0.38, 0.03, x, 0.29, 0.41);
    });
    put(-674.85, -867.3, 0.165, () => { for (const x of [-0.7, 0, 0.7]) K.box(dark, 0.36, 0.38, 0.03, x, 0.29, -0.41); });
    // 鐘樓、鼓樓：方形的兩層小樓
    for (const [wx, wz] of [[-673.75, -882.3], [-680.7, -881.3]]) put(wx, wz, 0.165, () => {
      K.box(m.base, 0.9, 0.1, 0.9, 0, 0.05, 0);
      hall(K, m, { hu: 0.38, hv: 0.38, y0: 0.1, H: 0.36, nu: 2, nv: 2, r: 0.025, ov: 0.14, gh: 0.18, dbl: true, H2: 0.14 });
    });
    // 西側迴廊與廂房
    put(-684.66, -880.06, Math.PI / 2, () => hall(K, m, { hu: 5.45, hv: 0.48, y0: 0.06, H: 0.32, nu: 16, r: 0.022, ov: 0.12, gh: 0.14 }));
    put(-684.71, -871.63, Math.PI / 2, () => hall(K, m, { hu: 2.35, hv: 0.5, y0: 0.06, H: 0.32, nu: 7, r: 0.022, ov: 0.12, gh: 0.14 }));
    put(-684.85, -887.78, -1.385, () => hall(K, m, { hu: 0.75, hv: 0.38, y0: 0.06, H: 0.3, nu: 3, r: 0.02, ov: 0.1, gh: 0.14 }));
    put(-681.65, -875.8, -1.326, () => hall(K, m, { hu: 0.78, hv: 0.42, y0: 0.06, H: 0.3, nu: 3, r: 0.02, ov: 0.1, gh: 0.14 }));
    put(-671.05, -877.2, -1.406, () => hall(K, m, { hu: 0.85, hv: 0.55, y0: 0.06, H: 0.3, nu: 3, r: 0.02, ov: 0.1, gh: 0.14 }));
    K.done();
  };
  // ---------------------------------------------------------------- 淡水禮拜堂
  // 1933 年馬偕之子偕叡廉設計的紅磚哥德式教堂：陡斜的屋頂、尖拱窗與扶壁，南端一座方形鐘樓，頂上是尖塔。
  SITES.push({ region: 'north', key: 'tschurch', name: '淡水禮拜堂', x: -1629.33, z: -1902.04, angle: 1.086, hu: 1.32, hv: 0.7, skip: [[-1629.3, -1903.2]] });
  LM.tschurch = (c, S) => {
    const K = Kit(c);
    const bw = winTex('n_tsc', { nx: 6, ny: 1, frame: '#9c3f2c', glass: ['#3b3f5a', '#46406a', '#2f3a52'], gx: 0.62, gy: 0.3, lit: 0.8, litCols: ['#ffd890', '#ffe9b8'], seed: 81 });
    const brick = c.stdMat(1, 1, 1, { roughness: 0.8, map: bw.map, emissiveMap: bw.emis }, LIT);
    const red = c.stdMat(0.6, 0.24, 0.17, { roughness: 0.8 }, [0.3, 0.1, 0.06]);
    const white = c.stdMat(0.88, 0.86, 0.8, { roughness: 0.7 }, [0.4, 0.38, 0.32]);
    const roof = c.stdMat(0.3, 0.3, 0.32, { roughness: 0.6, map: tileTex() }, [0.05, 0.05, 0.06]);
    const H = 0.62, hu = 1.0, hv = 0.52, x0 = 0.2;
    K.box(white, hu * 2 + 0.08, 0.08, hv * 2 + 0.08, x0, 0.04, 0);
    K.box(brick, hu * 2, H, hv * 2, x0, H / 2, 0, { cell: [hu * 2 / 6, H] });
    for (let i = 0; i <= 6; i++) for (const sz of [-1, 1]) K.box(red, 0.08, H * 0.8, 0.08, x0 - hu + i * hu / 3, H * 0.4, sz * (hv + 0.03));   // 扶壁
    K.at(x0, 0, 0, 0); K.gable(roof, red, { hu, hv: hv + 0.06, h: 0.62, y: H, p: 1, over: 0.06, cell: 0.16 }); K.at(0, 0, 0, 0);
    // 鐘樓
    const tx = x0 - hu - 0.2;
    K.box(brick, 0.5, 1.45, 0.5, tx, 0.725, 0.05, { cell: [0.25, 0.36] });
    for (const y of [0.5, 1.0, 1.45]) K.box(white, 0.54, 0.04, 0.54, tx, y, 0.05);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(brick, 0.08, 0.16, 0.08, tx + sx * 0.23, 1.53, 0.05 + sz * 0.23);   // 四角的小尖塔
    K.loft(roof, SQ, [[1.47, 0.22], [2.05, 0.01]], { x: tx, z: 0.05 });
    K.box(white, 0.02, 0.18, 0.02, tx, 2.12, 0.05); K.box(white, 0.1, 0.02, 0.02, tx, 2.15, 0.05);
    // 正面的尖拱門
    const dark = c.stdMat(0.18, 0.12, 0.1, { roughness: 0.6 }, [0.5, 0.35, 0.2]);
    K.box(dark, 0.03, 0.3, 0.18, tx - 0.26, 0.15, 0.05);
    K.done();
  };

  // ---------------------------------------------------------------- 牛津學堂（真理大學）
  // 1882 年馬偕創辦的學堂：一層樓的紅磚四合院，屋脊上立著一座座白色的小塔（仿佛塔與中式屋頂的混合）。
  SITES.push({ region: 'north', key: 'oxford', name: '牛津學堂', x: -1669.93, z: -1946.61, angle: 1.249, hu: 1.9, hv: 1.23, skip: [[-1668.16, -1947.98]] });
  LM.oxford = (c, S) => {
    const K = Kit(c);
    const P = poly(S, [-1668.2, -1948, -1670.5, -1948.8, -1670.6, -1948.4, -1670.8, -1947.8, -1670.3, -1947.6, -1670.5, -1946.8, -1671, -1947, -1671.7, -1945.2, -1669.5, -1944.5, -1668.9, -1946.3, -1669.5, -1946.5, -1669.2, -1947.2, -1668.5, -1947]);
    const bw = winTex('n_oxf', { nx: 4, ny: 1, frame: '#a7432f', glass: ['#2c3238', '#3a4048'], gx: 0.55, gy: 0.4, lit: 0.6, sill: '#e8ddc8', seed: 82 });
    const brick = c.stdMat(1, 1, 1, { roughness: 0.8, map: bw.map, emissiveMap: bw.emis }, LIT);
    const roof = c.stdMat(0.5, 0.3, 0.24, { roughness: 0.65, map: tileTex() }, [0.08, 0.05, 0.04]);
    const white = c.stdMat(0.95, 0.94, 0.9, { roughness: 0.6 }, [0.45, 0.44, 0.4]);
    const H = 0.48;
    K.loft(white, P, [[-0.2, 1.01], [0.08, 1.01]]);
    K.loft(brick, P, [[0.08, 1], [H, 1]], { cell: [0.4, H - 0.08] });
    K.loft(white, P, [[H, 1.02], [H + 0.04, 1.02]]);
    const I = roofP(K, roof, simp(P, 0.2), H + 0.04, 0.26, 0.32, 0.1);
    // 屋頂上的小塔：每個轉角一座
    const Q = simp(P, 0.2);
    for (const p of Q) {
      const x = p[0] * 0.96, z = p[1] * 0.96;
      K.box(white, 0.12, 0.12, 0.12, x, H + 0.12, z);
      for (let k = 0; k < 3; k++) K.box(white, 0.1 - k * 0.025, 0.05, 0.1 - k * 0.025, x, H + 0.21 + k * 0.06, z);
      K.cyl(white, 0.005, 0.02, 0.08, 6, x, H + 0.42, z);
    }
    K.done();
  };

  // ---------------------------------------------------------------- 基隆奠濟宮（廟口）
  // 基隆廟口夜市中間的開漳聖王廟：三進的閩南式廟宇，燕尾脊、彩色剪黏，廟前就是夜市的攤位。
  SITES.push({ region: 'north', key: 'dianji', name: '奠濟宮', x: 1443.6, z: -1415.65, angle: 0, hu: 1.1, hv: 1.85, skip: [[1442.47, -1417.47]] });
  LM.dianji = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.74, 0.72, 0.68, { roughness: 0.85 }, [0.24, 0.22, 0.19]),
      wall: c.stdMat(0.72, 0.22, 0.14, { roughness: 0.75 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.66, 0.14, 0.09, { roughness: 0.65 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.22, 0.4, 0.38, { roughness: 0.6 }, [0.07, 0.14, 0.13]),
      tile: c.stdMat(0.92, 0.44, 0.18, { roughness: 0.5, map: tt }, [0.28, 0.12, 0.04]),
      tileD: c.stdMat(0.66, 0.28, 0.12, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.3, 0.55, 0.45, { roughness: 0.5 }, [0.1, 0.2, 0.15]),
    };
    temple(K, m, Object.assign({}, S, { hu: 1.05, hv: 1.8 }));
    K.done();
  };
  // ---------------------------------------------------------------- 臺北市立兒童新樂園：水果摩天輪
  // 士林的兒童樂園裡的摩天輪，車廂是一顆顆水果的顏色；直徑約 34 公尺，A 字形支架立在地面上。
  SITES.push({ region: 'north', key: 'kidwheel', name: '兒童新樂園摩天輪', x: -854.2, z: -1080.5, angle: 1.918, hu: 0.8, hv: 2.0, skip: [[-854.28, -1079.37], [-854.82, -1081.6]] });
  LM.kidwheel = (c, S) => {
    const K = Kit(c);
    const steel = c.stdMat(0.95, 0.95, 0.97, { roughness: 0.4 }, [0.7, 0.75, 0.95]);
    const hub = c.stdMat(0.2, 0.55, 0.85, { roughness: 0.45 }, [0.2, 0.45, 0.9]);
    const fruit = [[0.95, 0.25, 0.2], [0.98, 0.75, 0.15], [0.55, 0.8, 0.25], [0.95, 0.5, 0.65], [0.6, 0.35, 0.8], [0.98, 0.9, 0.3]].map((q) => c.stdMat(q[0], q[1], q[2], { roughness: 0.45 }, [q[0] * 0.8, q[1] * 0.8, q[2] * 0.8]));
    const R = 1.7, cy = R + 0.35, w = 0.1;
    for (const sx of [-w, w]) { K.add(steel, new T.TorusGeometry(R, 0.035, 6, 60), sx, cy, 0, { ry: Math.PI / 2 }); K.add(steel, new T.TorusGeometry(R * 0.4, 0.025, 6, 30), sx, cy, 0, { ry: Math.PI / 2 }); }
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, y = cy + Math.cos(a) * R, z = Math.sin(a) * R;
      for (const sx of [-w, w]) K.rod(steel, V3(sx, cy, 0), V3(sx, y, z), 0.012);
      K.rod(steel, V3(-w, y, z), V3(w, y, z), 0.012);
      K.add(fruit[i % fruit.length], new T.SphereGeometry(0.13, 10, 8), 0, y - 0.15, z);                       // 水果造型的車廂
      K.rod(steel, V3(0, y, z), V3(0, y - 0.04, z), 0.01);
    }
    K.cyl(hub, 0.14, 0.14, 0.34, 14, 0, cy, 0, { rz: Math.PI / 2 });
    for (const sx of [-0.2, 0.2]) for (const sz of [-1, 1]) K.rod(steel, V3(sx, cy, 0), V3(sx * 2.6, 0, sz * 0.95), 0.045);
    K.box(hub, 1.3, 0.12, 2.4, 0, 0.06, 0);
    // 旁邊的「假火山」：一座小小的人造火山（原本資料裡的方盒子換成火山錐）
    const rock = c.stdMat(0.5, 0.36, 0.28, { roughness: 0.95 }, [0.12, 0.08, 0.06]), lava = c.stdMat(0.95, 0.4, 0.12, { roughness: 0.6 }, [0.9, 0.3, 0.05]);
    const v = toL(S, -853.15, -1079.44);
    K.at(v[0], 0, v[1], 0.3);
    K.lathe(rock, [[0.95, 0], [0.75, 0.15], [0.4, 0.5], [0.22, 0.72], [0.001, 0.75]], 14, 0, 0, 0, { sx: 1.4 });
    K.cyl(lava, 0.2, 0.2, 0.04, 12, 0, 0.73, 0, { sx: 1.4 });
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 大溪橋
  // 大漢溪上的人行吊橋（2009 年重建）：兩端是仿大溪老街巴洛克立面的白色橋門，主纜從橋門頂垂下、一路用吊索拉住橋面。
  SITES.push({ region: 'north', key: 'daxibr', name: '大溪橋', x: -3201.16, z: 1271.4, angle: -0.2547, hu: 17.4, hv: 0.6, skip: [] });
  LM.daxibr = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), HL = 17.36;
    const white = c.stdMat(0.95, 0.93, 0.88, { roughness: 0.6 }, [0.6, 0.58, 0.52]);
    const trim = c.stdMat(0.78, 0.7, 0.58, { roughness: 0.6 }, [0.35, 0.3, 0.22]);
    const cable = c.stdMat(0.85, 0.85, 0.88, { roughness: 0.4, metalness: 0.5 }, [0.7, 0.65, 0.5]);
    const deckM = c.stdMat(0.62, 0.5, 0.42, { roughness: 0.85 }, [0.2, 0.16, 0.12]);
    const yW = Math.max(gh(-HL, 0), 0), yE = Math.max(gh(HL, 0), 0), yd = (x) => L(yW, yE, (x + HL) / (2 * HL)) + 0.78;   // 地圖畫的橋面約在岸邊地面上 0.78
    // 橋面（蓋在原本的橋上，稍微高一點）
    { const P = []; const n = 20; for (let i = 0; i < n; i++) { const x0 = L(-HL, HL, i / n), x1 = L(-HL, HL, (i + 1) / n); K.at((x0 + x1) / 2, (yd(x0) + yd(x1)) / 2, 0, 0); for (const sz of [-1, 1]) K.box(white, x1 - x0 + 0.01, 0.1, 0.03, 0, 0.08, sz * 0.3); K.at(0, 0, 0, 0); } }
    // 兩端的巴洛克橋門
    const gate = (x, dir) => {
      const y = yd(x);
      K.at(x, y, 0, 0);
      for (const sz of [-1, 1]) { K.box(white, 0.35, 1.55, 0.3, 0, 0.775, sz * 0.48); K.box(trim, 0.38, 0.06, 0.33, 0, 1.0, sz * 0.48); }
      K.box(white, 0.3, 0.32, 1.3, 0, 1.42, 0);                                                          // 拱上的牆
      K.add(white, new T.TorusGeometry(0.3, 0.06, 6, 14, Math.PI), 0, 1.0, 0, { ry: Math.PI / 2 });       // 拱圈
      K.box(trim, 0.34, 0.06, 1.36, 0, 1.6, 0);
      K.add(white, new T.CylinderGeometry(0.45, 0.45, 0.28, 20, 1, false, 0, Math.PI), 0, 1.63, 0, { rz: Math.PI / 2, sy: 1, sx: 1 });   // 山頭的弧形
      for (const sz of [-1, 1]) K.add(trim, new T.SphereGeometry(0.07, 8, 6), 0, 1.65, sz * 0.62);
      K.at(0, 0, 0, 0);
      return V3(x, y + 1.55, 0);
    };
    const A = gate(-HL + 0.4, 1), B = gate(HL - 0.4, -1);
    // 主纜與吊索
    for (const sz of [-0.48, 0.48]) {
      const N = 40, pts = [];
      for (let i = 0; i <= N; i++) { const t = i / N, x = L(A.x, B.x, t), y = L(A.y, B.y, t) - 1.25 * 4 * t * (1 - t); pts.push(V3(x, y, sz)); }
      for (let i = 0; i < N; i++) K.rod(cable, pts[i], pts[i + 1], 0.025);
      for (let i = 2; i < N - 1; i += 2) K.rod(cable, pts[i], V3(pts[i].x, yd(pts[i].x) + 0.08, sz * 0.5), 0.006);
    }
    K.done();
  };
  // ================================================================ 第二批
  // 日式木造屋的共用材質：深色木板牆、白灰泥、黑瓦
  const wafu = (c) => ({
    wood: c.stdMat(0.42, 0.3, 0.2, { roughness: 0.8, map: lineTex('n_wfw', 24, 1, '#6e4c30', '#4a3220', 2) }, [0.12, 0.08, 0.05]),
    plaster: c.stdMat(0.92, 0.9, 0.84, { roughness: 0.8 }, [0.4, 0.38, 0.33]),
    stone: c.stdMat(0.6, 0.58, 0.54, { roughness: 0.9 }, [0.18, 0.17, 0.15]),
    win: c.stdMat(0.85, 0.82, 0.7, { roughness: 0.5 }, [0.9, 0.75, 0.45]),
    m: { tile: c.stdMat(0.26, 0.27, 0.29, { roughness: 0.55, map: tileTex() }, [0.04, 0.04, 0.05]), tileD: c.stdMat(0.2, 0.2, 0.22, { roughness: 0.6, side: T.DoubleSide }, [0.03, 0.03, 0.04]), ridge: c.stdMat(0.18, 0.18, 0.2, { roughness: 0.5 }, [0.03, 0.03, 0.03]), gableWall: c.stdMat(0.42, 0.3, 0.2, { roughness: 0.8 }, [0.12, 0.08, 0.05]) },
  });
  // 一棟日式平房：石臺基、木牆、一圈拉門窗、入母屋造（或寄棟）屋頂
  const wahouse = (K, W, o) => {
    const y0 = o.y0 || 0.08, H = o.H || 0.3;
    K.box(W.stone, o.hu * 2 + 0.1, y0 + 0.3, o.hv * 2 + 0.1, 0, y0 / 2 - 0.15, 0);
    K.box(W.wood, o.hu * 2, H, o.hv * 2, 0, y0 + H / 2, 0, { cell: [0.5, H] });
    for (const sz of [-1, 1]) K.box(W.win, o.hu * 1.6, H * 0.55, 0.02, 0, y0 + H * 0.5, sz * (o.hv + 0.005));
    if (o.hip) hip(K, W.m, { hu: o.hu, hv: o.hv, y: y0 + H, ov: o.ov || 0.14, h: o.rh || 0.32 });
    else irimoya(K, W.m, { hu: o.hu, hv: o.hv, y: y0 + H, ov: o.ov || 0.14, h1: o.rh ? o.rh * 0.5 : 0.18, h2: o.rh ? o.rh * 0.6 : 0.22 });
  };

  // ---------------------------------------------------------------- 基隆 KEELUNG 地標
  // 虎仔山上仿好萊塢標誌的白色大字「KEELUNG」，面向東邊的基隆港，晚上會亮燈。
  SITES.push({ region: 'north', key: 'kllogo', name: 'KEELUNG地標', x: 1385.76, z: -1494.32, angle: 0.97, hu: 2.1, hv: 0.3, skip: [] });
  LM.kllogo = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const white = c.stdMat(0.97, 0.97, 0.97, { roughness: 0.5 }, [1, 1, 0.95]);
    const steel = c.stdMat(0.4, 0.42, 0.44, { roughness: 0.6 }, [0.05, 0.05, 0.05]);
    // 每個字母用筆畫（x0, y0, x1, y1）組成，字格 0~1 寬、0~1 高
    const F = {
      K: [[0, 0, 0, 1], [0, 0.5, 0.9, 1], [0.25, 0.62, 0.9, 0]],
      E: [[0, 0, 0, 1], [0, 1, 0.85, 1], [0, 0.5, 0.7, 0.5], [0, 0, 0.85, 0]],
      L: [[0, 0, 0, 1], [0, 0, 0.85, 0]],
      U: [[0, 0.15, 0, 1], [0.85, 0.15, 0.85, 1], [0, 0.15, 0.2, 0], [0.2, 0, 0.65, 0], [0.65, 0, 0.85, 0.15]],
      N: [[0, 0, 0, 1], [0, 1, 0.85, 0], [0.85, 0, 0.85, 1]],
      G: [[0.85, 0.85, 0.6, 1], [0.6, 1, 0.2, 1], [0.2, 1, 0, 0.75], [0, 0.75, 0, 0.25], [0, 0.25, 0.2, 0], [0.2, 0, 0.7, 0], [0.7, 0, 0.85, 0.2], [0.85, 0.2, 0.85, 0.45], [0.85, 0.45, 0.45, 0.45]],
    };
    const word = 'KEELUNG', sz = 0.55, gap = 0.62, w0 = -(word.length - 1) * gap / 2 - sz * 0.42, th = 0.09;
    for (let i = 0; i < word.length; i++) {
      const bx = w0 + i * gap, base = gh(bx + sz * 0.4, 0) + 0.12;
      for (const [x0, y0, x1, y1] of F[word[i]]) {
        const ax = bx + x0 * sz, ay = base + y0 * sz, bx2 = bx + x1 * sz, by = base + y1 * sz, l = Math.hypot(bx2 - ax, by - ay);
        K.box(white, l + th, th, 0.06, (ax + bx2) / 2, (ay + by) / 2, 0, { rz: Math.atan2(by - ay, bx2 - ax) });
      }
      K.box(steel, 0.04, 0.3, 0.04, bx + sz * 0.4, base - 0.05, -0.1);   // 背後的支腳
    }
    K.done();
  };

  // ---------------------------------------------------------------- 北投地熱谷
  // 北投溪源頭的硫磺泉池：青綠色的熱水池終年冒著白煙，池邊有步道環繞。
  SITES.push({ region: 'north', key: 'drgu', name: '北投地熱谷', x: -889.0, z: -1526.7, angle: 0, hu: 3.3, hv: 3.3, skip: [] });
  LM.drgu = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(23);
    const pool = c.stdMat(0.55, 0.82, 0.78, { roughness: 0.15, metalness: 0.1 }, [0.1, 0.2, 0.18]);
    const steam = c.stdMat(1, 1, 1, { roughness: 1, transparent: true, opacity: 0.38, depthWrite: false }, [0.3, 0.3, 0.3]);
    const wood = c.stdMat(0.55, 0.38, 0.24, { roughness: 0.8 }, [0.15, 0.1, 0.06]);
    const y = gh(0, 0) + 0.04;
    // 一團團往上飄的蒸氣
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()), x = Math.cos(a) * d * 2.0, z = Math.sin(a) * d * 1.3, h = r();
      K.add(steam, new T.SphereGeometry(0.3 + h * 0.35, 10, 8), x + h * 0.4, gh(x, z) + 0.3 + h * 1.3, z, { sy: 0.7 });
    }
    K.done();
  };

  // ---------------------------------------------------------------- 九份昇平戲院
  // 1934 年的老戲院：灰白洗石子的正面，上緣是弧形的山牆，掛著「昇平戲院」的招牌；後面是長條的放映廳。
  SITES.push({ region: 'north', key: 'shengping', name: '昇平戲院', x: 2454.14, z: -1199.94, angle: 0.569, hu: 1.48, hv: 0.76, skip: [[2455.01, -1201.31]] });
  LM.shengping = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const wall = c.stdMat(0.82, 0.8, 0.75, { roughness: 0.85 }, [0.3, 0.29, 0.26]);
    const roof = c.stdMat(0.35, 0.37, 0.38, { roughness: 0.6, map: tileTex() }, [0.05, 0.05, 0.06]);
    const red = c.stdMat(0.65, 0.12, 0.1, { roughness: 0.6 }, [0.7, 0.15, 0.08]);
    const gold = c.stdMat(0.95, 0.82, 0.4, { roughness: 0.4 }, [0.9, 0.7, 0.3]);
    const dark = c.stdMat(0.15, 0.13, 0.12, { roughness: 0.6 }, [0.5, 0.35, 0.2]);
    const lo = Math.min(gh(-1.4, 0), gh(1.4, 0), gh(0, -0.7), gh(0, 0.7), 0);
    K.box(wall, 2.9, 0.5 - lo, 1.45, 0, (0.5 + lo) / 2, 0);
    K.gable(roof, wall, { hu: 1.45, hv: 0.78, h: 0.3, y: 0.5, p: 1, over: 0.05, cell: 0.16 });
    // 正面：西南端的山牆立面
    const fx = -1.48;
    K.box(wall, 0.12, 0.95, 1.5, fx, 0.475, 0);
    K.add(wall, new T.CylinderGeometry(0.75, 0.75, 0.12, 20, 1, false, 0, Math.PI), fx, 0.95, 0, { rz: Math.PI / 2, sx: 0.4 });
    K.box(red, 0.04, 0.2, 0.95, fx - 0.07, 0.72, 0);                                                     // 招牌
    for (let i = 0; i < 4; i++) K.box(gold, 0.02, 0.12, 0.14, fx - 0.095, 0.72, L(-0.33, 0.33, i / 3));
    K.box(dark, 0.03, 0.32, 0.5, fx - 0.07, 0.16, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 平溪菁桐車站
  // 1931 年的木造小站：日式木構、黑瓦的寄棟屋頂，月台邊是一排掛滿許願竹筒的木柵。
  SITES.push({ region: 'north', key: 'jingtong', name: '菁桐車站', x: 1250.29, z: -264.09, angle: 0.219, hu: 0.73, hv: 0.46, skip: [[1250.89, -264.67]] });
  LM.jingtong = (c, S) => {
    const K = Kit(c), W = wafu(c);
    wahouse(K, W, { hu: 0.68, hv: 0.4, y0: 0.06, H: 0.32, hip: true, ov: 0.16, rh: 0.26 });
    const sign = c.stdMat(0.95, 0.93, 0.85, { roughness: 0.6 }, [0.4, 0.4, 0.35]);
    K.box(sign, 0.4, 0.08, 0.02, 0, 0.3, 0.42);
    K.box(W.stone, 1.8, 0.1, 0.35, 0, 0.0, -0.75);                                                       // 月台
    K.done();
  };

  // ---------------------------------------------------------------- 陽明山草山行館
  // 1920 年代的日式木造招待所，後來是蔣中正的第一個官邸：深色木牆、黑瓦，沿著山坡一字排開。
  SITES.push({ region: 'north', key: 'caoshan', name: '草山行館', x: -625.25, z: -1707.3, angle: -0.785, hu: 2.09, hv: 0.95, skip: [[-624.11, -1705.49]] });
  LM.caoshan = (c, S) => {
    const K = Kit(c), W = wafu(c), gh = S.gh || (() => 0);
    const lo = Math.min(gh(-1.9, 0), gh(1.9, 0), gh(0, 0), 0);
    K.at(0, lo, 0, 0);
    K.box(W.stone, 4.0, -lo + 0.08, 1.2, 0, -lo / 2 + 0.04, 0);
    K.at(0, 0, 0, 0);
    wahouse(K, W, { hu: 1.9, hv: 0.48, y0: 0.1, H: 0.3, ov: 0.14, rh: 0.36 });
    K.at(0.6, 0, -0.55, 0); wahouse(K, W, { hu: 0.5, hv: 0.35, y0: 0.1, H: 0.3, ov: 0.1, rh: 0.28 }); K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 臺北市長官邸（市長官邸藝文沙龍）
  // 1940 年的日式木造宿舍：黑瓦、雨淋板的木牆，L 形的平面圍著一方日式庭園。
  SITES.push({ region: 'north', key: 'mayorres', name: '臺北市長官邸', x: -763.2, z: -445.79, angle: -0.233, hu: 1.96, hv: 1.28, skip: [[-761.23, -445.69]] });
  LM.mayorres = (c, S) => {
    const K = Kit(c), W = wafu(c);
    K.at(-0.3, 0, -0.5, 0); wahouse(K, W, { hu: 1.6, hv: 0.6, y0: 0.08, H: 0.3, ov: 0.14, rh: 0.36 }); K.at(0, 0, 0, 0);
    K.at(1.35, 0, 0.45, 0); wahouse(K, W, { hu: 0.55, hv: 0.6, y0: 0.08, H: 0.28, hip: true, ov: 0.12, rh: 0.28 }); K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 艋舺清水巖祖師廟
  // 1787 年建、供奉清水祖師的三川殿廟宇，與龍山寺、青山宮並稱艋舺三大廟門。
  SITES.push({ region: 'north', key: 'qsyan', name: '艋舺清水巖', x: -980.96, z: -444.42, angle: -0.183, hu: 1.39, hv: 1.05, skip: [[-982.3, -444.84]] });
  LM.qsyan = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.72, 0.7, 0.66, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(0.72, 0.24, 0.16, { roughness: 0.75 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.6, 0.58, 0.55, { roughness: 0.7 }, [0.25, 0.23, 0.2]),
      beam: c.stdMat(0.2, 0.36, 0.34, { roughness: 0.6 }, [0.07, 0.14, 0.13]),
      tile: c.stdMat(0.86, 0.4, 0.18, { roughness: 0.5, map: tt }, [0.26, 0.11, 0.04]),
      tileD: c.stdMat(0.64, 0.27, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.3, 0.52, 0.44, { roughness: 0.5 }, [0.1, 0.18, 0.14]),
    };
    temple(K, m, { hu: 1.3, hv: 1.0 });
    K.done();
  };

  // ---------------------------------------------------------------- 花博爭豔館
  // 原本的中山足球場改成的展覽館：橢圓的看臺外殼上，加蓋一整片白色的拱形大屋頂。
  SITES.push({ region: 'north', key: 'zhengyan', name: '花博爭豔館', x: -794.66, z: -769.76, angle: -1.515, hu: 9.62, hv: 8.23, skip: [[-792.74, -779.45]] });
  LM.zhengyan = (c, S) => {
    const K = Kit(c);
    const P = poly(S, [-792.7, -779.5, -799.2, -779.1, -800.4, -778.7, -801.3, -778.1, -802, -777.4, -802.5, -776.7, -802.9, -775.9, -803, -774.9, -802.6, -764.2, -802.4, -763.1, -802, -762.2, -801.4, -761.5, -800.9, -760.8, -800, -760.2, -798.8, -759.9, -789.8, -760.4, -788.9, -760.5, -788.1, -760.8, -787.4, -761.2, -786.9, -761.9, -786.5, -762.3, -786.3, -763.2, -786.1, -764, -786.2, -764.9, -786.5, -771.4, -786.8, -775.8, -786.8, -776.6, -787.1, -777.6, -787.6, -778.3, -788.2, -778.9, -789, -779.3, -789.8, -779.6, -790.9, -779.6]);
    const gw = winTex('n_zyg', { nx: 12, ny: 2, frame: '#c9ced2', glass: ['#425866', '#4a6270', '#3b5260'], gx: 0.08, gy: 0.12, lit: 0.6, seed: 91 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.4, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
    const roof = c.stdMat(0.95, 0.96, 0.97, { roughness: 0.45, side: T.DoubleSide, map: lineTex('n_zyr', 1, 20, '#ffffff', '#d6dade', 2) }, [0.4, 0.42, 0.45]);
    const steel = c.stdMat(0.85, 0.86, 0.88, { roughness: 0.4, metalness: 0.4 }, [0.2, 0.2, 0.22]);
    K.loft(wall, P, [[-0.2, 1], [0.9, 1]], { cell: [2, 0.9] });
    K.loft(steel, P, [[0.9, 1.01], [1.0, 1.01]], { cap: false });
    // 拱形大屋頂：沿著長軸（x）的一道道筒拱
    const hu = 7.6, hv = 7.2, rise = 1.4;
    K.grid(roof, (s2, t) => { const x = L(-hu, hu, s2), z = L(-hv, hv, t); return [x, 1.0 + rise * Math.sin(t * Math.PI) * (0.85 + 0.15 * Math.cos(s2 * Math.PI * 2 - Math.PI)), z]; }, 12, 24, [0, 1, 0], (s2, t) => [t, s2 * 8]);
    for (let i = 0; i <= 8; i++) { const x = L(-hu, hu, i / 8); for (let j = 0; j < 12; j++) { const t0 = j / 12, t1 = (j + 1) / 12; K.rod(steel, V3(x, 1.0 + rise * Math.sin(t0 * Math.PI) * (0.85 + 0.15 * Math.cos(i / 8 * Math.PI * 2 - Math.PI)) + 0.04, L(-hv, hv, t0)), V3(x, 1.0 + rise * Math.sin(t1 * Math.PI) * (0.85 + 0.15 * Math.cos(i / 8 * Math.PI * 2 - Math.PI)) + 0.04, L(-hv, hv, t1)), 0.05); } }
    K.done();
  };

  // ---------------------------------------------------------------- 北投普濟寺
  // 1905 年的日式佛寺（原「鐵真院」）：檜木構造、黑瓦的入母屋造屋頂，前面加一道唐破風的向拜。
  SITES.push({ region: 'north', key: 'puji', name: '北投普濟寺', x: -896.05, z: -1503.05, angle: 0, hu: 0.7, hv: 0.7, skip: [[-896.52, -1503.63]] });
  LM.puji = (c, S) => {
    const K = Kit(c), W = wafu(c), gh = S.gh || (() => 0);
    const lo = Math.min(gh(-0.6, -0.6), gh(0.6, -0.6), gh(-0.6, 0.6), gh(0.6, 0.6), 0);
    K.box(W.stone, 1.4, 0.2 - lo, 1.4, 0, (0.2 + lo) / 2 - 0.05, 0);
    K.at(0, 0.1, 0, 0);
    K.box(W.wood, 1.0, 0.36, 1.0, 0, 0.18, 0, { cell: [0.5, 0.36] });
    irimoya(K, W.m, { hu: 0.52, hv: 0.52, y: 0.36, ov: 0.2, h1: 0.24, h2: 0.3, lift: 0.04 });
    K.at(0, 0.1, 0.65, 0); irimoya(K, W.m, { hu: 0.26, hv: 0.14, y: 0.3, ov: 0.06, h1: 0.06, h2: 0.12 });
    for (const sx of [-1, 1]) K.box(W.wood, 0.04, 0.3, 0.04, sx * 0.24, 0.15, 0.1);
    K.at(0, 0, 0, 0);
    K.done();
  };
  // ---------------------------------------------------------------- 石門水庫大壩
  // 大漢溪上的土石壩（1964 年完工）：壩頂是一條車道，下游面是長滿草的斜坡；溢洪道那一段是混凝土的閘墩與一道道弧形閘門。
  SITES.push({ region: 'north', key: 'shimen', far: true, name: '石門水庫大壩', x: -3572.0, z: 2088.0, angle: 0, hu: 12, hv: 2, skip: [] });
  LM.shimen = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const W = [-3560.37, 2084.43, -3567.2, 2087.17, -3569.39, 2087.82, -3571.73, 2088.25, -3574.04, 2088.47, -3577.78, 2088.4, -3579.09, 2088.7, -3580.17, 2089.25, -3581.37, 2090.44, -3582.73, 2091.43, -3583.61, 2091.91];
    const P = poly(S, W);
    const grass = c.stdMat(0.42, 0.58, 0.32, { roughness: 0.95 }, [0.05, 0.08, 0.04]);
    const conc = c.stdMat(0.8, 0.79, 0.76, { roughness: 0.85 }, [0.3, 0.3, 0.28]);
    const road = c.stdMat(0.3, 0.3, 0.31, { roughness: 0.9 }, [0.05, 0.05, 0.05]);
    const gate = c.stdMat(0.3, 0.45, 0.6, { roughness: 0.5, metalness: 0.3 }, [0.1, 0.15, 0.2]);
    // 壩頂高度：比上游的水面高 0.5
    const wl = Math.max(gh(-2, 5), gh(2, 5), gh(0, 6));
    const crest = wl + 0.5;
    // 沿壩軸取樣
    const pts = [];
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5)); for (let k = 0; k < n; k++) pts.push([L(a[0], b[0], k / n), L(a[1], b[1], k / n)]); }
    pts.push(P[P.length - 1]);
    const N = pts.length, D = 9, NT = 14;
    const nrm = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; let nx = dz / l, nz = -dx / l; if (nz > 0) { nx = -nx; nz = -nz; } return [nx, nz]; };   // 指向下游（北邊，z 變小）
    const inGate = (x) => x > -3577.7 - S.x && x < -3567.4 - S.x;
    // 下游面：從壩頂往北一路往下，碰到地面就停
    for (const sect of [0]) {
      const pos = [];
      for (let i = 0; i + 1 < N; i++) {
        const g0 = inGate((pts[i][0] + pts[i + 1][0]) / 2);
        if ((sect === 1) !== g0) continue;
        for (let j = 0; j < NT; j++) {
          const q = (ii, t) => { const n = nrm(ii), d = t * D, x = pts[ii][0] + n[0] * (d + 0.4), z = pts[ii][1] + n[1] * (d + 0.4), y = Math.max(crest - d * (sect ? 0.9 : 0.42), gh(x, z) - 0.05); return [x, y, z]; };
          const a = q(i, j / NT), b = q(i + 1, j / NT), cc = q(i + 1, (j + 1) / NT), d = q(i, (j + 1) / NT);
          pos.push(a, b, cc, a, cc, d);
        }
      }
      const out = [];
      for (let k = 0; k < pos.length; k += 3) tri(K, null, out, pos[k], pos[k + 1], pos[k + 2]);
      K.tris(sect ? conc : grass, out);
    }
    // 上游面（往水裡斜下）與壩頂車道
    for (let i = 0; i + 1 < N; i++) {
      const a = pts[i], b = pts[i + 1], ln = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
      K.at((a[0] + b[0]) / 2, crest, (a[1] + b[1]) / 2, ry);
      K.box(road, ln + 0.05, 0.06, 0.6, 0, 0, 0);
      K.box(conc, ln + 0.05, 0.14, 0.06, 0, 0.07, 0.32); K.box(conc, ln + 0.05, 0.14, 0.06, 0, 0.07, -0.32);
      K.box(conc, ln + 0.05, 0.04, 1.6, 0, -0.5, 0.95, { rx: -0.55 });
      K.at(0, 0, 0, 0);
    }
    // 溢洪道閘門：閘墩與弧形閘門
    for (let x = -3577.2; x <= -3567.8; x += 1.35) {
      const lx = x - S.x; let best = pts[0]; for (const p2 of pts) if (Math.abs(p2[0] - lx) < Math.abs(best[0] - lx)) best = p2;
      K.box(conc, 0.25, 0.9, 1.0, best[0], crest + 0.35, best[1]);
      if (x + 1.35 <= -3567.8) K.box(gate, 1.05, 0.55, 0.08, best[0] + 0.67, crest + 0.1, best[1] - 0.3);
    }
    K.done();
  };
  // ---------------------------------------------------------------- 金山朱銘美術館：太極系列
  // 朱銘的戶外雕塑園區：草坡上一尊尊方方正正、像刀劈出來的青銅「太極」，最有名的是兩人推手的「太極拱門」。
  SITES.push({ region: 'north', key: 'juming', name: '朱銘美術館', x: 112.0, z: -2702.0, angle: 0.4, hu: 4.5, hv: 4.5, skip: [] });
  LM.juming = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(57);
    const bronze = c.stdMat(0.45, 0.36, 0.28, { roughness: 0.8, metalness: 0.3 }, [0.08, 0.06, 0.04]);
    const lawn = c.stdMat(0.4, 0.6, 0.3, { roughness: 0.95 }, [0.04, 0.07, 0.03]);
    // 一尊太極：弓步、雙臂往前推，全是粗獷的方塊；sc 是大小，ry 是朝向
    const taichi = (x, z, ry, sc) => {
      const y = gh(x, z) - 0.02, j = () => (r() - 0.5) * 0.25;
      K.at(x, y, z, ry);
      const b = (w, h, d, px, py, pz, o) => K.box(bronze, w * sc, h * sc, d * sc, px * sc, py * sc, pz * sc, Object.assign({ rx: j() * 0.6, rz: j() * 0.6 }, o || {}));
      b(0.28, 0.55, 0.3, -0.22, 0.27, -0.15, { rz: 0.35 });        // 後腿
      b(0.3, 0.5, 0.32, 0.22, 0.25, 0.15, { rz: -0.15 });          // 前腿（弓步）
      b(0.6, 0.55, 0.45, 0, 0.75, 0, { rz: 0.1 });                 // 軀幹
      b(0.25, 0.25, 0.24, 0.05, 1.15, 0.02);                       // 頭
      b(0.55, 0.2, 0.22, 0.4, 0.9, 0.12, { rz: -0.2 });            // 往前推的手臂
      b(0.5, 0.2, 0.22, 0.32, 0.78, -0.16, { rz: 0.1 });
      K.at(0, 0, 0, 0);
    };
    K.add(lawn, new T.CircleGeometry(1, 24), 0, gh(0, 0) + 0.02, 0, { rx: -Math.PI / 2, sx: 4.2, sy: 3.4 });
    taichi(-2.2, -1.2, 0.3, 0.9); taichi(-0.6, -2.0, 1.2, 0.7); taichi(1.6, -1.4, -0.5, 0.8); taichi(2.6, 1.0, 2.5, 0.6); taichi(-2.8, 1.4, -1.8, 0.65);
    // 太極拱門：兩尊對推、手掌相接成一道拱
    K.at(0.4, gh(0.4, 0.8), 0.8, 0.2);
    K.box(bronze, 0.5, 0.9, 0.5, -0.75, 0.45, 0, { rz: -0.12 }); K.box(bronze, 0.55, 0.6, 0.5, -0.65, 1.15, 0, { rz: -0.35 });
    K.box(bronze, 0.5, 0.9, 0.5, 0.75, 0.45, 0, { rz: 0.12 }); K.box(bronze, 0.55, 0.6, 0.5, 0.65, 1.15, 0, { rz: 0.35 });
    K.box(bronze, 0.9, 0.35, 0.45, 0, 1.5, 0); K.box(bronze, 0.28, 0.28, 0.3, -0.6, 1.62, 0.02); K.box(bronze, 0.28, 0.28, 0.3, 0.6, 1.62, -0.02);
    K.at(0, 0, 0, 0);
    K.done();
  };
  // ================================================================ 第三批（使用者指定）
  // ---------------------------------------------------------------- 華山1914文化創意產業園區
  // 原臺北酒廠：灰白色的米酒、紅酒、再製酒作業場（兩層、平頂），東側一排紅磚人字頂的「四連棟」倉庫，
  // 北邊的高塔區與果酒大樓，西側的紅磚鍋爐室與大煙囪，南邊只剩鋼骨屋架的烏梅酒廠。
  SITES.push({ region: 'north', key: 'huashan', name: '華山1914文化創意產業園區', x: -712.2, z: -494.4, angle: 0.224, hu: 7.0, hv: 7.5,
    skip: [[-715.27, -493.03], [-710.01, -491.87], [-711.2, -497.04], [-711.78, -499.53], [-708.85, -489.25], [-709.27, -491.07], [-708.28, -500.31], [-718.74, -488.69], [-718.81, -490.29], [-716.39, -494.5], [-715.71, -496.01], [-705.49, -494.17], [-708.75, -494.58], [-709.14, -496.25], [-709.53, -497.92], [-712.44, -495.51]] });
  LM.huashan = (c, S) => {
    const K = Kit(c);
    const bw = winTex('n_hsb', { nx: 6, ny: 1, frame: '#a4472f', glass: ['#2c3238', '#343a40', '#3a3530'], gx: 0.55, gy: 0.42, lit: 0.6, sill: '#d9cfc0', seed: 101 });
    const cw = winTex('n_hsc', { nx: 6, ny: 2, frame: '#d8d6cf', glass: ['#3a464e', '#44525a', '#36424a'], gx: 0.4, gy: 0.38, lit: 0.6, seed: 102 });
    const brick = c.stdMat(1, 1, 1, { roughness: 0.8, map: bw.map, emissiveMap: bw.emis }, LIT);
    const grey = c.stdMat(1, 1, 1, { roughness: 0.8, map: cw.map, emissiveMap: cw.emis }, LIT);
    const trim = c.stdMat(0.86, 0.85, 0.8, { roughness: 0.7 }, [0.3, 0.3, 0.27]);
    const roof = c.stdMat(0.32, 0.33, 0.35, { roughness: 0.6, map: lineTex('n_hsr', 18, 1, '#5a5c60', '#46484c', 3) }, [0.05, 0.05, 0.06]);
    const red = c.stdMat(0.6, 0.26, 0.18, { roughness: 0.8 }, [0.25, 0.1, 0.06]);
    const steel = c.stdMat(0.35, 0.33, 0.3, { roughness: 0.6, metalness: 0.4 }, [0.08, 0.07, 0.06]);
    const put = (wx, wz, f) => { const l = toL(S, wx, wz); K.at(l[0], 0, l[1], 0); f(); K.at(0, 0, 0, 0); };
    const flat = (wx, wz, hu, hv, H) => put(wx, wz, () => { K.box(grey, hu * 2, H, hv * 2, 0, H / 2, 0, { cell: [0.55, 0.42] }); K.box(trim, hu * 2 + 0.06, 0.06, hv * 2 + 0.06, 0, H + 0.03, 0); K.box(trim, hu * 2 + 0.04, 0.1, hv * 2 + 0.04, 0, 0.05, 0); });
    const shed = (wx, wz, hu, hv, H, rh) => put(wx, wz, () => { K.box(brick, hu * 2, H, hv * 2, 0, H / 2, 0, { cell: [0.42, H] }); K.gable(roof, red, { hu, hv: hv + 0.05, h: rh || hv * 0.55, y: H, p: 1, over: 0.06, cell: 0.2 }); });
    flat(-713.38, -494.28, 2.4, 1.08, 0.8);                    // 米酒作業場
    flat(-713.15, -491.73, 2.4, 0.84, 0.8);                    // 紅酒作業場
    flat(-713.17, -497.24, 2.3, 0.78, 0.72);                   // 再製酒作業場
    flat(-710.61, -490.17, 1.6, 0.78, 1.05);                   // 果酒大樓
    // 高塔區：三層的廠房，東端一座方塔
    flat(-710.69, -488.61, 2.25, 1.15, 0.9);
    put(-709.2, -488.9, () => { K.box(grey, 0.9, 2.3, 0.9, 0, 1.15, 0, { cell: [0.45, 0.4] }); K.box(trim, 0.98, 0.08, 0.98, 0, 2.34, 0); });
    shed(-713.85, -499.85, 2.2, 0.88, 0.45);                   // 包裝作業廠
    shed(-714.38, -495.29, 1.65, 0.45, 0.4, 0.22);             // 米酒作業場倉庫
    shed(-716.95, -488.18, 1.55, 1.4, 0.55, 0.5);              // 清酒工坊
    shed(-717.82, -492.5, 1.5, 1.8, 0.55, 0.55);               // 維修工場
    shed(-716.07, -493.71, 0.8, 0.72, 0.85, 0.35);             // 蒸餾室
    // 東側的四連棟：紅磚、一排人字屋頂
    for (const [x, z, hu, hv] of [[-707.16, -493.49, 1.6, 0.84], [-706.86, -495.19, 2.15, 0.82], [-707.15, -496.84, 2.55, 0.82], [-706.85, -499.09, 2.85, 0.88]]) shed(x, z, hu, hv, 0.45, 0.42);
    // 鍋爐室與紅磚大煙囪
    shed(-716.82, -496.57, 0.9, 0.78, 0.7, 0.35);
    put(-715.55, -496.35, () => {
      K.box(red, 0.5, 0.4, 0.5, 0, 0.2, 0);
      K.cyl(red, 0.14, 0.24, 3.4, 16, 0, 2.1, 0);
      for (const y of [1.2, 2.4, 3.6]) K.cyl(trim, L(0.23, 0.15, (y - 0.4) / 3.4), L(0.23, 0.15, (y - 0.4) / 3.4), 0.06, 16, 0, y, 0);
    });
    // 烏梅酒廠：只剩鋼骨屋架的開放空間
    put(-709.39, -501.0, () => {
      const hu = 1.15, hv = 0.95, H = 0.55;
      for (let i = 0; i <= 4; i++) { const x = L(-hu, hu, i / 4); for (const sz of [-1, 1]) K.rod(steel, V3(x, 0, sz * hv), V3(x, H, sz * hv), 0.03); K.rod(steel, V3(x, H, -hv), V3(x, H + 0.4, 0), 0.025); K.rod(steel, V3(x, H, hv), V3(x, H + 0.4, 0), 0.025); K.rod(steel, V3(x, H, -hv), V3(x, H, hv), 0.02); }
      for (const sz of [-1, 0, 1]) K.rod(steel, V3(-hu, sz ? H : H + 0.4, sz * hv), V3(hu, sz ? H : H + 0.4, sz * hv), 0.02);
      K.box(trim, hu * 2 + 0.1, 0.04, hv * 2 + 0.1, 0, 0.02, 0);
    });
    K.done();
  };
  // ---------------------------------------------------------------- 九份阿妹茶樓與豎崎路
  // 豎崎路石階旁、像《神隱少女》湯屋的木造茶樓：深色木牆、一層層黑瓦屋簷，陽臺掛滿紅燈籠，順著山坡一層層往下疊；晚上燈籠全亮。
  SITES.push({ region: 'north', key: 'amei', name: '阿妹茶樓', x: 2457.1, z: -1205.4, angle: 1.95, hu: 0.9, hv: 0.7, skip: [[2458.1, -1204.34]] });
  LM.amei = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const wood = c.stdMat(0.3, 0.2, 0.14, { roughness: 0.85, map: lineTex('n_amw', 20, 1, '#4a3020', '#2e1c12', 2) }, [0.06, 0.04, 0.02]);
    const rail = c.stdMat(0.55, 0.14, 0.1, { roughness: 0.6 }, [0.3, 0.05, 0.03]);
    const ww = winTex('n_amg', { nx: 5, ny: 1, frame: '#3a2618', glass: ['#e8c37a', '#d9a85a', '#f0d08e'], gx: 0.25, gy: 0.3, lit: 1, litCols: ['#ffcf7a', '#ffb850'], seed: 111 });
    const win = c.stdMat(1, 1, 1, { roughness: 0.5, map: ww.map, emissiveMap: ww.emis }, LIT);
    const lan = c.stdMat(0.95, 0.2, 0.12, { roughness: 0.5 }, [1, 0.3, 0.12]);
    const stone = c.stdMat(0.55, 0.53, 0.5, { roughness: 0.95 }, [0.12, 0.12, 0.11]);
    const sign = c.stdMat(0.12, 0.1, 0.08, { roughness: 0.6 }, [0.2, 0.15, 0.08]);
    const gold = c.stdMat(0.95, 0.8, 0.4, { roughness: 0.4 }, [0.9, 0.7, 0.3]);
    const m = { tile: c.stdMat(0.22, 0.22, 0.24, { roughness: 0.55, map: tileTex() }, [0.03, 0.03, 0.04]), tileD: c.stdMat(0.2, 0.14, 0.1, { roughness: 0.7, side: T.DoubleSide }, [0.05, 0.03, 0.02]), ridge: c.stdMat(0.16, 0.16, 0.18, { roughness: 0.5 }, [0.02, 0.02, 0.02]) };
    // 兩段：低的一段四層、高的一段三層（沿著豎崎路往上，+x 是上坡）
    const FH = 0.3;
    const base = Math.min(gh(-0.8, 0), gh(0.8, 0), gh(0, -0.6), gh(0, 0.6));
    for (const [x0, hu, n] of [[-0.42, 0.45, 4], [0.45, 0.42, 3]]) {
      const yb = Math.min(gh(x0 - hu, 0), gh(x0 + hu, 0), gh(x0, -0.55), gh(x0, 0.55)) - 0.05, top = Math.max(gh(x0, 0), base) + (n - 1) * FH + 0.1;
      K.at(x0, 0, 0, 0);
      K.box(stone, hu * 2, top - n * FH + FH - yb + 0.02, 1.1, 0, (yb + top - n * FH + FH) / 2, 0);
      for (let f = 0; f < n; f++) {
        const y = top - (n - f) * FH + FH - FH;   // 樓板高度
        const y1 = top - (n - 1 - f) * FH;
        K.box(wood, hu * 2, y1 - y, 1.0, 0, (y + y1) / 2, 0, { cell: [0.4, FH] });
        K.box(win, hu * 1.7, (y1 - y) * 0.55, 0.02, 0, y + (y1 - y) * 0.5, -0.51);
        // 每層外伸的陽臺、紅欄杆、腰簷與燈籠
        K.box(wood, hu * 2 + 0.05, 0.03, 0.18, 0, y + 0.01, -0.58);
        K.box(rail, hu * 2 + 0.05, 0.05, 0.02, 0, y + 0.1, -0.66);
        K.skirt(m.tile, { hu: hu + 0.08, hv: 0.6, iu: hu, iv: 0.5, h: 0.06, y: y1 - 0.02, p: 1, fascia: m.tileD, fasciaH: 0.02, ns: 1, nt: 4, cell: 0.14 });
        for (let i = 0; i < 4; i++) { const lx = L(-hu * 0.8, hu * 0.8, i / 3); K.add(lan, new T.SphereGeometry(0.045, 8, 6), lx, y1 - 0.1, -0.66, { sy: 1.25 }); K.add(lan, new T.SphereGeometry(0.045, 8, 6), hu + 0.06, y1 - 0.1, L(-0.4, 0.4, i / 3), { sy: 1.25 }); }
      }
      irimoya(K, m, { hu, hv: 0.5, y: top, ov: 0.12, h1: 0.14, h2: 0.18, lift: 0.03 });
      K.at(0, 0, 0, 0);
    }
    // 直的大招牌
    K.box(sign, 0.04, 0.5, 0.16, -0.88, base + 0.75, -0.45);
    for (let i = 0; i < 4; i++) K.box(gold, 0.05, 0.07, 0.1, -0.9, base + 0.93 - i * 0.12, -0.45);
    // 豎崎路的石階：沿著路一階一階往上，兩旁掛燈籠
    const PATH = [2457.57, -1199.68, 2457.16, -1201.07, 2456.55, -1202.68, 2455.87, -1204.12, 2454.8, -1206.8, 2453.78, -1209.84];
    const Q = poly(S, PATH);
    for (let i = 0; i + 1 < Q.length; i++) {
      const a = Q[i], b = Q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.12), ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
      for (let k = 0; k < n; k++) {
        const x = L(a[0], b[0], (k + 0.5) / n), z = L(a[1], b[1], (k + 0.5) / n), y = gh(x, z);
        K.at(x, y, z, ry); K.box(stone, 0.38, 0.06, 0.13, 0, 0.0, 0);
        if (k % 4 === 0) for (const sx of [-1, 1]) { K.box(wood, 0.02, 0.3, 0.02, sx * 0.22, 0.15, 0); K.add(lan, new T.SphereGeometry(0.035, 8, 6), sx * 0.22, 0.27, 0.03, { sy: 1.25 }); }
        K.at(0, 0, 0, 0);
      }
    }
    K.done();
  };
  // ---------------------------------------------------------------- 陽明山中山樓
  // 1966 年的中國宮殿式建築（修澤蘭設計）：白牆、紅柱、綠色琉璃瓦，高 34 公尺；中央大殿是重簷歇山頂，兩翼四坡頂，前面是大臺階。
  SITES.push({ region: 'north', key: 'zsl', name: '陽明山中山樓', x: -475.84, z: -1722.52, angle: -0.41, hu: 5.3, hv: 3.9, skip: [[-471.83, -1724.72], [-477.62, -1719.16], [-476.73, -1718.96], [-477.28, -1717.57]] });
  LM.zsl = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), tt = tileTex();
    const ww = winTex('n_zslw', { nx: 6, ny: 2, frame: '#f2f0ea', glass: ['#3c4a52', '#46545c'], gx: 0.5, gy: 0.45, lit: 0.5, seed: 121 });
    const m = {
      base: c.stdMat(0.93, 0.92, 0.88, { roughness: 0.8 }, [0.35, 0.34, 0.3]),
      wall: c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT),
      col: c.stdMat(0.72, 0.12, 0.08, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.2, 0.4, 0.4, { roughness: 0.6 }, [0.06, 0.14, 0.14]),
      wall2: c.stdMat(0.96, 0.95, 0.92, { roughness: 0.7 }, [0.4, 0.4, 0.37]),
      tile: c.stdMat(0.3, 0.62, 0.42, { roughness: 0.4, map: tt }, [0.05, 0.14, 0.08]),
      tileD: c.stdMat(0.2, 0.45, 0.3, { side: T.DoubleSide, roughness: 0.5 }, [0.04, 0.1, 0.06]),
      ridge: c.stdMat(0.25, 0.55, 0.36, { roughness: 0.45 }, [0.05, 0.12, 0.07]),
    };
    const lo = Math.min(gh(-5, 3.8), gh(5, 3.8), gh(-5, -3.8), gh(5, -3.8), gh(0, 0));
    const y0 = Math.max(gh(-5, -3.8), gh(5, -3.8), gh(0, 0)) + 0.1;      // 平臺頂面
    K.box(m.base, 10.6, y0 - lo + 0.1, 7.8, 0, (y0 + lo) / 2 - 0.05, 0);
    K.ring(m.base, 5.25, 3.85, y0, 0.1, 0.05);
    K.stairs(m.base, 2.4, y0 - lo, 6, 0.12, 0, lo, 3.9);
    // 主樓：兩層白牆，正面一排紅柱
    const H = 1.2;
    K.box(m.wall, 9.2, H, 6.2, 0, y0 + H / 2, 0, { cell: [0.6, H / 2] });
    K.colonnade(m.col, 4.7, 3.2, y0, y0 + H, 18, 12, 0.06);
    K.box(m.beam, 9.6, 0.1, 6.6, 0, y0 + H + 0.05, 0);
    // 兩翼：四坡頂
    for (const sx of [-1, 1]) { K.at(sx * 3.3, 0, 0, 0); hip(K, m, { hu: 1.4, hv: 3.0, y: y0 + H + 0.1, ov: 0.35, h: 0.75, lift: 0.08 }); K.at(0, 0, 0, 0); }
    // 中央大殿：再高一層，重簷歇山頂
    K.at(0, y0 + H + 0.1, 0, 0);
    hall(K, m, { hu: 2.1, hv: 2.6, y0: 0.0, H: 0.55, nu: 8, nv: 8, r: 0.05, ov: 0.45, gh: 0.55, dbl: true, H2: 0.22 });
    K.at(0, 0, 0, 0);
    // 正面入口的門廊
    K.at(0, y0, 3.45, 0); hall(K, m, { hu: 1.5, hv: 0.5, y0: 0.0, H: 0.8, nu: 6, r: 0.05, ov: 0.25, gh: 0.3 }); K.at(0, 0, 0, 0);
    K.done();
  };
  // ---------------------------------------------------------------- 水湳洞選煉廠（十三層遺址）與廢煙道
  // 金瓜石山腳的日治時代選礦廠：沿著山坡往上一層層的混凝土平臺與殘牆，像一座灰黑色的天空之城；
  // 旁邊三條長長的「廢煙道」順著山脊一路爬上山頂。
  SITES.push({ region: 'north', key: 'level13', far: true, name: '十三層遺址', x: 2660.0, z: -1326.0, angle: 0, hu: 14, hv: 14, skip: [[2672.09, -1310.51], [2659.05, -1333.13]] });
  LM.level13 = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(131);
    const conc = c.stdMat(0.42, 0.4, 0.37, { roughness: 0.95, map: lineTex('n_l13', 8, 4, '#9a958c', '#77726a', 3) }, [0.05, 0.05, 0.04]);
    const rust = c.stdMat(0.45, 0.28, 0.18, { roughness: 0.95 }, [0.06, 0.03, 0.02]);
    const dark = c.stdMat(0.08, 0.08, 0.08, { roughness: 0.9 }, [0.3, 0.25, 0.15]);
    // 十三層：從山腳（南，z 大）往上（北）一排一排的平臺
    const N = 13, z0 = -1338 - S.z, z1 = -1314 - S.z, xa = -11.5, xb = 13.5;
    let prev = null;
    for (let i = 0; i < N; i++) {
      const z = L(z0, z1, i / (N - 1)), w = L(1, 0.6, i / N), hx = (xb - xa) / 2 * w, cx = (xa + xb) / 2 - (1 - w) * 4;
      let y = -1e9; for (let k = 0; k <= 4; k++) y = Math.max(y, gh(L(cx - hx, cx + hx, k / 4), z));
      y = Math.max(y, prev == null ? y : prev + 0.35) + 0.05;
      const base = prev == null ? y - 0.6 : prev;
      // 擋土牆（往山下那面），牆上一排黑洞洞的窗口
      K.box(conc, hx * 2, y - base + 0.4, 0.3, cx, (y + base - 0.4) / 2, z - 0.9);
      for (let k = 0; k < Math.floor(hx * 2 / 0.7); k++) if (r() < 0.7) K.box(dark, 0.3, Math.min(0.35, (y - base) * 0.5 + 0.1), 0.05, cx - hx + 0.4 + k * 0.7, base + (y - base) * 0.45, z - 1.06);
      // 平臺上的殘牆與柱列
      K.box(conc, hx * 2, 0.1, 2.0, cx, y, z);
      for (let k = 0; k < 6; k++) { const x = cx + (r() - 0.5) * hx * 1.8, h = 0.3 + r() * 0.7; if (r() < 0.5) K.box(conc, 0.9 + r() * 1.5, h, 0.12, x, y + h / 2, z - 0.6 + r() * 0.8); else K.box(conc, 0.15, h, 0.15, x, y + h / 2, z + (r() - 0.5)); }
      if (i % 4 === 1) K.box(rust, 1.2, 0.5, 0.8, cx + hx * 0.5, y + 0.3, z - 0.2);
      prev = y;
    }
    // 三條廢煙道：沿山坡爬上去的混凝土管
    const flues = [
      [2649.23, -1310.9, 2650.48, -1309.38, 2651.48, -1306.73, 2652.64, -1303.41, 2653.74, -1300.08, 2655.24, -1295.87, 2655.84, -1294.33, 2655.88, -1292.91, 2655.53, -1290.26, 2656.13, -1287.03],
      [2650.59, -1311.65, 2653.4, -1302.45, 2654.12, -1300.01, 2657.02, -1294.18],
      [2648.27, -1311.61, 2648.83, -1310.67, 2654.55, -1289.96, 2655.07, -1288.49, 2655.97, -1286.97],
    ];
    for (const F of flues) {
      const P = poly(S, F);
      for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6));
        for (let k = 0; k < n; k++) {
          const xa2 = L(a[0], b[0], k / n), za = L(a[1], b[1], k / n), xb2 = L(a[0], b[0], (k + 1) / n), zb = L(a[1], b[1], (k + 1) / n);
          K.rod(conc, V3(xa2, gh(xa2, za) + 0.12, za), V3(xb2, gh(xb2, zb) + 0.12, zb), 0.13);
        }
      }
    }
    K.done();
  };

  // ---------------------------------------------------------------- 陰陽海
  // 濂洞灣的海水一半是金黃色、一半是藍色：山上礦區的溪水帶著鐵離子流進海灣，在灣口形成明顯的分界。
  SITES.push({ region: 'north', key: 'yinyang', name: '陰陽海', x: 2664.5, z: -1355.3, angle: 0, hu: 6, hv: 5, skip: [] });
  LM.yinyang = (c, S) => {
    const K = Kit(c);
    const gold = c.stdMat(0.85, 0.62, 0.22, { roughness: 0.3, transparent: true, opacity: 0.45, depthWrite: false }, [0.12, 0.09, 0.04]);
    const y = Math.max(0, -c.g.position.y) + 0.1;   // 浮在海面上一點點
    const P = [];
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI * i / n, a1 = Math.PI * (i + 1) / n, rr = (a) => 1 + 0.12 * Math.sin(a * 5);
      P.push(0, y, 0.5, Math.cos(a0) * 6 * rr(a0), y, 0.5 - Math.sin(a0) * 5 * rr(a0), Math.cos(a1) * 6 * rr(a1), y, 0.5 - Math.sin(a1) * 5 * rr(a1));
    }
    K.tris(gold, P);
    K.done();
  };

  // ---------------------------------------------------------------- 金瓜石黃金瀑布
  // 礦區的地下水流過岩壁，岩石被染成一片金黃，白色的水一階一階往下流。
  SITES.push({ region: 'north', key: 'goldfall', name: '黃金瀑布', x: 2636.9, z: -1295.0, angle: 0, hu: 2.5, hv: 5, skip: [] });
  LM.goldfall = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const rock = c.stdMat(0.82, 0.58, 0.22, { roughness: 0.9 }, [0.2, 0.12, 0.03]);
    const water = c.stdMat(0.95, 0.97, 1, { roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false, emissive: new T.Color(0.25, 0.26, 0.28) });
    // 沿著溪流一段一段：被染成金黃的岩床（埋進地面，不會懸空），上面一層薄薄的白水
    const P = poly(S, [2638.03, -1290.65, 2636.39, -1294.37, 2636.88, -1296.93, 2637.68, -1297.9, 2637.27, -1299.12]);
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.5)), ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
      for (let k = 0; k < n; k++) {
        const x = L(a[0], b[0], (k + 0.5) / n), z = L(a[1], b[1], (k + 0.5) / n), y = gh(x, z);
        K.at(x, y, z, ry);
        K.box(rock, 1.5 + 0.3 * Math.sin(i * 3 + k), 0.7, l / n + 0.05, 0, -0.29, 0);
        K.box(water, 0.5, 0.02, l / n + 0.05, 0, 0.08, 0);
        K.at(0, 0, 0, 0);
      }
    }
    K.done();
  };
  // ---------------------------------------------------------------- 淡水情人塔
  // 漁人碼頭的旋轉觀景塔：白色的塔柱高約 100 公尺，中間套著一圈可坐 80 人的圓形玻璃座艙，一邊轉一邊往上升。
  SITES.push({ region: 'north', key: 'lovetower', name: '淡水情人塔', x: -1855.35, z: -2009.69, angle: 0, hu: 0.8, hv: 0.8, skip: [] });
  LM.lovetower = (c, S) => {
    const K = Kit(c);
    const white = c.stdMat(0.95, 0.96, 0.97, { roughness: 0.4, metalness: 0.2 }, [0.6, 0.65, 0.75]);
    const glass = c.stdMat(0.5, 0.7, 0.8, { roughness: 0.15, metalness: 0.4 }, [0.6, 0.7, 0.9]);
    const red = c.stdMat(0.9, 0.2, 0.2, { roughness: 0.4 }, [1, 0.2, 0.2]);
    K.cyl(white, 1.0, 1.1, 0.4, 24, 0, 0.2, 0);                                        // 底座的售票大廳
    K.cyl(white, 0.22, 0.28, 9.6, 20, 0, 5.0, 0);                                     // 塔柱
    K.cyl(white, 0.3, 0.22, 0.3, 20, 0, 9.9, 0);
    K.cyl(red, 0.03, 0.03, 0.4, 6, 0, 10.25, 0);
    // 旋轉座艙：甜甜圈形的玻璃環
    const y = 6.2;    // 座艙停在半空中（塔腳被旁邊的飯店圍住）
    K.cyl(white, 0.75, 0.75, 0.08, 28, 0, y - 0.2, 0);
    K.cyl(glass, 0.72, 0.72, 0.32, 28, 0, y, 0, { open: true });
    K.cyl(white, 0.78, 0.7, 0.1, 28, 0, y + 0.2, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 金瓜石太子賓館
  // 1922 年為了迎接日本皇太子蓋的日式木造別館：檜木牆、黑瓦屋頂，四周是日式庭園。
  SITES.push({ region: 'north', key: 'taizi', name: '太子賓館', x: 2607.79, z: -1191.11, angle: 0, hu: 1.8, hv: 1.6, skip: [[2607.05, -1192.47]] });
  LM.taizi = (c, S) => {
    const K = Kit(c), W = wafu(c), gh = S.gh || (() => 0);
    const P = poly(S, [2607.1, -1192.5, 2606.4, -1192.7, 2606, -1191.5, 2607, -1191.2, 2606.6, -1189.8, 2607.3, -1189.6, 2607.7, -1190.8, 2608.5, -1190.5, 2608.3, -1189.6, 2608.5, -1189.5, 2608.8, -1190.5, 2609.5, -1190.3, 2609.6, -1190.7, 2608.6, -1191, 2608.7, -1191.6, 2607.9, -1191.8, 2608, -1192.2, 2607.2, -1192.4, 2607.1, -1192.1, 2606.9, -1192.1]);
    const lo = Math.min(gh(-1.5, -1.3), gh(1.5, 0.6), gh(0, 0), 0);
    K.loft(W.stone, P, [[lo - 0.1, 1.03], [0.12, 1.03]]);
    K.loft(W.wood, P, [[0.12, 1], [0.42, 1]], { cell: [0.4, 0.3] });
    K.loft(W.win, P, [[0.2, 1.005], [0.36, 1.005]], { cap: false });
    roofP(K, W.m.tile, simp(P, 0.15), 0.42, 0.22, 0.22, 0.14);
    K.done();
  };

  // ---------------------------------------------------------------- 猴硐瑞三整煤廠（選煤廠）
  // 基隆河畔的煤礦選洗廠遺址：沒有屋頂的混凝土骨架，一排排方窗洞，牆頭長滿了草木。
  SITES.push({ region: 'north', key: 'houtong', name: '猴硐選煤廠', x: 2296.63, z: -955.63, angle: 0, hu: 2.6, hv: 2.7, skip: [[2296.66, -958.33]] });
  LM.houtong = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const P = poly(S, [2296.7, -958.3, 2296.4, -958.5, 2295.8, -957.5, 2295.5, -957.7, 2295.2, -957.2, 2293.4, -954.9, 2294.1, -954.5, 2296.1, -953.2, 2296.3, -953.4, 2296.8, -953.7, 2297.2, -953.3, 2297.6, -953.7, 2297.4, -953.9, 2297.3, -954.1, 2298.4, -955.2, 2298.2, -956.3, 2297.9, -956.6, 2298.3, -957.3, 2297.4, -957.9]);
    const ww = winTex('n_htw', { nx: 3, ny: 2, frame: '#8d8a82', glass: ['#1c1c1c', '#222220'], gx: 0.5, gy: 0.45, lit: 0, seed: 141 });
    const conc = c.stdMat(1, 1, 1, { roughness: 0.95, map: ww.map, side: T.DoubleSide }, [0.05, 0.05, 0.05]);
    const green = c.stdMat(0.3, 0.5, 0.24, { roughness: 0.95 }, [0.03, 0.06, 0.02]);
    const lo = Math.min(gh(-2, 0), gh(2, 0), gh(0, -2), gh(0, 2), 0);
    const Q = simp(P, 0.2), H = 1.3;
    K.loft(conc, Q, [[lo - 0.1, 1], [H, 1]], { cap: false, cell: [2.1, 1.3] });
    // 牆頭參差不齊、長著草；裡面幾道殘牆
    K.loft(green, Q, [[H, 1.0], [H + 0.08, 0.96]], { cap: false });
    K.box(conc, 3.2, H * 0.8, 0.15, 0, H * 0.4, 0, { ry: 0.6, cell: [2.1, 1.3] });
    K.box(conc, 0.15, H * 0.6, 2.4, 0.6, H * 0.3, 0.3, { ry: 0.6, cell: [2.1, 1.3] });
    K.done();
  };

  // ---------------------------------------------------------------- 北投文物館
  // 1921 年的「佳山旅館」：兩層的日式木造溫泉旅館，深色木牆、黑瓦的入母屋造屋頂，立在北投的山坡上。
  SITES.push({ region: 'north', key: 'btwenwu', name: '北投文物館', x: -863.53, z: -1527.98, angle: 0.4, hu: 2.3, hv: 1.2, skip: [[-864.43, -1527.04]] });
  LM.btwenwu = (c, S) => {
    const K = Kit(c), W = wafu(c), gh = S.gh || (() => 0);
    const lo = Math.min(gh(-2, 0), gh(2, 0), gh(0, -1), gh(0, 1), 0);
    K.box(W.stone, 4.4, 0.15 - lo, 1.9, 0, (0.15 + lo) / 2, 0);
    K.at(0, 0.15, 0, 0);
    K.box(W.wood, 4.0, 0.3, 1.5, 0, 0.15, 0, { cell: [0.5, 0.3] });
    for (const sz of [-1, 1]) K.box(W.win, 3.4, 0.16, 0.02, 0, 0.15, sz * 0.755);
    K.skirt(W.m.tile, { hu: 2.15, hv: 0.9, iu: 1.9, iv: 0.66, h: 0.08, y: 0.3, p: 1, fascia: W.m.tileD, fasciaH: 0.02, ns: 1, nt: 6, cell: 0.14 });
    K.box(W.wood, 3.6, 0.28, 1.2, 0, 0.52, 0, { cell: [0.5, 0.28] });
    for (const sz of [-1, 1]) K.box(W.win, 3.0, 0.15, 0.02, 0, 0.52, sz * 0.605);
    irimoya(K, W.m, { hu: 1.8, hv: 0.6, y: 0.66, ov: 0.18, h1: 0.2, h2: 0.24, lift: 0.03 });
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 臺大傅鐘
  // 紀念傅斯年校長的鐘：石砌的方柱撐著一口銅鐘，鐘只敲 21 響（「一天只有 21 小時，剩下 3 小時是用來沉思的」）。
  SITES.push({ region: 'north', key: 'fubell', name: '臺大傅鐘', x: -637.89, z: -189.39, angle: 0, hu: 0.3, hv: 0.3, skip: [] });
  LM.fubell = (c, S) => {
    const K = Kit(c);
    const stone = c.stdMat(0.78, 0.76, 0.7, { roughness: 0.85 }, [0.25, 0.24, 0.21]);
    const bronze = c.stdMat(0.4, 0.5, 0.42, { roughness: 0.5, metalness: 0.5 }, [0.08, 0.1, 0.08]);
    K.box(stone, 0.5, 0.06, 0.5, 0, 0.03, 0);
    for (const sx of [-1, 1]) K.box(stone, 0.09, 0.5, 0.12, sx * 0.17, 0.3, 0);
    K.box(stone, 0.48, 0.07, 0.16, 0, 0.58, 0);
    K.loft(stone, SQ, [[0.615, 0.26, 0.1], [0.7, 0.02, 0.1]]);
    K.lathe(bronze, [[0.12, 0], [0.1, 0.03], [0.08, 0.09], [0.05, 0.14], [0.001, 0.15]], 14, 0, 0.38, 0);
    K.box(bronze, 0.02, 0.05, 0.02, 0, 0.55, 0);
    K.done();
  };
  // ---------------------------------------------------------------- 十分瀑布
  // 基隆河上游的馬蹄形瀑布，寬約 40 公尺、落差 20 公尺，有「臺灣尼加拉瀑布」之稱；河水往東流，瀑布面朝下游。
  SITES.push({ region: 'north', key: 'shifenfall', name: '十分瀑布', x: 1890.3, z: -541.4, angle: 0, hu: 1.5, hv: 2.2, skip: [] });
  LM.shifenfall = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const rock = c.stdMat(0.42, 0.36, 0.28, { roughness: 0.95 }, [0.08, 0.07, 0.06]);
    const water = c.stdMat(0.95, 0.97, 1, { roughness: 0.15, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide, emissive: new T.Color(0.22, 0.23, 0.25), map: lineTex('n_fall', 40, 1, '#ffffff', '#b8cfe0', 3) });
    const river = c.stdMat(0.3, 0.5, 0.65, { roughness: 0.1, metalness: 0.2 }, [0.03, 0.06, 0.1]);
    const foam = c.stdMat(1, 1, 1, { roughness: 0.6, transparent: true, opacity: 0.8, depthWrite: false }, [0.45, 0.45, 0.45]);
    const y0 = gh(0, 0) + 0.02, Hh = 0.8, R = 2.2;
    // 上游（西邊）的岩床：馬蹄形往下游凸出
    const n = 20, P = [], W = [];
    for (let i = 0; i < n; i++) {
      const a0 = L(-1.25, 1.25, i / n), a1 = L(-1.25, 1.25, (i + 1) / n);
      const p0 = [Math.cos(a0) * R * 0.45, Math.sin(a0) * R], p1 = [Math.cos(a1) * R * 0.45, Math.sin(a1) * R];
      P.push(p0[0], y0 + Hh, p0[1], p1[0], y0 + Hh, p1[1], -2.0, y0 + Hh, p1[1], p0[0], y0 + Hh, p0[1], -2.0, y0 + Hh, p1[1], -2.0, y0 + Hh, p0[1]);
      W.push(p0[0] + 0.04, y0 + Hh + 0.02, p0[1], p1[0] + 0.04, y0 + Hh + 0.02, p1[1], p1[0] + 0.12, y0 - 0.05, p1[1], p0[0] + 0.04, y0 + Hh + 0.02, p0[1], p1[0] + 0.12, y0 - 0.05, p1[1], p0[0] + 0.12, y0 - 0.05, p0[1]);
    }
    const out = []; for (let k = 0; k < P.length; k += 9) tri(K, null, out, P.slice(k, k + 3), P.slice(k + 3, k + 6), P.slice(k + 6, k + 9));
    K.tris(rock, out);
    const prof = []; for (let i = 0; i <= n; i++) { const a = L(-1.25, 1.25, i / n); prof.push([Math.cos(a) * R * 0.45, Math.sin(a) * R]); }
    prof.push([-2.0, Math.sin(1.25) * R], [-2.0, -Math.sin(1.25) * R]);
    K.loft(rock, prof.reverse(), [[y0 - 0.1, 1], [y0 + Hh - 0.01, 1]], { cap: false });
    // 水簾：沿著馬蹄形的崖邊垂下來，往下游微微外張
    K.grid(water, (s2, t) => { const a = L(-1.25, 1.25, t), k = 1.04 + 0.1 * s2; return [Math.cos(a) * R * 0.45 * k + 0.05 + 0.1 * s2, y0 + Hh + 0.02 - (Hh + 0.06) * s2, Math.sin(a) * R * k]; }, 4, 24, [1, 0, 0]);
    K.add(river, new T.CircleGeometry(1, 20), -1.0, y0 + Hh + 0.03, 0, { rx: -Math.PI / 2, sx: 1.1, sy: R * 0.95 });   // 上游的水面
    K.add(foam, new T.CircleGeometry(1, 20), 1.2, y0 + 0.04, 0, { rx: -Math.PI / 2, sx: 1.1, sy: R * 1.05 });         // 瀑布下的白色水花
    K.done();
  };

  // ---------------------------------------------------------------- 平溪十分天燈
  // 十分老街上，鐵軌兩旁的人們把寫滿願望的天燈放上天：一盞盞紅、黃、白的紙燈飄在空中，晚上透著火光。
  SITES.push({ region: 'north', key: 'skylantern', name: '十分天燈', x: 1781.9, z: -473.7, angle: 0, hu: 1, hv: 1, skip: [] });
  LM.skylantern = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(151);
    const cols = [[0.95, 0.3, 0.25], [0.98, 0.8, 0.3], [0.98, 0.95, 0.88], [0.95, 0.55, 0.3], [0.9, 0.4, 0.6]].map((q) => c.stdMat(q[0], q[1], q[2], { roughness: 0.7 }, [q[0], q[1] * 0.85, q[2] * 0.6]));
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 5, x = Math.cos(a) * d, z = Math.sin(a) * d * 1.6, y = gh(0, 0) + 1.2 + r() * 5 + (i < 6 ? -0.8 : 0), sc = 0.8 + r() * 0.5;
      K.loft(cols[i % cols.length], SQ, [[y, 0.1 * sc], [y + 0.3 * sc, 0.14 * sc]], { x, z });
    }
    K.done();
  };

  // ---------------------------------------------------------------- 擎天崗牛群
  // 陽明山的擎天崗大草原，日治時代起就是放牧地，現在還有一群群黃牛、水牛在草坡上吃草。
  SITES.push({ region: 'north', key: 'qtgcattle', name: '擎天崗', x: -276.0, z: -1848.0, angle: 0, hu: 9, hv: 10, skip: [] });
  LM.qtgcattle = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(161);
    const coats = [c.stdMat(0.55, 0.35, 0.2, { roughness: 0.9 }, [0.06, 0.04, 0.02]), c.stdMat(0.22, 0.2, 0.2, { roughness: 0.9 }, [0.02, 0.02, 0.02]), c.stdMat(0.65, 0.45, 0.28, { roughness: 0.9 }, [0.07, 0.05, 0.03])];
    const horn = c.stdMat(0.85, 0.8, 0.7, { roughness: 0.6 }, [0.1, 0.1, 0.08]);
    for (let i = 0; i < 16; i++) {
      const x = (r() - 0.5) * 9, z = (r() - 0.5) * 11, ry = r() * Math.PI * 2, m = coats[i % 3], y = gh(x, z), grazing = r() < 0.6;
      K.at(x, y, z, ry);
      K.box(m, 0.09, 0.09, 0.2, 0, 0.11, 0);                                                     // 身體
      for (const [lx, lz] of [[-0.03, -0.07], [0.03, -0.07], [-0.03, 0.07], [0.03, 0.07]]) K.box(m, 0.022, 0.07, 0.022, lx, 0.035, lz);
      K.box(m, 0.06, 0.06, 0.08, 0, grazing ? 0.06 : 0.15, 0.13, { rx: grazing ? 0.6 : 0 });  // 頭（低頭吃草）
      K.box(horn, 0.1, 0.01, 0.01, 0, grazing ? 0.09 : 0.185, 0.12);
      K.at(0, 0, 0, 0);
    }
    K.done();
  };
  // ---------------------------------------------------------------- 基隆正濱漁港彩色屋
  // 正濱漁港邊一排老房子，2016 年起漆成粉紅、鵝黃、湛藍、薄荷綠……倒映在港裡，被稱作「基隆的威尼斯」。
  SITES.push({ region: 'north', key: 'zhengbin', name: '正濱漁港彩色屋', x: 1699.94, z: -1687.4, angle: -0.422, hu: 2.72, hv: 0.67, skip: [[1698.23, -1688.9]] });   // 港邊碼頭上那一長條建築，正面朝北對著港內
  LM.zhengbin = (c, S) => {
    const K = Kit(c), r = rng(171);
    const pal = ['#f08aa8', '#f6d55c', '#5bb6e8', '#8fd6b4', '#f3a25b', '#b79ce0', '#ef6f6c', '#9fd46a', '#f7e6a8'];
    const trim = c.stdMat(0.97, 0.97, 0.95, { roughness: 0.6 }, [0.4, 0.4, 0.38]);
    const n = 9, w = 5.4 / n;
    for (let i = 0; i < n; i++) {
      const ww = winTex('n_zb' + (i % 9), { nx: 2, ny: 3, frame: pal[i % 9], glass: ['#2e3a44', '#384652'], gx: 0.45, gy: 0.45, lit: 0.6, sill: '#ffffff', seed: 180 + i });
      const wall = c.stdMat(1, 1, 1, { roughness: 0.65, map: ww.map, emissiveMap: ww.emis }, LIT);
      const h = 0.85 + ((i * 7) % 4) * 0.12 + r() * 0.05, x = -2.7 + (i + 0.5) * w;
      K.box(wall, w - 0.02, h, 1.3, x, h / 2, 0, { cell: [w, h] });
      K.box(trim, w + 0.01, 0.06, 1.32, x, h + 0.03, 0);
      K.box(trim, w - 0.1, 0.03, 0.12, x, h * 0.36, -0.7);      // 每層的小陽臺
      K.box(trim, w - 0.1, 0.03, 0.12, x, h * 0.68, -0.7);
    }
    K.done();
  };
  // ================================================================ 第四批
  // ---------------------------------------------------------------- 慈湖陵寢
  // 前慈湖畔的閩南式四合院：白牆、黑瓦，蔣中正的靈柩暫厝在正廳；大門兩側站著衛兵（定時交接）。
  SITES.push({ region: 'north', key: 'cihu', name: '慈湖陵寢', x: -3062.17, z: 1763.94, angle: -0.896, hu: 2.61, hv: 1.92, skip: [[-3062.17, 1764.31], [-3064.3, 1759.98], [-3070.28, 1761.78], [-3072.87, 1758.79]] });
  LM.cihu = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.7, 0.68, 0.64, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(0.95, 0.94, 0.9, { roughness: 0.7 }, [0.45, 0.44, 0.4]),
      col: c.stdMat(0.55, 0.2, 0.14, { roughness: 0.7 }, [0.2, 0.06, 0.04]),
      beam: c.stdMat(0.3, 0.22, 0.16, { roughness: 0.7 }, [0.06, 0.04, 0.03]),
      tile: c.stdMat(0.28, 0.28, 0.3, { roughness: 0.55, map: tt }, [0.04, 0.04, 0.05]),
      tileD: c.stdMat(0.22, 0.22, 0.24, { side: T.DoubleSide, roughness: 0.6 }, [0.03, 0.03, 0.04]),
      ridge: c.stdMat(0.2, 0.2, 0.22, { roughness: 0.5 }, [0.03, 0.03, 0.03]),
    };
    const at = (x, z, ry, o) => { K.at(x, 0, z, ry); hall(K, m, o); K.at(0, 0, 0, 0); };
    K.box(m.base, 5.0, 0.06, 3.6, 0, 0.03, 0);
    at(0, 1.3, Math.PI, { hu: 2.2, hv: 0.42, H: 0.32, nu: 6, r: 0.025, ov: 0.14, gh: 0.18, swallow: true });          // 前廳（門廳，面湖）
    at(0, -1.2, Math.PI, { hu: 2.2, hv: 0.55, y0: 0.12, H: 0.38, nu: 6, r: 0.028, ov: 0.18, gh: 0.22, swallow: true });  // 正廳
    for (const sx of [-1, 1]) at(sx * 1.95, 0.05, Math.PI / 2, { hu: 0.85, hv: 0.32, H: 0.3, nu: 4, r: 0.02, ov: 0.1, gh: 0.14, swallow: true });   // 兩側護龍
    // 大門外的兩座衛兵亭與衛兵
    const guard = c.stdMat(0.92, 0.92, 0.9, { roughness: 0.5 }, [0.3, 0.3, 0.3]), navy = c.stdMat(0.15, 0.2, 0.32, { roughness: 0.6 }, [0.03, 0.04, 0.06]);
    for (const sx of [-1, 1]) { K.box(guard, 0.16, 0.24, 0.16, sx * 0.55, 0.12, 2.05); K.box(navy, 0.05, 0.16, 0.04, sx * 0.35, 0.08, 2.0); K.add(guard, new T.SphereGeometry(0.03, 8, 6), sx * 0.35, 0.18, 2.0); }
    // 附近的管理室、衛哨營舍：低矮的白牆黑瓦平房（原本資料裡的高度太高）
    const gh = S.gh || (() => 0);
    for (const [wx, wz, w, d, a] of [[-3064.71, 1760.99, 1.9, 1.05, 0.67], [-3071.74, 1761.67, 2.6, 1.35, 0.43], [-3074.87, 1759.3, 3.65, 1.8, -0.21]]) {
      const l = toL(S, wx, wz); K.at(l[0], gh(l[0], l[1]), l[1], a - S.angle);
      K.box(m.wall, w, 0.3, d, 0, 0.15, 0); K.gable(m.tile, m.wall, { hu: w / 2, hv: d / 2 + 0.05, h: 0.2, y: 0.3, p: 1, over: 0.05, cell: 0.16 });
      K.at(0, 0, 0, 0);
    }
    K.done();
  };

  // ---------------------------------------------------------------- 慈湖紀念雕塑公園
  // 從全臺各地移來的兩百多尊蔣中正銅像、石像，站的、坐的、騎馬的，一排排立在草坪上。
  SITES.push({ region: 'north', key: 'cihustatue', name: '慈湖紀念雕塑公園', x: -3095.56, z: 1751.25, angle: 0.1, hu: 9, hv: 3.5, skip: [] });
  LM.cihustatue = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(191);
    const mats = [c.stdMat(0.35, 0.3, 0.22, { roughness: 0.5, metalness: 0.5 }, [0.05, 0.04, 0.03]), c.stdMat(0.85, 0.84, 0.8, { roughness: 0.7 }, [0.2, 0.2, 0.18]), c.stdMat(0.55, 0.45, 0.3, { roughness: 0.5, metalness: 0.4 }, [0.06, 0.05, 0.03])];
    const ped = c.stdMat(0.6, 0.58, 0.55, { roughness: 0.9 }, [0.12, 0.12, 0.11]);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 14; i++) {
      const x = -7.5 + i * 1.15 + (r() - 0.5) * 0.3, z = -2.4 + row * 1.6 + (r() - 0.5) * 0.3, y = gh(x, z), sc = 0.6 + r() * 0.8, mm = mats[(r() * 3) | 0];
      K.at(x, y, z, Math.PI + (r() - 0.5) * 0.3);
      K.box(ped, 0.18 * sc + 0.05, 0.12 * sc, 0.18 * sc + 0.05, 0, 0.06 * sc, 0);
      if (r() < 0.25) {   // 坐像
        K.box(mm, 0.14 * sc, 0.12 * sc, 0.16 * sc, 0, 0.18 * sc, 0); K.box(mm, 0.12 * sc, 0.16 * sc, 0.08 * sc, 0, 0.32 * sc, -0.04 * sc);
        K.add(mm, new T.SphereGeometry(0.035 * sc, 8, 6), 0, 0.44 * sc, -0.03 * sc);
      } else {             // 立像：長袍、一手叉腰或舉手
        K.cyl(mm, 0.045 * sc, 0.06 * sc, 0.34 * sc, 8, 0, 0.29 * sc, 0);
        K.add(mm, new T.SphereGeometry(0.035 * sc, 8, 6), 0, 0.5 * sc, 0);
        if (r() < 0.4) K.box(mm, 0.025 * sc, 0.14 * sc, 0.025 * sc, 0.06 * sc, 0.5 * sc, 0, { rz: -0.3 });
      }
      K.at(0, 0, 0, 0);
    }
    K.done();
  };

  // ---------------------------------------------------------------- 大溪和平老街
  // 和平路兩旁的老街屋：一樓是騎樓（亭仔腳），二樓立面頂著華麗的巴洛克山牆，浮雕著店號、花草與家徽。
  SITES.push({ region: 'north', key: 'daxistreet', name: '大溪老街', x: -3153.4, z: 1266.5, angle: 0, hu: 18, hv: 10, skip: [] });
  // 一整排沿街的街屋立面：ROAD 是街道中心線（世界座標），兩側各排一列；o.off 是立面離中心線的距離
  const shophouses = (K, c, S, ROADW, o) => {
    const gh = S.gh || (() => 0), r = rng(o.seed || 201);
    const trim = c.stdMat(0.95, 0.93, 0.88, { roughness: 0.6 }, [0.35, 0.34, 0.3]);
    const dark = c.stdMat(0.18, 0.15, 0.13, { roughness: 0.7 }, [0.6, 0.45, 0.25]);
    const red = c.stdMat(0.62, 0.25, 0.18, { roughness: 0.8 }, [0.2, 0.07, 0.04]);
    const walls = o.cols.map((cc, i) => { const ww = winTex(o.key + i, { nx: 2, ny: o.floors || 1, frame: cc, glass: ['#3a2e26', '#45372c'], gx: 0.55, gy: 0.4, lit: 0.6, sill: '#f4efe4', seed: (o.seed || 201) + i }); return c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT); });
    const ROAD = poly(S, ROADW);
    const W = o.W || 0.48, off = o.off, D = o.D || 0.6, H0 = o.h || 0.62;
    for (let i = 0; i + 1 < ROAD.length; i++) {
      const a = ROAD[i], b = ROAD[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, n = Math.floor(l / W);
      for (let k = 0; k < n; k++) for (const sd of [-1, 1]) {
        if (r() < (o.gap == null ? 0.12 : o.gap)) continue;
        const t = (k + 0.5) * W, x = a[0] + dx * t + sd * dz * (off + D / 2), z = a[1] + dz * t - sd * dx * (off + D / 2), y = gh(x, z);
        if ((o.avoid || []).some((q) => { const l2 = toL(S, q[0], q[1]); return Math.hypot(x - l2[0], z - l2[1]) < q[2]; })) continue;
        K.at(x, y, z, Math.atan2(dx, dz) + Math.PI / 2 + (sd > 0 ? Math.PI : 0));
        // +z 朝街道：一樓騎樓、樓上立面、頂上的巴洛克山牆
        const h = H0 + r() * 0.08, wm = walls[(r() * walls.length) | 0];
        K.box(dark, W - 0.04, 0.26, D - 0.25, 0, 0.13, -0.1);
        for (const px of [-1, 1]) K.box(trim, 0.05, 0.28, 0.05, px * (W / 2 - 0.03), 0.14, D / 2 - 0.04);
        K.box(wm, W - 0.01, h - 0.28, D, 0, 0.28 + (h - 0.28) / 2, 0, { cell: [W, h - 0.28] });
        K.box(trim, W, 0.03, D + 0.04, 0, 0.29, 0);
        const ph = o.plain ? 0.05 : 0.14 + r() * 0.1;
        K.box(wm, W * 0.9, ph, 0.05, 0, h + ph / 2, D / 2 - 0.02, { cell: [W, h - 0.28] });                       // 山牆
        if (!o.plain) K.add(trim, new T.CylinderGeometry(W * 0.22, W * 0.22, 0.05, 12, 1, false, 0, Math.PI), 0, h + ph, D / 2 - 0.02, { rz: Math.PI / 2, rx: Math.PI / 2, sx: 0.6 });
        for (const px of [-1, 1]) K.box(trim, 0.04, ph + 0.06, 0.06, px * W * 0.43, h + ph / 2 + 0.02, D / 2 - 0.02);
        K.box(red, W * 0.98, 0.05, D - 0.1, 0, h + 0.02, -0.03);
        K.at(0, 0, 0, 0);
      }
    }
  };
  LM.daxistreet = (c, S) => {
    const K = Kit(c);
    shophouses(K, c, S, [-3135.98, 1275.76, -3137.78, 1276.41, -3141.1, 1275.4, -3146.46, 1273.62, -3147.64, 1272.79, -3153.72, 1269.18, -3161.3, 1264.21, -3164.32, 1262.11, -3165.64, 1261.29, -3168.18, 1258.91, -3170.87, 1257.12],
      { off: 0.95, key: 'n_dx', seed: 201, cols: ['#e9dcc4', '#d9c8a8', '#e6d2b8', '#cfc3ad', '#e8e0d0', '#d8b89a'] });
    K.done();
  };

  // ---------------------------------------------------------------- 大稻埕迪化街
  // 百年南北貨老街：紅磚與洗石子的三層街屋，一間挨一間，頂上是巴洛克、閩南、仿洋式的各色山牆。
  SITES.push({ region: 'north', key: 'dihua', name: '迪化街', x: -908.5, z: -630.0, angle: 0, hu: 3, hv: 36, skip: [] });
  LM.dihua = (c, S) => {
    const K = Kit(c);
    shophouses(K, c, S, [-905.41, -594.51, -906.06, -595.4, -906.27, -596.52, -906.51, -598.91, -906.67, -601.41, -906.96, -603.53, -907.24, -608.53, -907.73, -613.36, -908.04, -615.31, -909.55, -628.43, -909.64, -629.22, -909.73, -629.96, -909.91, -631.57, -911.12, -643.63, -911.54, -644.26, -912.73, -652.14, -913.74, -658.37, -914.84, -668.79],
      { off: 0.55, D: 0.55, W: 0.42, h: 0.9, floors: 2, gap: 0.25, key: 'n_dh', seed: 231, avoid: [[-905.86, -614.75, 1.3]], cols: ['#a9503a', '#b8644a', '#d8cdb8', '#c9b89a', '#9c4634', '#e2d6c0'] });
    K.done();
  };

  // ---------------------------------------------------------------- 臺灣師範大學禮堂
  // 1929 年的臺北高等學校講堂：紅磚牆、白色飾帶，正面是尖頂的山牆與拱窗，面向和平東路的校門。
  SITES.push({ region: 'north', key: 'ntnuhall', name: '師大禮堂', x: -738.75, z: -290.83, angle: -0.083, hu: 1.56, hv: 1.2, skip: [[-737.65, -291.92]] });
  LM.ntnuhall = (c, S) => {
    const K = Kit(c), b = brickMats(c);
    const H = 0.95;
    K.box(b.white, 3.1, 0.12, 2.36, 0, 0.06, 0);
    K.box(b.brick, 2.9, H, 2.2, 0, H / 2 + 0.1, 0, { cell: [0.6, H / 2] });
    K.box(b.white, 2.96, 0.06, 2.26, 0, H + 0.13, 0);
    K.gable(b.roof, b.red, { hu: 1.45, hv: 1.12, h: 0.55, y: H + 0.16, p: 1, over: 0.06, cell: 0.2 });
    K.at(0, 0, 0, Math.PI / 2); K.at(0, 0, 0, 0);
    // 正面（北）：高起的山牆、拱門與兩側小塔
    const fz = -1.16;
    K.box(b.brick, 1.2, H + 0.5, 0.2, 0, (H + 0.5) / 2 + 0.1, fz, { cell: [0.6, H / 2] });
    K.tris(b.brick, [-0.6, H + 0.6, fz - 0.1, 0.6, H + 0.6, fz - 0.1, 0, H + 0.95, fz - 0.1, -0.6, H + 0.6, fz - 0.1, 0, H + 0.95, fz - 0.1, 0.6, H + 0.6, fz - 0.1]);
    K.box(b.white, 1.26, 0.05, 0.24, 0, H + 0.6, fz);
    K.box(b.dark, 0.42, 0.55, 0.03, 0, 0.42, fz - 0.11);
    K.cyl(b.dark, 0.21, 0.21, 0.03, 14, 0, 0.7, fz - 0.11, { rx: Math.PI / 2, thL: Math.PI, th0: -Math.PI / 2 });
    K.cyl(b.white, 0.12, 0.12, 0.04, 16, 0, H + 0.3, fz - 0.11, { rx: Math.PI / 2 });
    for (const sx of [-1, 1]) { K.box(b.brick, 0.16, H + 0.75, 0.24, sx * 0.68, (H + 0.75) / 2 + 0.1, fz); K.loft(b.roof, SQ, [[H + 0.85, 0.1], [H + 1.1, 0.01]], { x: sx * 0.68, z: fz }); }
    K.done();
  };

  // ---------------------------------------------------------------- 台北故事館（圓山別莊）
  // 1914 年茶商陳朝駿的別墅：英國都鐸式的半木構造，白牆上露出深色木架，陡斜的紅瓦屋頂與一座小塔樓。
  SITES.push({ region: 'north', key: 'storyhouse', name: '台北故事館', x: -760.58, z: -808.69, angle: 0.405, hu: 0.75, hv: 0.75, skip: [[-761.1, -808.39]] });
  LM.storyhouse = (c, S) => {
    const K = Kit(c);
    const half = c.stdMat(1, 1, 1, { roughness: 0.7, map: lineTex('n_tudor', 6, 3, '#f2ece0', '#5a3e2a', 6) }, [0.4, 0.38, 0.33]);
    const stone = c.stdMat(0.62, 0.58, 0.52, { roughness: 0.9 }, [0.15, 0.14, 0.12]);
    const roof = c.stdMat(0.62, 0.3, 0.22, { roughness: 0.6, map: tileTex() }, [0.12, 0.05, 0.03]);
    K.box(stone, 1.4, 0.32, 1.3, 0, 0.16, 0);                                                       // 一樓是石砌
    K.box(half, 1.36, 0.34, 1.26, 0, 0.49, 0, { cell: [0.7, 0.34] });                                // 二樓半木構造
    K.gable(roof, half, { hu: 0.72, hv: 0.66, h: 0.5, y: 0.66, p: 1, over: 0.08, cell: 0.16 });
    K.at(0.3, 0, 0.35, Math.PI / 2); K.gable(roof, half, { hu: 0.35, hv: 0.3, h: 0.35, y: 0.66, p: 1, over: 0.06, cell: 0.16 }); K.at(0, 0, 0, 0);
    K.box(half, 0.36, 0.5, 0.36, -0.5, 0.91, -0.45, { cell: [0.36, 0.25] });                         // 小塔樓
    K.loft(roof, SQ, [[1.16, 0.24], [1.5, 0.01]], { x: -0.5, z: -0.45 });
    K.done();
  };

  // ---------------------------------------------------------------- 紀州庵
  // 日治時期紀州出身的平松家開的料理屋，現存的離屋是一棟木造日式建築，四周是老榕樹與草坪的文學森林。
  SITES.push({ region: 'north', key: 'kishuan', name: '紀州庵', x: -800.85, z: -238.12, angle: 0.06, hu: 0.95, hv: 0.6, skip: [[-801.73, -238.72]] });
  LM.kishuan = (c, S) => {
    const K = Kit(c), W = wafu(c);
    wahouse(K, W, { hu: 0.9, hv: 0.52, y0: 0.12, H: 0.3, ov: 0.14, rh: 0.32 });
    K.done();
  };

  // ---------------------------------------------------------------- 臺北府城隍廟
  // 武昌街上的小廟，夾在大樓之間：一進的閩南式殿宇，燕尾脊、紅牆，香客終年不斷。
  SITES.push({ region: 'north', key: 'tpchg', name: '臺北府城隍廟', x: -880.97, z: -484.23, angle: 0, hu: 0.75, hv: 1.3, skip: [[-880.21, -485.5]] });   // 武昌街一段 16 巷口東側那塊窄長的地，正面朝北對著武昌街
  LM.tpchg = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.7, 0.68, 0.64, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(0.72, 0.22, 0.15, { roughness: 0.75 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.2, 0.36, 0.34, { roughness: 0.6 }, [0.07, 0.14, 0.13]),
      tile: c.stdMat(0.86, 0.38, 0.16, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
      tileD: c.stdMat(0.64, 0.27, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.86, 0.36, 0.16, { roughness: 0.5 }, [0.3, 0.1, 0.04]),
    };
    K.at(0, 0, -0.8, Math.PI); hall(K, m, { hu: 0.62, hv: 0.36, y0: 0.06, H: 0.36, nu: 3, r: 0.022, ov: 0.1, gh: 0.16, swallow: true }); K.at(0, 0, 0, 0);   // 前殿（面街）
    K.at(0, 0, 0.45, Math.PI); hall(K, m, { hu: 0.62, hv: 0.62, y0: 0.08, H: 0.42, nu: 3, nv: 3, r: 0.024, ov: 0.1, gh: 0.2, swallow: true, dbl: true, H2: 0.1 }); K.at(0, 0, 0, 0);   // 正殿
    K.done();
  };
  // ---------------------------------------------------------------- 基隆和平島公園
  // 和平島北岸的海蝕平臺：一塊塊被海浪切成格子狀的「豆腐岩」、頭大身細的蕈狀岩，還有一座引海水的天然泳池。
  SITES.push({ region: 'north', key: 'hepingdao', name: '和平島公園', x: 1665.0, z: -1803.0, angle: 0, hu: 18, hv: 9, skip: [] });
  LM.hepingdao = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(221);
    const rock = c.stdMat(0.72, 0.64, 0.5, { roughness: 0.95, map: lineTex('n_tofu', 3, 3, '#c2ae8a', '#6e604c', 6) }, [0.12, 0.1, 0.08]);
    const rock2 = c.stdMat(0.6, 0.52, 0.42, { roughness: 0.95 }, [0.1, 0.08, 0.06]);
    const pool = c.stdMat(0.25, 0.65, 0.75, { roughness: 0.1, metalness: 0.2 }, [0.03, 0.1, 0.12]);
    const white = c.stdMat(0.92, 0.92, 0.9, { roughness: 0.7 }, [0.3, 0.3, 0.3]);
    let n = 0;
    for (let i = 0; i < 600 && n < 140; i++) {
      const x = (r() - 0.5) * 36, z = (r() - 0.5) * 16, y0 = gh(x, z);
      if (y0 < -0.08) continue;
      const y = Math.max(y0, 0);                  // 只放在陸地（平臺）上
      n++;
      if (r() < 0.65) { const w = 0.5 + r() * 0.9, d = 0.5 + r() * 0.9, h = 0.08 + r() * 0.15; K.box(rock, w, h, d, x, y + h / 2 - 0.03, z, { ry: r() * 0.5, cell: [0.4, 0.4] }); }        // 豆腐岩
      else { const sc = 0.6 + r() * 0.7; K.cyl(rock2, 0.05 * sc, 0.1 * sc, 0.2 * sc, 7, x, y + 0.1 * sc, z); K.add(rock2, new T.SphereGeometry(0.16 * sc, 8, 6), x, y + 0.24 * sc, z, { sy: 0.65 }); }   // 蕈狀岩
    }
    // 海水泳池
    const px = -8, pz = -3, py = gh(px, pz) + 0.02;
    K.box(white, 3.3, 0.1, 1.9, px, py + 0.02, pz);
    K.box(pool, 3.0, 0.02, 1.6, px, py + 0.08, pz);
    K.done();
  };
  // ---------------------------------------------------------------- 剝皮寮歷史街區
  // 龍山寺旁康定路 173 巷的清代老街：兩排紅磚的街屋，一樓是拱形的騎樓，保存了艋舺早年的街景。
  SITES.push({ region: 'north', key: 'bopiliao', name: '剝皮寮歷史街區', x: -987.4, z: -406.6, angle: 0, hu: 7, hv: 2, skip: [[-990.75, -408.22]] });
  LM.bopiliao = (c, S) => {
    const K = Kit(c);
    shophouses(K, c, S, [-993.47, -408.54, -992.94, -408.55, -992.74, -408.55, -990.61, -408.35, -987.57, -407.36, -986.9, -407.14, -983.36, -405.86, -982.25, -405.4, -981.69, -404.98, -981.29, -404.48],
      { off: 0.35, D: 1.0, W: 0.42, h: 0.62, gap: 0.05, plain: true, key: 'n_bpl', seed: 241, cols: ['#a14a34', '#9a4430', '#b0563d', '#8e3e2c'] });
    K.done();
  };

  // ---------------------------------------------------------------- 永安漁港觀海橋（彩虹橋）
  // 桃園新屋永安漁港口的白色人行拱橋：橋面整個彎成一道彩虹般的高拱，走上去可以看海和漁港。
  SITES.push({ region: 'north', key: 'yonganbr', name: '永安漁港彩虹橋', x: -5904.51, z: 124.21, angle: 0, hu: 1, hv: 7, skip: [] });
  LM.yonganbr = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const white = c.stdMat(0.96, 0.96, 0.97, { roughness: 0.45 }, [0.7, 0.7, 0.75]);
    const deck = c.stdMat(0.7, 0.45, 0.35, { roughness: 0.8 }, [0.2, 0.1, 0.06]);
    const A = toL(S, -5906.3, 130.35), B = toL(S, -5902.72, 118.07), len = Math.hypot(B[0] - A[0], B[1] - A[1]), ry = Math.atan2(B[0] - A[0], B[1] - A[1]);
    const ya = Math.max(gh(A[0], A[1]), 0), yb = Math.max(gh(B[0], B[1]), 0), rise = 1.6, N = 28;
    K.at((A[0] + B[0]) / 2, 0, (A[1] + B[1]) / 2, ry);
    const yf = (t) => L(ya, yb, t) + rise * Math.sin(t * Math.PI);
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, z0 = L(-len / 2, len / 2, t0), z1 = L(-len / 2, len / 2, t1), y0 = yf(t0), y1 = yf(t1), l = Math.hypot(z1 - z0, y1 - y0), rx = -Math.atan2(y1 - y0, z1 - z0);
      K.box(deck, 0.42, 0.04, l + 0.01, 0, (y0 + y1) / 2, (z0 + z1) / 2, { rx });
      K.box(white, 0.5, 0.12, l + 0.01, 0, (y0 + y1) / 2 - 0.08, (z0 + z1) / 2, { rx });
      for (const sx of [-1, 1]) K.box(white, 0.03, 0.14, l + 0.01, sx * 0.23, (y0 + y1) / 2 + 0.08, (z0 + z1) / 2, { rx });
    }
    // 兩端的橋墩
    for (const t of [0.12, 0.88]) K.box(white, 0.3, yf(t) + 0.3, 0.3, 0, (yf(t) - 0.3) / 2, L(-len / 2, len / 2, t));
    K.at(0, 0, 0, 0);
    K.done();
  };
})();
