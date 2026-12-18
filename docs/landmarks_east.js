// 地標的細緻造型（east 區）。用法同 landmarks.js：在 LM 加造型函式、在 SITES 加位置（region 一定要是 'east'）。
// 工具都從 landmarks.js 的 window.TT_LMKIT 拿；這個檔出錯只會影響這一區的新地標。
(() => {
  const T = window.THREE, X = window.TT_LMKIT, LM = window.TT_LM, SITES = window.TT_LM_SITES;
  if (!T || !X || !LM || !SITES) return;
  const { Kit, winTex, tileTex, lineTex, mkTex, rng, chamfer, notch, SQ, face, bbox, LIT, L, V3, hall, temple, brickMats, cupola, block } = X;

  // ---------------------------------------------------------------- 共用小工具
  // 世界座標（相對地標中心的位移 dx、dz）→ 地標自己的座標（angle 是 SITES 的 angle）
  const toLoc = (S, wx, wz) => { const c = Math.cos(S.angle), s = Math.sin(S.angle), dx = wx - S.x, dz = wz - S.z; return [dx * c - dz * s, dx * s + dz * c]; };
  // 凹凸不平的岩塊：二十面體細分後依位置雜湊往外推，同一個頂點推一樣多，不會裂開
  const rockGeo = (seed, det, amp) => {
    const g = new T.IcosahedronGeometry(1, det == null ? 2 : det), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.1) * 43758.5453, k = 1 + (amp || 0.25) * ((h - Math.floor(h)) - 0.5) * 2;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.deleteAttribute('normal');
    return g;
  };
  // 一個平面多邊形（pts：[[x, z]...]）往上長到 hf(x, z) 的高度：側牆加斜的屋頂
  const prismTo = (K, wall, roof, pts, hf, y0, wallCell, ruv) => {
    const P = [], U = [], n = pts.length;
    y0 = y0 || 0;
    let per = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], ha = hf(a[0], a[1]), hb = hf(b[0], b[1]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u0 = per / (wallCell || 1), u1 = (per + len) / (wallCell || 1);
      P.push(a[0], y0, a[1], b[0], y0, b[1], b[0], hb, b[1], a[0], y0, a[1], b[0], hb, b[1], a[0], ha, a[1]);
      U.push(u0, y0, u1, y0, u1, hb, u0, y0, u1, hb, u0, ha);
      per += len;
    }
    K.tris(wall, P, U.map((v, i) => (i % 2 ? v / (wallCell || 1) : v)));
    const R = [], RU = [];
    for (const f of T.ShapeUtils.triangulateShape(pts.map((q) => new T.Vector2(q[0], q[1])), [])) for (const i of f) { R.push(pts[i][0], hf(pts[i][0], pts[i][1]), pts[i][1]); RU.push(pts[i][0] * (ruv || 0.5), pts[i][1] * (ruv || 0.5)); }
    K.tris(roof, R, RU);
  };

  // ---------------------------------------------------------------- 三仙台跨海步橋（臺東成功）
  // 1987 年完工、長 320 公尺的八拱步橋，從岸邊一路波浪起伏接到三仙台離島；島上是三塊巨大的安山岩與燈塔。
  LM.sanxiantai = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const conc = c.stdMat(0.86, 0.86, 0.83, { roughness: 0.8 }, [0.3, 0.3, 0.28]);
    const concD = c.stdMat(0.62, 0.62, 0.6, { roughness: 0.85 }, [0.12, 0.12, 0.11]);
    const rail = c.stdMat(0.78, 0.3, 0.2, { roughness: 0.6 }, [0.5, 0.2, 0.1]);
    const rock = c.stdMat(0.36, 0.34, 0.3, { roughness: 0.95, flatShading: true });
    const rockL = c.stdMat(0.5, 0.47, 0.4, { roughness: 0.95, flatShading: true });
    const grass = c.stdMat(0.42, 0.56, 0.3, { roughness: 0.95, flatShading: true });
    const white = c.stdMat(0.95, 0.95, 0.93, { roughness: 0.5 }, [0.4, 0.4, 0.38]);
    const lamp = c.stdMat(1, 0.95, 0.7, { roughness: 0.3 }, [1, 0.9, 0.5]);
    const HL = 17.12, N = 8, wl = -0.1;                                       // 半長、拱數、海面（相對地標原點）
    const yW = Math.max(gh(-HL, 0), wl + 0.3), yE = Math.max(gh(HL, 0), wl + 0.3);
    const span = HL * 2 / N, A = 0.62;
    const deck = (x) => { const u = (x + HL) / (2 * HL), k = Math.min(N - 1, Math.floor(u * N)), t = u * N - k; return L(yW, yE, u) + 0.25 + A * Math.sin(Math.PI * t); };
    const thick = (x) => { const u = (x + HL) / (2 * HL), t = u * N - Math.floor(u * N); return 0.12 + 0.3 * Math.pow(Math.abs(Math.cos(Math.PI * t)), 3); };
    const W = 0.42, NS = 192;
    for (let i = 0; i < NS; i++) {
      const x0 = L(-HL, HL, i / NS), x1 = L(-HL, HL, (i + 1) / NS), xm = (x0 + x1) / 2, y0 = deck(x0), y1 = deck(x1), ym = (y0 + y1) / 2, len = Math.hypot(x1 - x0, y1 - y0) + 0.01, a = Math.atan2(y1 - y0, x1 - x0);
      K.box(conc, len, 0.06, W, xm, ym - 0.03, 0, { rz: a });                            // 步道面
      const th = thick(xm);
      K.box(concD, len, th, W * 0.86, xm, ym - 0.06 - th / 2, 0, { rz: a });             // 拱腹
      for (const sz of [-1, 1]) K.box(conc, len, 0.1, 0.04, xm, ym + 0.05, sz * (W / 2 - 0.02), { rz: a });   // 矮牆
      if (i % 3 === 0) for (const sz of [-1, 1]) K.rod(rail, V3(xm, ym + 0.1, sz * (W / 2 - 0.02)), V3(xm, ym + 0.17, sz * (W / 2 - 0.02)), 0.012);
    }
    for (const sz of [-1, 1]) for (let i = 0; i < NS; i += 2) { const x0 = L(-HL, HL, i / NS), x1 = L(-HL, HL, (i + 2) / NS); K.rod(rail, V3(x0, deck(x0) + 0.17, sz * (W / 2 - 0.02)), V3(x1, deck(x1) + 0.17, sz * (W / 2 - 0.02)), 0.014); }
    for (let k = 1; k < N; k++) {                                                          // 橋墩：插進海裡
      const x = -HL + k * span, y = deck(x);
      K.box(concD, 0.5, y - wl + 1.5, W * 0.9, x, (y + wl - 1.5) / 2 - 0.05, 0);
      K.box(conc, 0.7, 0.12, W * 1.3, x, wl + 0.02, 0);
    }
    // 島上：三塊巨岩、長滿草的山丘、燈塔（位置用世界座標換算）
    const P = (wx, wz) => { const q = toLoc(S, wx, wz); return [q[0], gh(q[0], q[1]), q[1]]; };
    const rk = (mat, wx, wz, sx, sy, sz, seed, ry) => { const p = P(wx, wz); K.add(mat, rockGeo(seed, 2, 0.28), p[0], p[1] - sy * 0.15, p[2], { sx, sy, sz, ry: ry || 0 }); };
    rk(grass, 172, 6356, 14, 2.6, 7, 1, 0.3);
    rk(grass, 196, 6350, 18, 3.6, 9, 2, 0.2);
    rk(grass, 226, 6345, 15, 2.8, 8, 3, 0.1);
    rk(rockL, 150, 6362, 5, 1.6, 3.5, 7, 0.6);
    rk(rock, 161, 6358, 3.6, 5.6, 3.0, 4, 0.4);
    rk(rock, 174, 6353, 4.2, 7.0, 3.4, 5, 1.1);
    rk(rock, 187, 6349, 3.6, 5.2, 3.0, 6, 2.0);
    for (let i = 0; i < 9; i++) { const r = rng(40 + i); rk(rockL, L(150, 240, r()), L(6342, 6362, r()), 1 + r() * 1.5, 0.4 + r() * 0.5, 1 + r(), 10 + i, r() * 6); }
    { const p = P(221.5, 6343.7); K.at(p[0], p[1], p[2], 0);
      K.cyl(white, 0.22, 0.28, 1.1, 14, 0, 0.55, 0); K.cyl(white, 0.34, 0.34, 0.06, 14, 0, 1.13, 0);
      K.cyl(lamp, 0.16, 0.16, 0.22, 10, 0, 1.27, 0); K.cyl(white, 0.04, 0.2, 0.14, 10, 0, 1.45, 0); K.at(0, 0, 0, 0); }
    K.done();
  };

  // ---------------------------------------------------------------- 太魯閣牌樓（東西橫貫公路牌樓）
  // 1960 年中橫通車時立的宮殿式牌樓：四根紅柱、三個門洞，中間門洞讓公路穿過，上面是黃色琉璃瓦的屋頂與藍底金字的匾額。
  LM.taroko = (c, S) => {
    const K = Kit(c), tt = tileTex();
    if (S.dy) c.g.position.y += S.dy;                                          // 公路切在山坡上，比粗網格的地面低
    const red = c.stdMat(0.66, 0.14, 0.1, { roughness: 0.6 }, [0.5, 0.12, 0.05]);
    const stone = c.stdMat(0.78, 0.76, 0.72, { roughness: 0.85 }, [0.25, 0.24, 0.2]);
    const beam = c.stdMat(0.16, 0.42, 0.42, { roughness: 0.55 }, [0.06, 0.18, 0.18]);
    const blue = c.stdMat(0.12, 0.2, 0.5, { roughness: 0.5 }, [0.05, 0.08, 0.25]);
    const gold = c.stdMat(0.9, 0.7, 0.25, { roughness: 0.35, metalness: 0.5 }, [0.7, 0.5, 0.15]);
    const tile = c.stdMat(0.92, 0.66, 0.18, { roughness: 0.45, map: tt }, [0.3, 0.2, 0.04]);
    const tileD = c.stdMat(0.7, 0.46, 0.1, { side: T.DoubleSide, roughness: 0.5 }, [0.2, 0.12, 0.02]);
    const ridge = c.stdMat(0.86, 0.56, 0.12, { roughness: 0.45 }, [0.3, 0.18, 0.03]);
    const cols = [-0.95, -0.56, 0.56, 0.95];
    for (const x of cols) {
      const h = Math.abs(x) < 0.7 ? 1.02 : 0.74;
      K.box(stone, 0.22, 0.14, 0.26, x, 0.07, 0);
      K.box(red, 0.12, h, 0.12, x, h / 2, 0);
      for (const sz of [-1, 1]) K.box(stone, 0.06, 0.26, 0.1, x, 0.13, sz * 0.14, { rx: sz * 0.5 });   // 夾桿石
    }
    const bay = (x0, x1, y, roofW) => {                                      // 一跨：額枋、匾、斗栱帶、屋頂
      const xm = (x0 + x1) / 2, w = x1 - x0;
      K.box(beam, w + 0.12, 0.09, 0.12, xm, y - 0.2, 0);
      K.box(red, w + 0.1, 0.05, 0.1, xm, y - 0.13, 0);
      K.box(beam, w + 0.16, 0.1, 0.13, xm, y - 0.05, 0);
      K.box(gold, w + 0.18, 0.03, 0.15, xm, y + 0.015, 0);
      K.at(xm, 0, 0, 0);
      K.skirt(tile, { hu: roofW / 2 + 0.14, hv: 0.3, iu: roofW / 2 - 0.05, iv: 0.04, h: 0.2, y: y + 0.03, lift: 0.07, fascia: tileD, fasciaH: 0.025, ridge, ridgeR: 0.015, ns: 4, nt: 8, cell: 0.08, soffit: 0.7 });
      K.box(ridge, roofW - 0.02, 0.07, 0.07, 0, y + 0.26, 0);
      for (const sx of [-1, 1]) K.box(ridge, 0.06, 0.16, 0.08, sx * (roofW / 2 - 0.04), y + 0.31, 0, { rz: sx * 0.25 });
      K.at(0, 0, 0, 0);
    };
    bay(-0.56, 0.56, 1.08, 1.4);
    for (const sx of [-1, 1]) bay(sx > 0 ? 0.56 : -0.95, sx > 0 ? 0.95 : -0.56, 0.8, 0.55);
    // 中間的匾：藍底、金框、四個金字（用小方塊示意）
    for (const sz of [-1, 1]) {
      K.box(gold, 0.62, 0.2, 0.02, 0, 0.92, sz * 0.07);
      K.box(blue, 0.56, 0.15, 0.025, 0, 0.92, sz * 0.075);
      for (let i = 0; i < 4; i++) K.box(gold, 0.08, 0.09, 0.03, -0.18 + i * 0.12, 0.92, sz * 0.08);
    }
    K.done();
  };

  // ---------------------------------------------------------------- 蘭陽博物館（宜蘭頭城烏石港）
  // 2010 年開館，姚仁喜設計：仿東北角海岸「單面山」的傾斜巨石，一面緩坡斜向烏石港的濕地，另一面陡直；
  // 外牆是深淺不一的石材與玻璃拼成的橫條紋。
  LM.lanyang = (c, S) => {
    const K = Kit(c);
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    { const g = cv.getContext('2d'), r = rng(77); g.fillStyle = '#6d7072'; g.fillRect(0, 0, 256, 256);
      const cols = ['#4b4f52', '#5e6265', '#7d8184', '#9a9d9e', '#3b3f43', '#b4b6b4', '#6a7378'];
      for (let y = 0; y < 256; y += 8) { let x = 0; while (x < 256) { const w = 8 + r() * 40; g.fillStyle = r() < 0.08 ? '#2c3a44' : cols[(r() * cols.length) | 0]; g.fillRect(x, y, w - 1, 7); x += w; } } }
    const stoneT = mkTex(cv);
    const stone = c.stdMat(1, 1, 1, { roughness: 0.75, map: stoneT, side: T.DoubleSide }, [0.08, 0.08, 0.09]);
    const ww = winTex('e_lanyang', { nx: 10, ny: 6, frame: '#6a6e70', glass: ['#2e3d47', '#6a6e70', '#4b4f52', '#6a6e70', '#8b8f90'], gx: 0.05, gy: 0.35, lit: 0.1, seed: 31 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.6, map: ww.map, emissiveMap: ww.emis, side: T.DoubleSide }, LIT);
    const W = [[4413.8, -12928.7], [4414.1, -12926.6], [4414.6, -12925.9], [4414.9, -12921.2], [4415.1, -12919.0], [4410.9, -12919.2], [4409.2, -12919.4], [4401.0, -12919.5], [4406.4, -12923.4], [4405.4, -12924.7], [4406.7, -12925.7], [4407.8, -12924.5], [4409.4, -12925.7], [4408.4, -12926.9], [4409.3, -12927.6], [4411.4, -12925.3], [4412.2, -12926.0], [4411.1, -12927.1], [4412.7, -12928.3]];
    const pts = W.map((p) => toLoc(S, p[0], p[1])).reverse();
    // 屋頂是一個斜面：通過西北角（1.2）、東北角（2.36）、南端（0.2）
    const a = toLoc(S, 4401.0, -12919.5), b = toLoc(S, 4415.1, -12919.0), d = toLoc(S, 4413.8, -12928.7);
    const ha = 1.2, hb = 2.36, hd = 0.2;
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - a[0], vz = d[1] - a[1], det = ux * vz - uz * vx;
    const hf = (x, z) => { const px = x - a[0], pz = z - a[1], s = (px * vz - pz * vx) / det, t = (ux * pz - uz * px) / det; return Math.max(0.15, ha + s * (hb - ha) + t * (hd - ha)); };
    prismTo(K, wall, stone, pts, hf, 0, 1.2);
    K.done();
  };

  // ---------------------------------------------------------------- 南方澳跨港大橋（2022 年重建）
  // 舊橋 2019 年斷裂後重建：一道白色鋼拱跨過漁港出入口，拱腳分岔成兩支落在橋面兩側，斜吊索拉住橋面。
  LM.nfa = (c, S) => {
    const K = Kit(c);
    const white = c.stdMat(0.95, 0.95, 0.95, { roughness: 0.4, metalness: 0.2 }, [0.55, 0.6, 0.7]);
    const grey = c.stdMat(0.62, 0.63, 0.64, { roughness: 0.7 }, [0.12, 0.12, 0.13]);
    const road = c.stdMat(0.24, 0.24, 0.26, { roughness: 0.9 });
    const cable = c.stdMat(0.85, 0.85, 0.88, { roughness: 0.4, metalness: 0.4 }, [0.4, 0.45, 0.55]);
    const D = 1.0, H = 3.6, HS = S.hs || 7.0;                                          // 橋面高、拱高、半跨
    K.box(grey, HS * 2 + 1.0, 0.22, 1.5, 0, D - 0.11, 0);
    K.box(road, HS * 2 + 1.0, 0.02, 1.2, 0, D + 0.01, 0);
    for (const sz of [-1, 1]) { K.box(white, HS * 2 + 1.0, 0.1, 0.06, 0, D + 0.07, sz * 0.72); K.box(grey, HS * 2 + 1.0, 0.18, 0.1, 0, D - 0.3, sz * 0.62); }
    for (const sx of [-1, 1]) K.box(grey, 0.8, D + 1.0, 1.6, sx * (HS + 0.2), D / 2 - 0.6, 0);   // 橋台
    const arch = (t) => V3(L(-HS * 0.78, HS * 0.78, t), D + 0.6 + (H - 0.6) * Math.sin(Math.PI * t), 0);
    const NA = 28;
    for (let i = 0; i < NA; i++) K.rod(white, arch(i / NA), arch((i + 1) / NA), 0.16);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {                       // 分岔的拱腳
      const top = arch(sx < 0 ? 0 : 1);
      K.rod(white, top, V3(sx * HS, D + 0.05, sz * 0.66), 0.13);
    }
    for (const sx of [-1, 1]) K.add(white, new T.SphereGeometry(0.2, 10, 8), arch(sx < 0 ? 0 : 1).x, arch(sx < 0 ? 0 : 1).y, 0);
    for (let i = 2; i < NA - 1; i += 2) { const p = arch(i / NA); for (const sz of [-1, 1]) K.rod(cable, p, V3(p.x * 1.06, D + 0.08, sz * 0.66), 0.025); }
    K.done();
  };

  // ---------------------------------------------------------------- 花蓮靜思堂（慈濟）
  // 慈濟的精神殿堂：灰白色的牆面與一整排高柱，上面是深灰色的重簷廡殿頂。
  LM.jingsi = (c, S) => {
    const K = Kit(c), tt = tileTex(), hu = S.hu, hv = S.hv;
    const ww = winTex('e_jingsi', { nx: 12, ny: 4, frame: '#d9d9d4', glass: ['#7d8a90', '#6f7d84', '#8a979c'], gx: 0.45, gy: 0.25, lit: 0.35, seed: 41 });
    const m = {
      base: c.stdMat(0.72, 0.72, 0.7, { roughness: 0.85 }, [0.2, 0.2, 0.19]),
      wall: c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [2.2, 2.0],
      col: c.stdMat(0.9, 0.9, 0.87, { roughness: 0.6 }, [0.4, 0.4, 0.38]),
      beam: c.stdMat(0.82, 0.82, 0.8, { roughness: 0.6 }, [0.3, 0.3, 0.28]),
      wall2: c.stdMat(0.86, 0.86, 0.84, { roughness: 0.6 }, [0.3, 0.3, 0.28]),
      tile: c.stdMat(0.42, 0.44, 0.47, { roughness: 0.55, map: tt }, [0.06, 0.06, 0.07]),
      tileD: c.stdMat(0.3, 0.31, 0.33, { side: T.DoubleSide, roughness: 0.55 }, [0.05, 0.05, 0.06]),
      ridge: c.stdMat(0.3, 0.31, 0.34, { roughness: 0.5 }, [0.05, 0.05, 0.06]),
    };
    hall(K, m, { hu: hu * 0.9, hv: hv * 0.85, y0: 0.35, H: 2.0, nu: 14, nv: 8, r: 0.09, ov: 0.8, dbl: true, H2: 0.55, hip: true, gh: 1.1, cell: 0.4 });
    K.stairs(m.base, 4, 0.35, 5, 0.14, 0, 0, hv * 0.85 + 0.55);
    K.done();
  };

  // ---------------------------------------------------------------- 冬山車站（宜蘭）
  // 2008 年完工的高架車站，月台上方罩著一座綠色鋼構的大「瓜棚」，呼應冬山鄉盛產的西瓜與瓜棚意象。
  LM.dongshan = (c, S) => {
    const K = Kit(c), hu = S.hu;
    const conc = c.stdMat(0.8, 0.8, 0.78, { roughness: 0.8 }, [0.2, 0.2, 0.19]);
    const green = c.stdMat(0.3, 0.55, 0.32, { roughness: 0.5, metalness: 0.3 }, [0.12, 0.3, 0.12]);
    const glassR = c.stdMat(0.62, 0.8, 0.66, { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false }, [0.08, 0.16, 0.08]);
    const plat = c.stdMat(0.66, 0.64, 0.6, { roughness: 0.85 });
    const rail = c.stdMat(0.35, 0.3, 0.27, { roughness: 0.9 });
    const gw = winTex('e_dongshan', { nx: 12, ny: 2, frame: '#cfd6cf', glass: ['#4e6e66', '#5b7c72', '#46655c'], gx: 0.1, gy: 0.2, lit: 0.6, seed: 52 });
    const hallM = c.stdMat(1, 1, 1, { roughness: 0.3, map: gw.map, emissiveMap: gw.emis }, LIT);
    const D = 0.95, HL = hu - 0.3;
    K.box(conc, HL * 2, 0.3, 2.3, 0, D - 0.15, 0);                                       // 高架橋面
    for (let i = 0; i <= 8; i++) K.box(conc, 0.35, D - 0.3, 1.6, L(-HL + 0.6, HL - 0.6, i / 8), (D - 0.3) / 2, 0);
    K.box(plat, HL * 1.6, 0.12, 0.8, 0, D + 0.06, 0);                                    // 島式月台
    for (const sz of [-1, 1]) for (const dz of [-0.12, 0.12]) K.box(rail, HL * 2, 0.03, 0.025, 0, D + 0.015, sz * 0.72 + dz);
    K.box(hallM, 7, D - 0.3, 2.0, 0, (D - 0.3) / 2, 0, { cell: [7 / 6, D - 0.3] });   // 一樓的車站大廳
    // 瓜棚：兩端收窄的拱形屋頂
    const R = 1.25, H0 = D + 0.25, H1 = 0.75, LH = HL * 0.85;
    const roofY = (x, z) => { const k = Math.pow(Math.max(0, 1 - Math.pow(x / LH, 4)), 0.5); return H0 + H1 * k * Math.sqrt(Math.max(0, 1 - Math.pow(z / R, 2))); };
    K.grid(glassR, (s, t) => { const x = L(-LH, LH, s), z = L(-R, R, t); return [x, roofY(x, z), z]; }, 48, 16, [0, 1, 0]);
    const NR = 22;
    for (let i = 0; i <= NR; i++) {
      const x = L(-LH, LH, i / NR);
      for (let j = 0; j < 12; j++) { const z0 = L(-R, R, j / 12), z1 = L(-R, R, (j + 1) / 12); K.rod(green, V3(x, roofY(x, z0), z0), V3(x, roofY(x, z1), z1), 0.035); }
      if (i < NR) for (let j = 0; j < 12; j++) {                                          // 斜向的格子
        const x1 = L(-LH, LH, (i + 1) / NR), z0 = L(-R, R, j / 12), z1 = L(-R, R, (j + 1) / 12);
        K.rod(green, V3(x, roofY(x, z0), z0), V3(x1, roofY(x1, z1), z1), 0.02);
        K.rod(green, V3(x, roofY(x, z1), z1), V3(x1, roofY(x1, z0), z0), 0.02);
      }
    }
    for (const sz of [-1, 1]) for (let j = 0; j <= 3; j++) { const z = sz * R * j / 3; const P = []; for (let i = 0; i <= 40; i++) { const x = L(-LH, LH, i / 40); P.push(V3(x, roofY(x, z), z)); } for (let i = 0; i < 40; i++) K.rod(green, P[i], P[i + 1], 0.03); }
    for (let i = 0; i <= 8; i++) for (const sz of [-1, 1]) { const x = L(-LH * 0.9, LH * 0.9, i / 8); K.rod(green, V3(x, D, sz * R), V3(x, roofY(x, sz * R * 0.999) + 0.01, sz * R), 0.05); }
    K.done();
  };

  // ---------------------------------------------------------------- 南方澳南天宮（宜蘭蘇澳）
  // 漁港邊的媽祖廟，以金媽祖、玉媽祖聞名：前面是三川殿，後面是三層樓高的大殿，頂樓是重簷燕尾脊的殿閣。
  LM.nantian = (c, S) => {
    const K = Kit(c), tt = tileTex(), hu = S.hu, hv = S.hv;
    const ww = winTex('temple', { nx: 6, ny: 1, frame: '#7c1d14', glass: ['#3a1d12', '#b98b2a', '#4a2415'], gx: 0.3, gy: 0.2, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 23 });
    const fw = winTex('e_nantian', { nx: 6, ny: 2, frame: '#e8dcc4', glass: ['#7a1d14', '#8a2418', '#b98b2a'], gx: 0.45, gy: 0.4, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 61 });
    const m = {
      base: c.stdMat(0.72, 0.7, 0.65, { roughness: 0.85 }, [0.25, 0.22, 0.17]),
      wall: c.stdMat(1, 0.95, 0.9, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.36],
      col: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
      beam: c.stdMat(0.16, 0.38, 0.36, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
      tile: c.stdMat(0.88, 0.4, 0.17, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
      tileD: c.stdMat(0.66, 0.28, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.2, 0.52, 0.42, { roughness: 0.5 }, [0.08, 0.24, 0.18]),
    };
    const floors = c.stdMat(1, 1, 1, { roughness: 0.7, map: fw.map, emissiveMap: fw.emis }, LIT);
    const gold = c.stdMat(0.9, 0.7, 0.25, { roughness: 0.35, metalness: 0.5 }, [0.7, 0.5, 0.15]);
    K.box(m.base, hu * 2, 0.08, hv * 2, 0, 0.04, 0);
    K.at(0, 0, hv - 0.9, 0);
    hall(K, m, { hu: 1.7, hv: 0.62, H: 0.55, nu: 6, r: 0.04, ov: 0.32, gh: 0.34, swallow: true, dbl: true, H2: 0.14 });            // 三川殿
    K.stairs(m.base, 1.6, 0.1, 3, 0.08, 0, 0, 0.75);
    K.at(0, 0, -0.9, 0);
    K.box(floors, 4.0, 1.2, 4.6, 0, 0.6, 0, { cell: [4 / 6, 0.6] });                                                            // 兩層的殿身
    K.box(m.col, 4.15, 0.08, 4.75, 0, 0.62, 0);
    K.box(m.base, 4.3, 0.1, 4.9, 0, 1.25, 0);
    K.ring(m.col, 2.1, 2.4, 1.3, 0.12, 0.04);
    hall(K, m, { y0: 1.3, hu: 1.6, hv: 1.8, H: 0.6, nu: 6, nv: 6, r: 0.05, ov: 0.42, gh: 0.5, swallow: true, dbl: true, H2: 0.22 });  // 頂樓大殿
    for (const sx of [-1, 1]) { K.at(sx * 1.45, 0, hv - 1.9, 0); hall(K, m, { y0: 1.3, hu: 0.45, hv: 0.45, H: 0.4, nu: 2, nv: 2, r: 0.03, ov: 0.2, gh: 0.2, swallow: true }); }   // 兩側的樓亭
    K.at(0, 0, -0.9, 0);
    K.cyl(gold, 0.05, 0.12, 0.3, 8, 0, 3.5, 0);
    K.add(gold, new T.SphereGeometry(0.12, 10, 8), 0, 3.72, 0);
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 綠島燈塔（臺東綠島）
  // 1939 年美國郵輪胡佛總統號在綠島外觸礁，美國紅十字會捐建的白色圓柱燈塔，高 33.3 公尺。
  LM.ldlight = (c) => {
    const K = Kit(c);
    const white = c.stdMat(0.96, 0.96, 0.94, { roughness: 0.5 }, [0.45, 0.45, 0.43]);
    const dark = c.stdMat(0.16, 0.18, 0.2, { roughness: 0.5, metalness: 0.4 }, [0.05, 0.05, 0.06]);
    const red = c.stdMat(0.7, 0.14, 0.1, { roughness: 0.5 }, [0.4, 0.08, 0.05]);
    const lamp = c.stdMat(1, 0.96, 0.75, { roughness: 0.2, transparent: true, opacity: 0.8 }, [1, 0.95, 0.6]);
    const H = 2.85;
    K.cyl(white, 0.62, 0.66, 0.12, 20, 0, 0.06, 0);
    K.lathe(white, [[0.42, 0], [0.4, 0.5], [0.33, 1.6], [0.27, H]], 20, 0, 0, 0);
    for (let i = 0; i < 6; i++) K.box(dark, 0.08, 0.16, 0.02, 0, 0.6 + i * 0.4, 0.4 - i * 0.022);   // 窗
    K.box(dark, 0.18, 0.3, 0.05, 0, 0.27, 0.42);
    K.cyl(white, 0.42, 0.3, 0.1, 20, 0, H + 0.05, 0);
    K.cyl(dark, 0.42, 0.42, 0.02, 20, 0, H + 0.11, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.rod(dark, V3(Math.sin(a) * 0.4, H + 0.1, Math.cos(a) * 0.4), V3(Math.sin(a) * 0.4, H + 0.25, Math.cos(a) * 0.4), 0.008); }
    K.cyl(dark, 0.22, 0.22, 0.06, 16, 0, H + 0.13, 0);
    K.cyl(lamp, 0.2, 0.2, 0.3, 16, 0, H + 0.31, 0);
    K.lathe(red, [[0.24, 0], [0.2, 0.1], [0.1, 0.18], [0.001, 0.22]], 16, 0, H + 0.46, 0);
    K.cyl(dark, 0.01, 0.02, 0.15, 6, 0, H + 0.75, 0);
    K.box(white, 1.2, 0.35, 0.8, 0.1, 0.175, -0.9);                                       // 旁邊的附屬建築
    K.box(white, 1.3, 0.04, 0.9, 0.1, 0.37, -0.9);
    K.done();
  };

  // ---------------------------------------------------------------- 金城武樹（臺東池上伯朗大道）
  // 稻田中央的一棵茄苳樹，因為航空公司廣告而爆紅。
  LM.jcwtree = (c) => {
    const K = Kit(c);
    const bark = c.stdMat(0.36, 0.28, 0.2, { roughness: 0.95 });
    const leaf = c.stdMat(0.28, 0.5, 0.2, { roughness: 0.9, flatShading: true });
    const leafL = c.stdMat(0.4, 0.6, 0.24, { roughness: 0.9, flatShading: true });
    K.cyl(bark, 0.07, 0.11, 0.55, 10, 0, 0.27, 0);
    for (const [a, l, r] of [[0.3, 0.55, 0.5], [2.4, 0.5, 0.45], [4.2, 0.6, 0.55], [5.4, 0.4, 0.4]]) K.rod(bark, V3(0, 0.45, 0), V3(Math.sin(a) * l, 0.8 + r * 0.2, Math.cos(a) * l), 0.045);
    const blobs = [[0, 1.05, 0, 0.62, 1], [0.45, 0.92, 0.25, 0.5, 0], [-0.42, 0.9, 0.2, 0.48, 1], [0.1, 0.92, -0.48, 0.5, 0], [-0.25, 1.25, -0.15, 0.42, 1], [0.3, 1.2, -0.1, 0.4, 0], [-0.1, 0.85, 0.5, 0.42, 1]];
    blobs.forEach(([x, y, z, r, k], i) => K.add(k ? leaf : leafL, rockGeo(i + 3, 1, 0.3), x, y, z, { sx: r, sy: r * 0.72, sz: r }));
    K.done();
  };

  // ---------------------------------------------------------------- 長春祠（太魯閣）
  // 紀念開闢中橫殉職人員的祠堂，蓋在立霧溪畔的峭壁上，祠下有泉水湧出成瀑布，直落溪中。
  LM.changchun = (c, S) => {
    const K = Kit(c), tt = tileTex(), gh = S.gh || (() => 0);
    if (S.dy) c.g.position.y += S.dy;
    const m = {
      base: c.stdMat(0.7, 0.68, 0.62, { roughness: 0.9 }, [0.2, 0.18, 0.15]),
      wall: c.stdMat(0.92, 0.9, 0.85, { roughness: 0.7 }, [0.5, 0.45, 0.35]),
      col: c.stdMat(0.62, 0.13, 0.09, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
      beam: c.stdMat(0.16, 0.38, 0.34, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
      tile: c.stdMat(0.24, 0.42, 0.34, { roughness: 0.5, map: tt }, [0.04, 0.08, 0.06]),
      tileD: c.stdMat(0.18, 0.3, 0.24, { side: T.DoubleSide, roughness: 0.55 }, [0.03, 0.06, 0.05]),
      ridge: c.stdMat(0.85, 0.6, 0.2, { roughness: 0.5 }, [0.3, 0.2, 0.05]),
    };
    const rock = c.stdMat(0.5, 0.48, 0.44, { roughness: 0.95, flatShading: true });
    const fall = c.stdMat(0.92, 0.97, 1, { roughness: 0.2, transparent: true, opacity: 0.85, side: T.DoubleSide }, [0.3, 0.35, 0.4]);
    const B = S.base || 0.6, WZ = S.fallZ || -1.4, WY = S.fallY == null ? -1.6 : S.fallY;
    K.add(rock, rockGeo(9, 2, 0.2), 0, B - 1.6, -0.1, { sx: 1.2, sy: 1.6, sz: 1.0 });         // 祠下的岩壁
    K.box(m.base, 1.3, 0.12, 1.0, 0, B + 0.06, 0);
    K.ring(m.col, 0.62, 0.47, B + 0.12, 0.08, 0.025);
    K.at(0, B + 0.12, 0, 0);
    hall(K, m, { hu: 0.42, hv: 0.3, y0: 0.04, H: 0.3, nu: 3, nv: 2, r: 0.025, ov: 0.16, gh: 0.14 });
    K.at(0, 0, 0, 0);
    // 兩道瀑布：從祠下的岩縫流出，貼著岩壁落到溪面
    for (const sx of [-0.22, 0.25]) K.grid(fall, (s, t) => { const z = L(-0.75, WZ, s), y = L(B - 0.2, WY, Math.pow(s, 1.6)); return [sx + L(-0.07, 0.07, t) * (1 + s), y, z - 0.1 * Math.sin(s * 3)]; }, 10, 2, [0, 0, -1]);
    K.add(fall, new T.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, WY - 0.02, WZ - 0.05, { sx: 1.8, sy: 0.25 });
    K.done();
  };

  // ---------------------------------------------------------------- 丟丟噹森林（宜蘭車站旁）
  // 田中央工作群設計的鋼構「森林」：一棵棵分岔的鋼樹撐起透光的樹冠，幾米的星空列車從樹林間往天空飛去。
  LM.diudiudang = (c, S) => {
    const K = Kit(c);
    const steel = c.stdMat(0.78, 0.8, 0.8, { roughness: 0.45, metalness: 0.5 }, [0.25, 0.27, 0.3]);
    const leaf = c.stdMat(0.55, 0.68, 0.55, { roughness: 0.5, metalness: 0.4, side: T.DoubleSide }, [0.1, 0.16, 0.1]);
    const blue = c.stdMat(0.18, 0.36, 0.7, { roughness: 0.5 }, [0.08, 0.15, 0.35]);
    const navy = c.stdMat(0.1, 0.16, 0.36, { roughness: 0.5 }, [0.05, 0.08, 0.2]);
    const win = c.stdMat(1, 0.88, 0.45, { roughness: 0.4 }, [1, 0.8, 0.35]);
    const r = rng(73);
    const tree = (x, z, h, w) => {
      const n = 4, top = [];
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.4; K.rod(steel, V3(x + Math.sin(a) * 0.08, 0, z + Math.cos(a) * 0.08), V3(x + Math.sin(a) * 0.14, h * 0.55, z + Math.cos(a) * 0.14), 0.03); }
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + r(), rr = w * (0.6 + r() * 0.4), y = h * (0.85 + r() * 0.15);
        const p = V3(x + Math.sin(a) * rr, y, z + Math.cos(a) * rr), mid = V3(x + Math.sin(a) * rr * 0.4, h * 0.7, z + Math.cos(a) * rr * 0.4);
        K.rod(steel, V3(x, h * 0.55, z), mid, 0.022); K.rod(steel, mid, p, 0.018);
        top.push(p);
        for (let k = 0; k < 4; k++) K.box(leaf, 0.22, 0.012, 0.16, p.x + (r() - 0.5) * 0.4, p.y + (r() - 0.3) * 0.2, p.z + (r() - 0.5) * 0.4, { ry: r() * 3, rx: (r() - 0.5) * 0.6 });
      }
      for (let i = 0; i < top.length; i++) K.rod(steel, top[i], top[(i + 1) % top.length], 0.012);
    };
    const P = [];
    for (const z of [-0.75, 0.75]) for (let i = 0; i < 5; i++) P.push([L(-2.6, 2.6, i / 4) + (z > 0 ? 0.3 : -0.2), z]);
    const n2 = toLoc(S, 3638.6, -11658.3);
    P.push([n2[0] - 1, n2[1]], [n2[0] + 0.4, n2[1] + 0.2], [n2[0] + 1.6, n2[1] - 0.1]);
    P.forEach(([x, z]) => tree(x, z, 1.25 + r() * 0.35, 0.55 + r() * 0.15));
    // 星空列車：一節節往上飛
    const cars = 4, ang = 0.32;
    for (let i = 0; i < cars; i++) {
      const x = -1.2 + i * 0.95 * Math.cos(ang), y = 0.95 + i * 0.95 * Math.sin(ang);
      K.at(x, y, 0.05, 0);
      K.box(i ? blue : navy, 0.88, 0.3, 0.28, 0, 0, 0, { rz: ang });
      K.box(navy, 0.9, 0.05, 0.3, -Math.sin(ang) * 0.17, Math.cos(ang) * 0.17, 0, { rz: ang });
      for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) K.box(win, 0.12, 0.1, 0.01, Math.cos(ang) * (-0.3 + k * 0.2) - Math.sin(ang) * 0.04, Math.sin(ang) * (-0.3 + k * 0.2) + Math.cos(ang) * 0.04, sz * 0.145, { rz: ang });
      if (!i) K.add(navy, new T.SphereGeometry(0.15, 10, 8), -Math.cos(ang) * 0.44, -Math.sin(ang) * 0.44, 0, { sx: 0.8, sz: 0.95 });
    }
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 日式木造建築共用：雨淋板牆、灰黑色日本瓦、寄棟（四坡）屋頂
  const jMats = (c, key, frame, ny) => {
    const ww = winTex('e_jp_' + key, { nx: 4, ny: ny || 1, frame: frame || '#5b4636', glass: ['#e9e4d6', '#d9d2bf', '#3c3029'], gx: 0.35, gy: 0.35, lit: 0.5, litCols: ['#ffd99a'], seed: 83 });
    return {
      wall: c.stdMat(1, 1, 1, { roughness: 0.85, map: ww.map, emissiveMap: ww.emis }, LIT),
      wood: c.stdMat(0.42, 0.3, 0.22, { roughness: 0.85 }, [0.1, 0.07, 0.04]),
      base: c.stdMat(0.62, 0.6, 0.56, { roughness: 0.9 }, [0.15, 0.14, 0.12]),
      tile: c.stdMat(0.3, 0.31, 0.33, { roughness: 0.6, map: tileTex() }, [0.04, 0.04, 0.05]),
      tileD: c.stdMat(0.2, 0.2, 0.22, { side: T.DoubleSide, roughness: 0.6 }, [0.03, 0.03, 0.04]),
      ridge: c.stdMat(0.18, 0.18, 0.2, { roughness: 0.5 }, [0.03, 0.03, 0.04]),
    };
  };
  // 一棟（x、z 是中心，沿 x 長 2hu、沿 z 寬 2hv）：石台基、木牆、四坡瓦頂
  const jWing = (K, m, x, z, hu, hv, H, roofH, ry) => {
    const rot = hv > hu, a = rot ? hv : hu, b = rot ? hu : hv;
    K.at(x, 0, z, (ry || 0) + (rot ? Math.PI / 2 : 0));
    K.box(m.base, a * 2 + 0.1, 0.08, b * 2 + 0.1, 0, 0.04, 0);
    K.box(m.wall, a * 2, H, b * 2, 0, 0.08 + H / 2, 0, { cell: [0.6, H / (m.ny || 1)] });
    K.box(m.wood, a * 2 + 0.02, 0.03, b * 2 + 0.02, 0, 0.08 + H - 0.015, 0);
    const ov = 0.16, y = 0.08 + H, rr = Math.max(0.02, a - b);
    K.skirt(m.tile, { hu: a + ov, hv: b + ov, iu: rr, iv: 0.01, h: roofH, y, p: 1.15, lift: 0.015, fascia: m.tileD, fasciaH: 0.02, ridge: m.ridge, ridgeR: 0.014, ns: 4, nt: 8, cell: 0.08, soffit: 0.8 });
    K.box(m.ridge, rr * 2 + 0.06, 0.04, 0.05, 0, y + roofH + 0.01, 0);
    K.at(0, 0, 0, 0);
  };

  // ---------------------------------------------------------------- 宜蘭設治紀念館
  // 1906 年建的宜蘭廳長官舍，和洋混合的日式木造平房，黑瓦四坡頂，四周是老樹庭園；1997 年改為紀念館。
  LM.shezhi = (c) => {
    const K = Kit(c), m = jMats(c, 'sz');
    jWing(K, m, 0.2, -0.04, 0.47, 1.36, 0.34, 0.36);
    jWing(K, m, -0.92, 0.43, 0.64, 0.3, 0.3, 0.24);
    jWing(K, m, 0.9, -1.1, 0.26, 0.3, 0.3, 0.22);
    K.box(m.wood, 0.08, 0.3, 0.5, 0.7, 0.23, 0.3);                                        // 玄關
    K.at(0.82, 0, 0.3, Math.PI / 2);
    K.skirt(m.tile, { hu: 0.36, hv: 0.2, iu: 0.16, iv: 0.01, h: 0.12, y: 0.4, lift: 0.01, fascia: m.tileD, fasciaH: 0.02, ns: 3, nt: 6, cell: 0.08 });
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 吉安慶修院（花蓮）
  // 1917 年日本移民建的真言宗寺院：方形本堂、寶形造（四角攢尖）瓦頂，正面有唐破風的向拜，堂前與四周排著石佛。
  LM.qingxiu = (c) => {
    const K = Kit(c), m = jMats(c, 'qx');
    const stone = c.stdMat(0.6, 0.58, 0.54, { roughness: 0.95 }, [0.1, 0.1, 0.09]);
    K.box(m.base, 1.25, 0.14, 1.25, 0, 0.07, 0);
    K.box(m.wall, 0.95, 0.4, 0.95, 0, 0.34, 0, { cell: [0.48, 0.4] });
    K.colonnade(m.wood, 0.52, 0.52, 0.14, 0.56, 4, 4, 0.025);
    K.ring(m.wood, 0.53, 0.53, 0.52, 0.05, 0.03);
    K.skirt(m.tile, { hu: 0.78, hv: 0.78, iu: 0.03, iv: 0.03, h: 0.55, y: 0.56, p: 1.25, lift: 0.04, fascia: m.tileD, fasciaH: 0.025, ridge: m.ridge, ridgeR: 0.016, ns: 5, nt: 8, cell: 0.08, soffit: 0.8 });
    K.cyl(m.ridge, 0.02, 0.05, 0.12, 8, 0, 1.15, 0);
    K.add(m.ridge, new T.SphereGeometry(0.045, 8, 6), 0, 1.24, 0);
    K.at(0, 0, 0.72, 0);                                                                    // 向拜（前廊）
    K.colonnade(m.wood, 0.25, 0.15, 0.14, 0.5, 1, 1, 0.022);
    K.gable(m.tile, m.wood, { hu: 0.26, hv: 0.24, h: 0.14, y: 0.5, over: 0.06, cell: 0.08 });
    K.stairs(m.base, 0.4, 0.14, 3, 0.06, 0, 0, 0.2);
    K.at(0, 0, 0, 0);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, x = Math.sin(a) * 1.5, z = Math.cos(a) * 1.5; if (z > 1.2 && Math.abs(x) < 0.4) continue; K.box(stone, 0.06, 0.1, 0.05, x, 0.05, z); K.add(stone, new T.SphereGeometry(0.03, 6, 4), x, 0.13, z); }
    K.done();
  };

  // 閩南式廟宇的材質（橘紅瓦、紅柱、綠脊）
  const templeMats = (c) => {
    const tt = tileTex(), ww = winTex('temple', { nx: 6, ny: 1, frame: '#7c1d14', glass: ['#3a1d12', '#b98b2a', '#4a2415'], gx: 0.3, gy: 0.2, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 23 });
    return {
      base: c.stdMat(0.72, 0.7, 0.65, { roughness: 0.85 }, [0.25, 0.22, 0.17]),
      wall: c.stdMat(1, 0.95, 0.9, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.36],
      col: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
      beam: c.stdMat(0.16, 0.38, 0.36, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
      tile: c.stdMat(0.88, 0.4, 0.17, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
      tileD: c.stdMat(0.66, 0.28, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.2, 0.52, 0.42, { roughness: 0.5 }, [0.08, 0.24, 0.18]),
    };
  };

  // ---------------------------------------------------------------- 臺東天后宮
  // 1889 年（清光緒年間）建的媽祖廟，臺東市最古老的廟宇之一；三進格局、燕尾脊、橘紅屋瓦。
  LM.tianhou = (c, S) => {
    const K = Kit(c), m = templeMats(c);
    temple(K, m, S);
    K.done();
  };

  // ---------------------------------------------------------------- 傳藝中心文昌祠（宜蘭五結）
  // 從新竹新埔遷建到傳藝中心的清代文昌祠：單進的小廟，燕尾脊、紅柱、前面有拜庭。
  LM.wenchang = (c, S) => {
    const K = Kit(c), m = templeMats(c);
    K.box(m.base, 2.7, 0.06, 1.2, 0, 0.03, 0);
    hall(K, m, { hu: 1.2, hv: 0.42, y0: 0.14, H: 0.38, nu: 6, nv: 2, r: 0.03, ov: 0.22, gh: 0.22, swallow: true });
    K.stairs(m.base, 0.8, 0.14, 3, 0.07, 0, 0, 0.5);
    // 旁邊的民藝街坊：資料裡是好幾層樓的方塊，換成兩層樓的紅磚街屋，屋頂鋪橘紅瓦
    const sw = winTex('e_shop', { nx: 6, ny: 2, frame: '#a4523c', glass: ['#3b2a22', '#e9dcc0', '#5a3a2a'], gx: 0.4, gy: 0.35, lit: 0.5, sill: '#e8e0cc', bandEvery: 1, band: '#e8e0cc', seed: 91 });
    const shop = c.stdMat(1, 1, 1, { roughness: 0.8, map: sw.map, emissiveMap: sw.emis, side: T.DoubleSide }, LIT);
    const roofT = c.stdMat(0.86, 0.42, 0.22, { roughness: 0.6, side: T.DoubleSide, map: tileTex() }, [0.2, 0.08, 0.03]);
    for (const [h, W] of S.rows || []) {
      const pts = []; for (let i = 0; i < W.length; i += 2) pts.push(toLoc(S, W[i], W[i + 1]));
      prismTo(K, shop, roofT, pts, () => h, 0, 0.7, 5);
    }
    K.done();
  };

  // ---------------------------------------------------------------- 鹿野高台的熱氣球（臺東）
  // 每年夏天的臺灣國際熱氣球嘉年華：花東縱谷上空飄著五顏六色的熱氣球。
  LM.balloons = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const cols = [[0.9, 0.25, 0.2], [0.98, 0.78, 0.2], [0.2, 0.55, 0.85], [0.3, 0.7, 0.35], [0.95, 0.95, 0.92], [0.6, 0.3, 0.7]];
    const M = cols.map((q) => c.stdMat(q[0], q[1], q[2], { roughness: 0.6, side: T.DoubleSide }, [q[0] * 0.3, q[1] * 0.3, q[2] * 0.3]));
    const basket = c.stdMat(0.5, 0.36, 0.2, { roughness: 0.9 });
    const rope = c.stdMat(0.3, 0.28, 0.25, { roughness: 0.9 });
    const fire = c.stdMat(1, 0.7, 0.3, { roughness: 0.5 }, [1, 0.6, 0.2]);
    const prof = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, a = t * Math.PI; prof.push([Math.max(0.001, Math.sin(a) * (t < 0.55 ? 0.6 + 0.4 * Math.sin(t / 0.55 * Math.PI / 2) : 1) * 1.0), -Math.cos(a) * 1.15]); }
    prof.unshift([0.22, -1.5]);
    const B = [[0, 4.2, 0, 0, 1], [-4, 6.5, 3, 1, 0.9], [5, 8.5, -2, 2, 1.1], [1.5, 11, 5, 3, 0.85], [-3, 13, -5, 4, 1], [7, 5.5, 4, 5, 0.9]];
    for (const [x, y, z, k, s] of B) {
      const y0 = gh(x, z) + y;
      // 一顆氣球：直條紋（兩種顏色交錯）
      const pv = prof.map((p) => new T.Vector2(p[0] * s, p[1] * s));
      for (let i = 0; i < 12; i++) K.add(i % 2 ? M[k] : M[(k + 1 + (k === 4 ? 1 : 0)) % M.length], new T.LatheGeometry(pv, 3, i / 12 * Math.PI * 2, Math.PI / 6), x, y0, z);
      K.box(basket, 0.28 * s, 0.22 * s, 0.28 * s, x, y0 - 1.95 * s, z);
      K.add(fire, new T.SphereGeometry(0.06 * s, 6, 4), x, y0 - 1.62 * s, z);
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.rod(rope, V3(x + dx * 0.13 * s, y0 - 1.84 * s, z + dz * 0.13 * s), V3(x + dx * 0.16 * s, y0 - 1.5 * s, z + dz * 0.16 * s), 0.008);
    }
    K.done();
  };

  // 輪廓（世界座標的 [x, z, x, z...]）→ 最小外接長方形（地標座標）：中心、半長、半寬、轉角
  const obb = (S, W) => {
    const P = []; for (let i = 0; i < W.length; i += 2) P.push(toLoc(S, W[i], W[i + 1]));
    let best = null;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), cs = Math.cos(ang), sn = Math.sin(ang);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const q of P) { const u = q[0] * cs + q[1] * sn, v = -q[0] * sn + q[1] * cs; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const ar = (u1 - u0) * (v1 - v0);
      if (!best || ar < best.ar) { const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2; best = { ar, x: uc * cs - vc * sn, z: uc * sn + vc * cs, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2, ry: -ang }; }
    }
    return best;
  };
  // 一群日式木造房子（日治時期的宿舍群、官舍）：S.houses = [[牆高, 屋頂高, 輪廓], ...]
  LM.jvillage = (c, S) => {
    const K = Kit(c), m = jMats(c, S.key + (S.white ? 'w' : ''), S.white ? '#ece6d6' : null, S.white ? 2 : 1);
    m.ny = S.white ? 2 : 1;
    for (const [H, R, W] of S.houses) { const b = obb(S, W); jWing(K, m, b.x, b.z, Math.max(0.15, b.hu - 0.06), Math.max(0.15, b.hv - 0.06), H, R, b.ry); }
    K.done();
  };

  // ---------------------------------------------------------------- 花蓮港紅燈塔
  // 花蓮港東防波堤盡頭的紅色燈塔（港口的右舷燈），從七星潭一帶就看得到。
  LM.redlight = (c) => {
    const K = Kit(c);
    const red = c.stdMat(0.78, 0.12, 0.1, { roughness: 0.5 }, [0.5, 0.06, 0.04]);
    const white = c.stdMat(0.94, 0.94, 0.92, { roughness: 0.6 }, [0.3, 0.3, 0.28]);
    const dark = c.stdMat(0.15, 0.16, 0.18, { roughness: 0.5, metalness: 0.4 });
    const lamp = c.stdMat(1, 0.4, 0.3, { roughness: 0.3 }, [1, 0.2, 0.1]);
    K.cyl(white, 0.5, 0.55, 0.2, 16, 0, 0.1, 0);
    K.lathe(red, [[0.26, 0], [0.24, 0.6], [0.2, 1.25]], 16, 0, 0.2, 0);
    for (let i = 0; i < 3; i++) K.cyl(white, 0.25 - i * 0.02, 0.255 - i * 0.02, 0.06, 16, 0, 0.45 + i * 0.35, 0);
    K.cyl(dark, 0.3, 0.3, 0.04, 16, 0, 1.47, 0);
    K.cyl(lamp, 0.12, 0.12, 0.18, 10, 0, 1.58, 0);
    K.cyl(red, 0.02, 0.16, 0.12, 10, 0, 1.73, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 羅東文化工場（宜蘭）
  // 田中央工作群設計：一座 18 公尺高的鋼構大棚架，底下是開放的廣場，半空中橫掛著一節長長的「天空藝廊」。
  LM.ldcf = (c, S) => {
    const K = Kit(c), hu = S.hu, hv = S.hv;
    const steel = c.stdMat(0.55, 0.57, 0.6, { roughness: 0.5, metalness: 0.5 }, [0.12, 0.13, 0.15]);
    const roof = c.stdMat(0.72, 0.74, 0.76, { roughness: 0.5, metalness: 0.3, side: T.DoubleSide, map: lineTex('e_ldcf', 12, 8, '#ffffff', '#9aa0a6', 2) }, [0.12, 0.12, 0.13]);
    const gw = winTex('e_ldcf_g', { nx: 14, ny: 1, frame: '#3b3f44', glass: ['#6d8593', '#7d95a3', '#5d7583'], gx: 0.08, gy: 0.4, lit: 0.7, seed: 17 });
    const gal = c.stdMat(1, 1, 1, { roughness: 0.4, metalness: 0.3, map: gw.map, emissiveMap: gw.emis }, LIT);
    const floor = c.stdMat(0.62, 0.6, 0.56, { roughness: 0.9 });
    const H = 1.8;
    K.box(floor, hu * 2, 0.04, hv * 2, 0, 0.02, 0);
    // 屋頂：薄薄一片、往一邊微微傾斜，下面一格一格的鋼樑
    K.grid(roof, (s, t) => [L(-hu, hu, t), H + 0.15 * s, L(-hv, hv, s)], 2, 2, [0, 1, 0], (s, t) => [t * 4, s * 3]);
    for (let i = 0; i <= 10; i++) { const x = L(-hu, hu, i / 10); K.rod(steel, V3(x, H - 0.02, -hv), V3(x, H + 0.13, hv), 0.03); }
    for (let j = 0; j <= 6; j++) { const z = L(-hv, hv, j / 6), y = H + 0.15 * j / 6 - 0.02; K.rod(steel, V3(-hu, y, z), V3(hu, y, z), 0.025); }
    // 細長的柱子（成對、略為斜撐）
    for (let i = 0; i <= 5; i++) for (const sz of [-1, 1]) {
      const x = L(-hu + 0.4, hu - 0.4, i / 5), z = sz * (hv - 0.3), yt = H + 0.15 * (z + hv) / (2 * hv) - 0.03;
      K.rod(steel, V3(x - 0.12, 0, z), V3(x, yt, z), 0.045); K.rod(steel, V3(x + 0.12, 0, z), V3(x, yt, z), 0.045);
    }
    // 天空藝廊：吊在半空的長盒子，兩端有樓梯塔
    K.box(gal, hu * 1.6, 0.45, 1.3, 0, 1.0, 0.4, { cell: [hu * 1.6 / 14 * 1.4, 0.45] });
    K.box(steel, hu * 1.62, 0.05, 1.34, 0, 0.75, 0.4);
    K.box(steel, hu * 1.62, 0.05, 1.34, 0, 1.25, 0.4);
    for (const sx of [-1, 1]) { K.box(steel, 0.5, 1.25, 0.5, sx * hu * 0.8, 0.62, 0.4); for (const sz of [-0.5, 0.5]) K.rod(steel, V3(sx * hu * 0.4, 0, 0.4 + sz), V3(sx * hu * 0.4, 0.75, 0.4 + sz), 0.04); }
    K.done();
  };

  // ---------------------------------------------------------------- 羅東林業文化園區：貯木池與竹林車站
  // 太平山林場運下來的檜木曾經泡在這座大池子裡；池邊保留著小小的竹林車站。
  LM.logpond = (c, S) => {
    const K = Kit(c), r = rng(29);
    const water = c.stdMat(0.3, 0.52, 0.62, { roughness: 0.1, metalness: 0.3, side: T.DoubleSide }, [0.02, 0.04, 0.05]);
    const bank = c.stdMat(0.42, 0.5, 0.32, { roughness: 0.95 });
    const logM = [c.stdMat(0.5, 0.36, 0.24, { roughness: 0.9 }), c.stdMat(0.42, 0.3, 0.2, { roughness: 0.9 }), c.stdMat(0.58, 0.44, 0.3, { roughness: 0.9 })];
    const end = c.stdMat(0.78, 0.64, 0.44, { roughness: 0.9 });
    const W = S.pond, pts = []; for (let i = 0; i < W.length; i += 2) pts.push(toLoc(S, W[i], W[i + 1]));
    const gh = S.gh || (() => 0);
    let wl = -1e9; for (const q of pts) wl = Math.max(wl, gh(q[0], q[1]));
    wl += 0.12;
    prismTo(K, bank, water, pts, () => wl, wl - 0.4, 1, 0.3);
    const inside = (x, z) => { let o = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
    let n = 0;
    for (let k = 0; k < 900 && n < 90; k++) {
      const x = L(-11, 11, r()), z = L(-15, 15, r()), len = 1.0 + r() * 1.0, ry = r() * Math.PI, cs = Math.cos(ry), sn = Math.sin(ry);
      if (!inside(x - cs * len / 2, z + sn * len / 2) || !inside(x + cs * len / 2, z - sn * len / 2) || !inside(x, z)) continue;
      const rad = 0.06 + r() * 0.05;
      K.cyl(logM[n % 3], rad, rad * 1.1, len, 8, x, wl, z, { rz: Math.PI / 2, ry });
      for (const s of [-1, 1]) K.cyl(end, rad * 0.98, rad * 0.98, 0.01, 8, x + s * cs * len / 2, wl, z - s * sn * len / 2, { rz: Math.PI / 2, ry });
      n++;
    }
    // 竹林車站：小小的木造站房
    const st = toLoc(S, S.station[0], S.station[1]), m = jMats(c, 'zl');
    jWing(K, m, st[0], st[1], 0.45, 0.25, 0.3, 0.2);
    K.done();
  };

  // 有山牆的倉庫群（舊酒廠）：S.houses = [[牆高, 輪廓], ...]，S.style = 'white' 或 'brick'
  LM.gvillage = (c, S) => {
    const K = Kit(c), white = S.style === 'white';
    const ww = winTex('e_gv_' + S.style, white ? { nx: 6, ny: 2, frame: '#ece9e0', glass: ['#46505a', '#ece9e0', '#3c4650'], gx: 0.5, gy: 0.45, lit: 0.4, seed: 5 } : { nx: 6, ny: 2, frame: '#9c4530', glass: ['#2b2f36', '#9c4530', '#33373e'], gx: 0.5, gy: 0.45, lit: 0.4, sill: '#e6dccb', seed: 6 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.8, map: ww.map, emissiveMap: ww.emis }, LIT);
    const gableW = white ? c.stdMat(0.92, 0.91, 0.87, { roughness: 0.8 }, [0.3, 0.3, 0.28]) : c.stdMat(0.6, 0.27, 0.19, { roughness: 0.85 }, [0.2, 0.08, 0.05]);
    const roof = c.stdMat(white ? 0.46 : 0.3, white ? 0.48 : 0.31, white ? 0.5 : 0.33, { roughness: 0.6, map: tileTex() }, [0.05, 0.05, 0.06]);
    const base = c.stdMat(0.55, 0.54, 0.52, { roughness: 0.9 });
    for (const [H, W] of S.houses) {
      const b = obb(S, W), rot = b.hv > b.hu, a = (rot ? b.hv : b.hu) - 0.04, d = (rot ? b.hu : b.hv) - 0.04;
      K.at(b.x, 0, b.z, b.ry + (rot ? Math.PI / 2 : 0));
      K.box(base, a * 2 + 0.06, 0.06, d * 2 + 0.06, 0, 0.03, 0);
      K.box(wall, a * 2, H, d * 2, 0, H / 2, 0, { cell: [0.7, H / 2] });
      K.gable(roof, gableW, { hu: a, hv: d + 0.08, h: Math.min(0.45, d * 0.5), y: H, over: 0.08, p: 1, cell: 0.12, ns: 2 });
    }
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 北回歸線標誌（花蓮豐濱靜浦）
  // 台 11 線旁的白色細長尖碑，中間留一道縫，夏至正午陽光會從縫中直射下來。
  LM.jingpu = (c) => {
    const K = Kit(c);
    const white = c.stdMat(0.96, 0.96, 0.94, { roughness: 0.45 }, [0.5, 0.5, 0.48]);
    const stone = c.stdMat(0.62, 0.6, 0.56, { roughness: 0.9 }, [0.12, 0.12, 0.1]);
    const dark = c.stdMat(0.15, 0.15, 0.17, { roughness: 0.5 });
    K.cyl(stone, 0.85, 0.9, 0.08, 24, 0, 0.04, 0);
    K.box(dark, 1.7, 0.01, 0.04, 0, 0.085, 0);                                               // 地上的北回歸線
    // 兩個半圓柱中間留一道縫
    for (const sx of [-1, 1]) { K.cyl(white, 0.2, 0.22, 1.9, 16, sx * 0.025, 1.03, 0, { th0: sx > 0 ? 0 : Math.PI, thL: Math.PI }); K.box(white, 0.02, 1.9, 0.4, sx * 0.025, 1.03, 0); }
    K.cyl(white, 0.24, 0.24, 0.06, 16, 0, 2.0, 0);
    K.cyl(white, 0.03, 0.12, 0.15, 12, 0, 2.1, 0);
    K.cyl(white, 0.3, 0.32, 0.2, 16, 0, 0.18, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 長虹橋（花蓮豐濱，秀姑巒溪出海口）
  // 1968 年完工的紅色拱橋，跨過秀姑巒溪口，是東海岸的代表風景；新長虹橋通車後改為步行橋。
  LM.changhong = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), HL = S.hu - 0.3;
    const red = c.stdMat(0.78, 0.16, 0.12, { roughness: 0.5, metalness: 0.2 }, [0.22, 0.04, 0.03]);
    const conc = c.stdMat(0.72, 0.72, 0.7, { roughness: 0.85 }, [0.12, 0.12, 0.11]);
    const D = Math.max(gh(-HL, 0), gh(HL, 0), 0) + 0.35 + (S.dd || 0), A = S.archH || 2.6;
    K.box(conc, HL * 2, 0.16, 0.95, 0, D - 0.08, 0);
    for (const sz of [-1, 1]) { K.box(red, HL * 2, 0.08, 0.05, 0, D + 0.05, sz * 0.46); K.box(red, HL * 2, 0.14, 0.12, 0, D - 0.2, sz * 0.44); }
    const arch = (t, sz) => V3(L(-HL, HL, t), D + A * Math.sin(Math.PI * t) - 0.25 * (1 - Math.sin(Math.PI * t)), sz * 0.5);
    const N = 30;
    for (const sz of [-1, 1]) {
      for (let i = 0; i < N; i++) K.rod(red, arch(i / N, sz), arch((i + 1) / N, sz), 0.11);
      for (let i = 2; i < N - 1; i += 2) { const p = arch(i / N, sz); if (p.y > D + 0.15) K.rod(red, p, V3(p.x, D, p.z), 0.025); }
    }
    for (let i = 3; i < N - 2; i += 3) { const a = arch(i / N, -1), b = arch(i / N, 1); if (a.y > D + 1.0) K.rod(red, a, b, 0.05); }   // 拱頂的橫撐
    for (const sx of [-1, 1]) K.box(conc, 0.8, D + 2, 1.3, sx * (HL + 0.1), D / 2 - 1, 0);             // 橋台
    K.done();
  };

  // ---------------------------------------------------------------- 鳳林菸樓（花蓮鳳林）
  // 日治時期起鳳林大量種菸草，留下許多烤菸用的菸樓：兩層樓高的土埆／磚造樓身、黑瓦人字頂，屋脊上再疊一座通風的「越屋頂」。
  LM.tobacco = (c, S) => {
    const K = Kit(c);
    const ww = winTex('e_tobacco', { nx: 2, ny: 2, frame: '#e4dccb', glass: ['#e4dccb', '#4a3a2c', '#e4dccb'], gx: 0.6, gy: 0.5, lit: 0.2, seed: 13 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.9, map: ww.map, emissiveMap: ww.emis }, LIT);
    const wood = c.stdMat(0.4, 0.29, 0.2, { roughness: 0.9 }, [0.08, 0.05, 0.03]);
    const tile = c.stdMat(0.26, 0.27, 0.29, { roughness: 0.6, map: tileTex() }, [0.03, 0.03, 0.04]);
    const base = c.stdMat(0.5, 0.48, 0.45, { roughness: 0.9 });
    for (const W of S.houses) {
      const b = obb(S, W), rot = b.hv > b.hu, a = (rot ? b.hv : b.hu) - 0.05, d = (rot ? b.hu : b.hv) - 0.05, H = 0.8;
      K.at(b.x, 0, b.z, b.ry + (rot ? Math.PI / 2 : 0));
      K.box(base, a * 2 + 0.06, 0.08, d * 2 + 0.06, 0, 0.04, 0);
      K.box(wall, a * 2, H * 0.55, d * 2, 0, H * 0.275, 0, { cell: [a, H * 0.55 / 2] });
      K.box(wood, a * 2, H * 0.45, d * 2, 0, H * 0.775, 0);
      K.gable(tile, wood, { hu: a, hv: d + 0.12, h: d * 0.55, y: H, over: 0.1, p: 1, cell: 0.1, ns: 2 });
      const vy = H + d * 0.55 - 0.02;                                             // 越屋頂
      K.box(wood, a * 1.1, 0.14, d * 0.5, 0, vy + 0.07, 0);
      K.gable(tile, wood, { hu: a * 0.55, hv: d * 0.42, h: d * 0.25, y: vy + 0.14, over: 0.06, p: 1, cell: 0.1, ns: 2 });
    }
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 北回歸線標誌（花蓮瑞穗舞鶴台地）
  // 白色的「八爪」日晷造型：八道弧形的白色肋從圓形基座升起，在中央上方會合，中間立著晷針。
  LM.ruisui = (c, S) => {
    const K = Kit(c);
    const white = c.stdMat(0.96, 0.96, 0.94, { roughness: 0.45 }, [0.5, 0.5, 0.48]);
    const stone = c.stdMat(0.66, 0.64, 0.6, { roughness: 0.9 }, [0.12, 0.12, 0.1]);
    const dark = c.stdMat(0.18, 0.18, 0.2, { roughness: 0.5 });
    const R = 1.15, H = 1.9, N = 8;
    K.cyl(stone, R + 0.35, R + 0.4, 0.12, 32, 0, 0.06, 0);
    K.cyl(white, R + 0.05, R + 0.05, 0.06, 32, 0, 0.15, 0);
    K.box(dark, (R + 0.4) * 2, 0.01, 0.05, 0, 0.125, 0);                                     // 北回歸線
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, P = [];
      for (let k = 0; k <= 16; k++) { const t = k / 16, r = R * Math.cos(t * Math.PI / 2 * 0.92), y = 0.15 + H * Math.sin(t * Math.PI / 2); P.push(V3(Math.sin(a) * r, y, Math.cos(a) * r)); }
      for (let k = 0; k < 16; k++) K.rod(white, P[k], P[k + 1], 0.07 - k * 0.002);
    }
    K.cyl(white, 0.12, 0.12, 0.05, 16, 0, H + 0.15, 0);
    K.lathe(white, [[0.02, 0], [0.06, 0.04], [0.06, 1.8], [0.001, 2.0]], 10, 0, 0.15, 0);          // 晷針
    K.add(white, new T.TorusGeometry(R * 0.75, 0.035, 6, 32), 0, 1.1, 0, { rx: Math.PI / 2 });
    // 旁邊兩道白色的解說牆（資料裡是深灰色方塊）
    for (const W of S.walls || []) { const b = obb(S, W); K.at(b.x, 0, b.z, b.ry); K.box(white, b.hu * 2, 0.45, b.hv * 2, 0, 0.225, 0); K.box(stone, b.hu * 2 + 0.06, 0.04, b.hv * 2 + 0.06, 0, 0.47, 0); }
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 七星潭石雕（花蓮新城）
  // 七星潭海岸步道旁散落著歷屆國際石雕藝術季留下的大理石雕塑。
  LM.qxtstone = (c, S) => {
    const K = Kit(c), r = rng(61), gh = S.gh || (() => 0);
    const mats = [c.stdMat(0.92, 0.92, 0.9, { roughness: 0.4 }, [0.25, 0.25, 0.24]), c.stdMat(0.55, 0.56, 0.58, { roughness: 0.5 }, [0.12, 0.12, 0.13]), c.stdMat(0.3, 0.32, 0.34, { roughness: 0.4, metalness: 0.1 }, [0.06, 0.06, 0.07]), c.stdMat(0.82, 0.74, 0.62, { roughness: 0.6 }, [0.2, 0.17, 0.12])];
    const pad = c.stdMat(0.7, 0.68, 0.64, { roughness: 0.9 });
    S.pts.forEach(([wx, wz], i) => {
      const p = toLoc(S, wx, wz), y = gh(p[0], p[1]), m = mats[i % 4], kind = i % 5, s = 1.8 + r() * 1.0;
      K.at(p[0], y, p[1], r() * 6);
      K.box(pad, 0.5 * s, 0.05, 0.5 * s, 0, 0.025, 0);
      if (kind === 0) { K.add(m, new T.TorusGeometry(0.18 * s, 0.07 * s, 8, 20), 0, 0.3 * s, 0); K.box(m, 0.2 * s, 0.1, 0.12 * s, 0, 0.08, 0); }
      else if (kind === 1) { for (let k = 0; k < 3; k++) K.add(m, rockGeo(i * 3 + k, 1, 0.15), 0, 0.12 * s + k * 0.17 * s, 0, { sx: 0.18 * s * (1 - k * 0.2), sy: 0.09 * s, sz: 0.14 * s }); }
      else if (kind === 2) { K.box(m, 0.14 * s, 0.55 * s, 0.08 * s, 0, 0.3 * s, 0, { rz: 0.15 }); K.box(m, 0.12 * s, 0.4 * s, 0.07 * s, 0.13 * s, 0.22 * s, 0, { rz: -0.2 }); }
      else if (kind === 3) K.add(m, new T.SphereGeometry(0.2 * s, 14, 10), 0, 0.22 * s, 0, { sy: 1.2 });
      else K.add(m, rockGeo(i, 1, 0.3), 0, 0.2 * s, 0, { sx: 0.3 * s, sy: 0.2 * s, sz: 0.18 * s });
    });
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 幾米廣場（宜蘭車站旁）
  // 宜蘭出身的繪本作家幾米的作品化成裝置：疊得高高的大行李箱、提著皮箱的小男孩與小女孩、路燈。
  LM.jimmy = (c) => {
    const K = Kit(c);
    const cols = [[0.85, 0.25, 0.2], [0.2, 0.45, 0.75], [0.95, 0.75, 0.2], [0.3, 0.6, 0.35], [0.9, 0.55, 0.6], [0.5, 0.35, 0.65]];
    const M = cols.map((q) => c.stdMat(q[0], q[1], q[2], { roughness: 0.6 }, [q[0] * 0.25, q[1] * 0.25, q[2] * 0.25]));
    const dark = c.stdMat(0.2, 0.18, 0.17, { roughness: 0.6 });
    const skin = c.stdMat(0.95, 0.82, 0.7, { roughness: 0.7 });
    const lampG = c.stdMat(1, 0.92, 0.6, { roughness: 0.3 }, [1, 0.85, 0.5]);
    const r = rng(11);
    // 行李箱塔
    let y = 0;
    for (let i = 0; i < 7; i++) {
      const w = 0.55 - i * 0.04, h = 0.16 + r() * 0.06, d = 0.38 - i * 0.025;
      K.box(M[i % M.length], w, h, d, (r() - 0.5) * 0.08, y + h / 2, -1.4 + (r() - 0.5) * 0.08, { ry: (r() - 0.5) * 0.6 });
      K.box(dark, w * 0.3, 0.03, 0.03, 0, y + h + 0.015, -1.4);
      y += h;
    }
    // 兩個小孩：一個往左、一個往右
    for (const [x, z, k] of [[-0.3, 0.6, 1], [0.35, 0.9, 4]]) {
      K.cyl(M[k], 0.06, 0.09, 0.26, 10, x, 0.13, z);
      K.add(skin, new T.SphereGeometry(0.07, 10, 8), x, 0.33, z);
      K.add(dark, new T.SphereGeometry(0.072, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, 0.34, z);
      K.box(M[(k + 2) % 6], 0.14, 0.1, 0.05, x + 0.12, 0.1, z);
    }
    // 路燈與長椅
    for (const z of [-2.4, 1.6]) { K.cyl(dark, 0.02, 0.03, 0.55, 8, 0.5, 0.275, z); K.add(lampG, new T.SphereGeometry(0.06, 8, 6), 0.5, 0.58, z); }
    K.box(M[1], 0.4, 0.04, 0.12, -0.5, 0.1, 1.8); K.box(dark, 0.36, 0.08, 0.02, -0.5, 0.04, 1.8);
    // 一個巨大的、打開的行李箱
    K.box(M[0], 0.7, 0.08, 0.5, 0.1, 0.04, -2.6);
    K.box(M[0], 0.7, 0.5, 0.06, 0.1, 0.29, -2.86, { rx: 0.2 });
    K.done();
  };

  // ---------------------------------------------------------------- 多良車站（臺東太麻里）
  // 號稱「台灣最美車站」：南迴線在山腰上的小站，月台外就是一望無際的太平洋；2006 年停止載客。
  LM.duoliang = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const conc = c.stdMat(0.78, 0.78, 0.76, { roughness: 0.85 }, [0.15, 0.15, 0.14]);
    const blue = c.stdMat(0.25, 0.5, 0.8, { roughness: 0.5 }, [0.08, 0.15, 0.25]);
    const white = c.stdMat(0.95, 0.95, 0.93, { roughness: 0.6 }, [0.3, 0.3, 0.28]);
    const roof = c.stdMat(0.3, 0.42, 0.6, { roughness: 0.5 }, [0.05, 0.07, 0.1]);
    const HL = 2.4, PZ = 0.95, y0 = gh(0, PZ);
    K.box(conc, HL * 2, 0.3, 0.6, 0, y0 - 0.05, PZ);
    for (let i = 0; i <= 8; i++) { const x = L(-HL + 0.1, HL - 0.1, i / 8); K.rod(blue, V3(x, y0 + 0.1, PZ + 0.29), V3(x, y0 + 0.22, PZ + 0.29), 0.012); }
    K.box(blue, HL * 2, 0.025, 0.025, 0, y0 + 0.22, PZ + 0.29);
    K.box(white, 0.6, 0.02, 0.6, 0, y0 + 0.1, PZ);
    // 月台上的候車亭與站名牌
    K.at(-0.8, y0 + 0.1, PZ, 0);
    K.colonnade(white, 0.35, 0.18, 0, 0.3, 1, 1, 0.02);
    K.box(roof, 0.85, 0.04, 0.5, 0, 0.32, 0, { rx: 0.1 });
    K.at(0.9, y0 + 0.1, PZ, 0);
    for (const sx of [-0.18, 0.18]) K.rod(white, V3(sx, 0, 0), V3(sx, 0.3, 0), 0.015);
    K.box(white, 0.5, 0.15, 0.03, 0, 0.3, 0); K.box(blue, 0.5, 0.03, 0.035, 0, 0.25, 0);
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 小野柳（臺東富岡）
  // 海岸上一片片被海水切割的砂岩：豆腐岩、蜂窩岩、蕈狀岩，土黃色的岩層一層層斜斜地伸進海裡。
  LM.xiaoyeliu = (c, S) => {
    const K = Kit(c), r = rng(19), gh = S.gh || (() => 0);
    const sand = S.grey ? [c.stdMat(0.5, 0.5, 0.48, { roughness: 0.95, flatShading: true }), c.stdMat(0.4, 0.4, 0.39, { roughness: 0.95, flatShading: true }), c.stdMat(0.62, 0.6, 0.56, { roughness: 0.95, flatShading: true })] : [c.stdMat(0.72, 0.62, 0.46, { roughness: 0.95, flatShading: true }), c.stdMat(0.62, 0.53, 0.4, { roughness: 0.95, flatShading: true }), c.stdMat(0.55, 0.5, 0.42, { roughness: 0.95, flatShading: true })];
    for (let i = 0; i < 140; i++) {
      const x = L(-S.hu, S.hu, r()), z = L(-S.hv, S.hv, r()), y = Math.max(gh(x, z), -0.15), m = sand[i % 3], k = r();
      if (k < 0.6) {                                                                   // 豆腐岩：方方正正的厚板
        const w = 0.4 + r() * 0.8, d = 0.3 + r() * 0.6, h = 0.08 + r() * 0.15;
        K.box(m, w, h + 0.2, d, x, y + h / 2 - 0.1, z, { ry: 0.5 + (r() - 0.5) * 0.3, rz: (r() - 0.5) * 0.12 });
      } else if (k < 0.85) {                                                           // 蕈狀岩
        const s = 0.15 + r() * 0.15;
        K.cyl(m, s * 0.6, s * 0.8, s * 2, 8, x, y + s, z);
        K.add(sand[(i + 1) % 3], rockGeo(i, 1, 0.25), x, y + s * 2.2, z, { sx: s * 1.6, sy: s * 0.7, sz: s * 1.4 });
      } else K.add(m, rockGeo(i + 50, 1, 0.3), x, y, z, { sx: 0.3 + r() * 0.5, sy: 0.2 + r() * 0.3, sz: 0.3 + r() * 0.4, ry: r() * 3 });
    }
    K.done();
  };

  // ---------------------------------------------------------------- 天祥：天峰塔與祥德寺（太魯閣）
  // 立霧溪畔小山頭上的祥德寺，寺後山頂立著七層八角的天峰塔，是天祥最醒目的地標。
  LM.tianfeng = (c) => {
    const K = Kit(c);
    const white = c.stdMat(0.94, 0.92, 0.86, { roughness: 0.7 }, [0.35, 0.33, 0.28]);
    const eave = c.stdMat(0.62, 0.3, 0.16, { roughness: 0.55 }, [0.18, 0.08, 0.03]);
    const gold = c.stdMat(0.9, 0.7, 0.25, { roughness: 0.35, metalness: 0.5 }, [0.6, 0.45, 0.12]);
    const stone = c.stdMat(0.6, 0.58, 0.54, { roughness: 0.9 }, [0.1, 0.1, 0.09]);
    const dark = c.stdMat(0.2, 0.15, 0.12, { roughness: 0.6 }, [0.5, 0.35, 0.15]);
    K.cyl(stone, 0.75, 0.85, 1.6, 8, 0, -0.65, 0, { flat: true });                       // 臺基（往下多做一截）
    let y = 0.15, r = 0.48;
    for (let f = 0; f < 7; f++) {
      const h = f ? 0.3 : 0.42;
      K.cyl(white, r * 0.92, r, h, 8, 0, y + h / 2, 0, { flat: true });
      for (let k = 0; k < 8; k += 2) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; K.box(dark, 0.1, h * 0.5, 0.02, Math.sin(a) * r * 0.93, y + h * 0.45, Math.cos(a) * r * 0.93, { ry: a }); }
      y += h;
      K.lathe(eave, [[r * 1.45, 0], [r * 1.38, 0.04], [r * 0.95, 0.1], [r * 0.8, 0.12]], 8, 0, y, 0, { flat: true });
      y += 0.1; r *= 0.88;
    }
    K.cyl(gold, 0.02, 0.07, 0.5, 8, 0, y + 0.25, 0);
    for (let i = 0; i < 4; i++) K.add(gold, new T.SphereGeometry(0.05 - i * 0.008, 8, 6), 0, y + 0.1 + i * 0.1, 0);
    K.done();
  };
  LM.xiangde = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.72, 0.7, 0.65, { roughness: 0.85 }, [0.2, 0.18, 0.15]),
      wall: c.stdMat(0.94, 0.92, 0.86, { roughness: 0.7 }, [0.4, 0.37, 0.3]),
      col: c.stdMat(0.66, 0.16, 0.1, { roughness: 0.65 }, [0.45, 0.12, 0.05]),
      beam: c.stdMat(0.16, 0.38, 0.36, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
      tile: c.stdMat(0.92, 0.66, 0.2, { roughness: 0.45, map: tt }, [0.28, 0.18, 0.04]),
      tileD: c.stdMat(0.7, 0.46, 0.12, { side: T.DoubleSide, roughness: 0.5 }, [0.2, 0.12, 0.02]),
      ridge: c.stdMat(0.85, 0.55, 0.15, { roughness: 0.45 }, [0.3, 0.18, 0.03]),
    };
    K.box(m.base, S.hu * 2, 2, S.hv * 2, 0, -0.95, 0);
    K.at(0, 0.05, -S.hv * 0.45, 0);
    hall(K, m, { hu: 1.0, hv: 0.75, y0: 0.12, H: 0.5, nu: 5, nv: 4, r: 0.035, ov: 0.3, gh: 0.35, dbl: true, H2: 0.15 });      // 大雄寶殿
    K.at(0, 0.05, S.hv * 0.55, 0);
    hall(K, m, { hu: 0.85, hv: 0.5, y0: 0.08, H: 0.4, nu: 4, nv: 2, r: 0.03, ov: 0.24, gh: 0.25 });                             // 前殿
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 卑南文化公園的月形石柱（臺東）
  // 卑南遺址最早被記錄的遺跡：一根高約五公尺的板岩石柱，上端缺了一塊，看起來像一彎新月。
  LM.beinan = (c) => {
    const K = Kit(c);
    const slate = c.stdMat(0.42, 0.42, 0.4, { roughness: 0.9, flatShading: true }, [0.06, 0.06, 0.06]);
    const grass = c.stdMat(0.5, 0.62, 0.36, { roughness: 0.95 });
    const sh = new T.Shape();
    sh.moveTo(-0.16, 0); sh.lineTo(0.16, 0); sh.lineTo(0.18, 0.3); sh.lineTo(0.15, 0.5);
    sh.absarc(0.0, 0.5, 0.15, 0, Math.PI * 0.95, false); sh.lineTo(-0.2, 0.42); sh.lineTo(-0.18, 0.25); sh.lineTo(-0.16, 0);
    const hole = new T.Path(); hole.absarc(0.02, 0.5, 0.08, 0, Math.PI * 2, true); sh.holes.push(hole);
    K.add(slate, new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), 0, 0, -0.025, { flat: true });
    K.cyl(grass, 0.6, 0.65, 0.04, 20, 0, 0.02, 0);
    K.cyl(slate, 0.3, 0.32, 0.06, 12, 0, 0.03, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 鐵花村音樂聚落（臺東）
  // 舊台東火車站旁的音樂聚落：草地上空拉滿一串串熱氣球造型的彩色燈籠，晚上亮起來最漂亮。
  LM.tiehua = (c) => {
    const K = Kit(c), r = rng(91);
    const pole = c.stdMat(0.3, 0.28, 0.25, { roughness: 0.8 });
    const wire = c.stdMat(0.2, 0.2, 0.2, { roughness: 0.8 });
    const cols = [[1, 0.45, 0.3], [1, 0.82, 0.3], [0.45, 0.75, 1], [0.6, 0.95, 0.5], [1, 0.55, 0.8]];
    const M = cols.map((q) => c.stdMat(q[0], q[1], q[2], { roughness: 0.5, transparent: true, opacity: 0.92 }, [q[0] * 0.9, q[1] * 0.9, q[2] * 0.9]));
    const stage = c.stdMat(0.45, 0.32, 0.22, { roughness: 0.8 }, [0.1, 0.06, 0.03]);
    const P = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) P.push(V3(-3 + i * 2, 0, -2 + j * 2));
    for (const p of P) K.rod(pole, p, V3(p.x, 0.75, p.z), 0.025);
    const lanterns = (a, b) => { K.rod(wire, a, b, 0.005); for (let t = 0.1; t < 0.95; t += 0.16) { const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 0.12 + 0.08; K.lathe(M[(r() * 5) | 0], [[0.001, -0.1], [0.05, -0.06], [0.09, 0.02], [0.08, 0.09], [0.001, 0.13]], 8, p.x, p.y, p.z); } };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const a = V3(-3 + i * 2, 0.75, -2 + j * 2);
      if (i < 3) lanterns(a, V3(-1 + i * 2, 0.75, -2 + j * 2));
      if (j < 2) lanterns(a, V3(-3 + i * 2, 0.75, j * 2));
    }
    K.box(stage, 2, 0.12, 1, 0, 0.06, -3);                                                   // 小舞台
    K.box(stage, 2.1, 0.05, 1.1, 0, 0.7, -3); for (const sx of [-1, 1]) K.rod(pole, V3(sx, 0.12, -3.45), V3(sx, 0.7, -3.45), 0.03);
    K.done();
  };

  // ---------------------------------------------------------------- 海濱公園的漂流木地標（臺東）
  // 臺東海濱公園面海的大型地景裝置（風格化）：用漂流木與鋼架交織成一座拱形的大棚。
  LM.haibin = (c) => {
    const K = Kit(c), r = rng(33);
    const woods = [c.stdMat(0.62, 0.5, 0.38, { roughness: 0.95 }), c.stdMat(0.72, 0.62, 0.5, { roughness: 0.95 }), c.stdMat(0.5, 0.4, 0.3, { roughness: 0.95 })];
    const steel = c.stdMat(0.35, 0.36, 0.38, { roughness: 0.5, metalness: 0.4 });
    const R = 2.4, H = 1.6, N = 9;
    for (let i = 0; i < N; i++) {                                                                 // 一道道拱肋
      const z = L(-2, 2, i / (N - 1)), sc = 1 - Math.abs(z) * 0.12, P = [];
      for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI; P.push(V3(-Math.cos(a) * R * sc, Math.sin(a) * H * sc, z)); }
      for (let k = 0; k < 14; k++) K.rod(steel, P[k], P[k + 1], 0.025);
      for (let k = 0; k < 14; k++) { const a = P[k], b = P[k + 1], m = a.clone().lerp(b, 0.5), len = a.distanceTo(b) * (1.4 + r()), ang = Math.atan2(b.y - a.y, b.x - a.x); K.cyl(woods[(i + k) % 3], 0.05, 0.06, len, 6, m.x, m.y + 0.04, m.z + (r() - 0.5) * 0.2, { rz: ang - Math.PI / 2, ry: (r() - 0.5) * 0.5 }); }
    }
    for (let i = 0; i < 18; i++) { const x = (r() - 0.5) * 5, z = (r() - 0.5) * 5; K.cyl(woods[i % 3], 0.06, 0.08, 0.8 + r(), 6, x, 0.07, z, { rz: Math.PI / 2, ry: r() * 3 }); }   // 散在地上的漂流木
    K.done();
  };

  // ---------------------------------------------------------------- 烏石港遊客中心（宜蘭頭城）
  // 港邊的遊客中心（風格化）：幾個方盒子錯位堆疊，頂上是看海與龜山島的觀景台。
  LM.wushi = (c, S) => {
    const K = Kit(c), hu = S.hu, hv = S.hv;
    const gw = winTex('e_wushi', { nx: 10, ny: 2, frame: '#e9eaea', glass: ['#5d7f92', '#6c8ea0', '#4f7083'], gx: 0.1, gy: 0.25, lit: 0.5, seed: 77 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.3, metalness: 0.2, map: gw.map, emissiveMap: gw.emis }, LIT);
    const white = c.stdMat(0.94, 0.94, 0.92, { roughness: 0.6 }, [0.3, 0.3, 0.29]);
    const rail = c.stdMat(0.4, 0.42, 0.45, { roughness: 0.5, metalness: 0.4 });
    K.box(white, hu * 2, 0.08, hv * 2, 0, 0.04, 0);
    K.box(glass, hu * 1.8, 0.7, hv * 1.7, 0, 0.43, 0, { cell: [1.2, 0.7] });
    K.box(white, hu * 1.9, 0.08, hv * 1.8, 0, 0.82, 0);
    K.box(glass, hu * 1.4, 0.65, hv * 1.3, 0.25, 1.18, 0.6, { ry: 0.12, cell: [1.2, 0.65] });
    K.box(white, hu * 1.5, 0.08, hv * 1.4, 0.25, 1.54, 0.6, { ry: 0.12 });
    K.box(glass, hu * 1.0, 0.6, hv * 0.9, -0.2, 1.88, -0.5, { ry: -0.1, cell: [1.2, 0.6] });
    K.box(white, hu * 1.1, 0.06, hv * 1.0, -0.2, 2.21, -0.5, { ry: -0.1 });
    K.at(-0.2, 2.24, -0.5, -0.1);
    K.ring(rail, hu * 0.53, hv * 0.48, 0, 0.12, 0.015);
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 東大門夜市（花蓮，風格化）
  // 舊鐵道旁的大型夜市：入口一座亮燈的大招牌門，裡面是一排排紅白帆布攤位，上空拉著燈串。
  LM.dongdamen = (c, S) => {
    const K = Kit(c), hu = S.hu - 0.3, hv = S.hv - 0.3, r = rng(5);
    const red = c.stdMat(0.82, 0.18, 0.14, { roughness: 0.6 }, [0.5, 0.08, 0.05]);
    const white = c.stdMat(0.95, 0.94, 0.9, { roughness: 0.6 }, [0.5, 0.48, 0.42]);
    const yel = c.stdMat(1, 0.8, 0.25, { roughness: 0.5 }, [0.9, 0.6, 0.15]);
    const pole = c.stdMat(0.25, 0.25, 0.27, { roughness: 0.6 });
    const bulb = c.stdMat(1, 0.85, 0.5, { roughness: 0.4 }, [1, 0.8, 0.4]);
    const cols = [red, white, yel, c.stdMat(0.2, 0.5, 0.75, { roughness: 0.6 }, [0.05, 0.15, 0.3])];
    // 一排排攤位
    for (let row = 0; row < 4; row++) {
      const z = L(-hv + 0.5, hv - 1.2, row / 3);
      for (let x = -hu + 0.3; x < hu - 0.3; x += 0.42) {
        const m = cols[(r() * 4) | 0];
        K.box(white, 0.38, 0.22, 0.32, x, 0.11, z);
        K.box(m, 0.42, 0.03, 0.42, x, 0.27, z + 0.04, { rx: -0.12 });
        K.rod(pole, V3(x - 0.18, 0, z + 0.22), V3(x - 0.18, 0.27, z + 0.22), 0.01);
      }
      for (let k = 0; k < 6; k++) { const x0 = L(-hu, hu, k / 6), x1 = L(-hu, hu, (k + 1) / 6), zz = z + 0.5; for (let t = 0; t < 1; t += 0.2) K.add(bulb, new T.SphereGeometry(0.025, 6, 4), L(x0, x1, t), 0.42 - Math.sin(t * Math.PI) * 0.06, zz); }
    }
    // 入口大招牌門
    K.at(0, 0, hv, 0);
    for (const sx of [-1, 1]) K.box(red, 0.14, 0.75, 0.14, sx * 0.9, 0.375, 0);
    K.box(red, 2.1, 0.32, 0.14, 0, 0.88, 0);
    K.box(yel, 1.8, 0.2, 0.16, 0, 0.88, 0);
    K.box(white, 2.2, 0.04, 0.18, 0, 1.06, 0);
    K.at(0, 0, 0, 0);
    K.done();
  };

  SITES.push(
    { region: 'east', key: 'sanxiantai', name: '三仙台', x: 129.8, z: 6373.1, angle: 0.2477, hu: 17.5, hv: 0.6, zone: [129.8, 6373.1, 1, 1], skip: [] },
    { region: 'east', key: 'taroko', name: '太魯閣牌樓', x: 2259.1, z: -5036.69, angle: 0.877, hu: 1.1, hv: 0.4, dy: -1.9, skip: [] },
    { region: 'east', key: 'lanyang', name: '蘭陽博物館', x: 4410.45, z: -12924.3, angle: 0, hu: 7.3, hv: 5, skip: [[4414.09, -12926.64]] },
    { region: 'east', key: 'nfa', name: '南方澳跨港大橋', x: 4784.8, z: -9794.47, angle: 0.114, hu: 6.4, hv: 0.8, hs: 5.9, zone: [4784.8, -9794.47, 1, 1], skip: [] },
    { region: 'east', key: 'jingsi', name: '花蓮靜思堂', x: 1949.45, z: -3256.59, angle: -0.758, hu: 6.5, hv: 4, skip: [[1957.22, -3254.69]] },
    { region: 'east', key: 'dongshan', name: '冬山車站', x: 3996.85, z: -10357.2, angle: -0.833, hu: 8.9, hv: 1.3, skip: [[3990.77, -10364.63]] },
    { region: 'east', key: 'nantian', name: '南方澳南天宮', x: 4737.6, z: -9748.9, angle: 0.115, hu: 2.3, hv: 4.4, skip: [[4739.39, -9751.58], [4739.8, -9746.93], [4737.36, -9746.36], [4739.25, -9753.28], [4736.65, -9751.49], [4739.56, -9747.65], [4737.01, -9750.13], [4739.68, -9748.37], [4739.42, -9750.43], [4740.19, -9745.75], [4738.54, -9745.67]] },
    { region: 'east', key: 'ldlight', name: '綠島燈塔', x: 676.02, z: 11316.97, angle: 0, hu: 0.7, hv: 0.7, skip: [[675.74, 11316.91], [675.6, 11315.74]] },
    { region: 'east', key: 'changchun', name: '長春祠', x: 2076.04, z: -5091.82, angle: 0, hu: 0.7, hv: 0.6, pad: 1.0, dy: -1.6, base: 0.5, fallZ: -3.0, fallY: -1.4, skip: [[2076.75, -5092.12]] },
    { region: 'east', key: 'diudiudang', name: '丟丟噹森林', x: 3639.18, z: -11661.25, angle: -0.327, hu: 3.3, hv: 2.6, skip: [[3642.41, -11661.55], [3637.1, -11659.72]] },
    { region: 'east', key: 'shezhi', name: '宜蘭設治紀念館', x: 3562.81, z: -11669.16, angle: -0.519, hu: 1.6, hv: 1.5, skip: [[3563.78, -11669.46]] },
    { region: 'east', key: 'qingxiu', name: '吉安慶修院', x: 1678.6, z: -3025.9, angle: -0.418, hu: 1.6, hv: 1.6, skip: [[1679.59, -3025.72], [1676.84, -3023.17], [1677.7, -3027.3], [1679.7, -3028.21], [1681.26, -3026.64]] },
    { region: 'east', key: 'tianhou', name: '臺東天后宮', x: -2498.25, z: 10424.4, angle: 0.75, hu: 2.0, hv: 2.8, skip: [[-2498.08, 10426.01]] },
    { region: 'east', key: 'wenchang', name: '傳藝中心文昌祠', x: 4323.01, z: -10888.56, angle: 0.756, hu: 1.35, hv: 0.6, rows: [
      [0.72, [4322.7,-10897.5,4322.5,-10897.5,4322.7,-10896.1,4322.7,-10895.9,4322.9,-10894.6,4323.8,-10894.7,4323.8,-10894.6,4323.9,-10894.4,4323.3,-10894.3,4323.3,-10894.2,4323.1,-10894.1,4323.4,-10892.3,4323.8,-10891.8,4324.5,-10891.1,4325,-10890.6,4325.5,-10891.1,4325.6,-10891.1,4325.7,-10891,4325.3,-10890.6,4325.5,-10890.1,4326.9,-10888.7,4327.6,-10889.3,4327.3,-10890,4327.1,-10890.2,4327.5,-10891.1,4327.1,-10891.4,4327.2,-10891.6,4326.3,-10892.2,4326.6,-10892.6,4326.2,-10892.9,4325.8,-10892.6,4325.6,-10892.7,4325.6,-10892.9,4325.4,-10893.6,4325.9,-10893.8,4325.5,-10894.8,4325.1,-10894.8,4325,-10895.1,4325.6,-10895.1,4325.3,-10896.1,4325.1,-10896.2,4325.1,-10896.4,4325.5,-10896.5,4325.2,-10897.9]],
      [0.72, [4323.9,-10883.3,4325.1,-10882.5,4325.1,-10882.6,4325.7,-10882.1,4326,-10882.5,4325.9,-10882.6,4326.2,-10883,4326.6,-10882.7,4327.3,-10883.8,4328.1,-10884.8,4327.1,-10885.6,4326.9,-10885.3,4326.4,-10885.6,4326.7,-10885.9,4326.9,-10885.8,4327.2,-10886.2,4326.2,-10887,4326.4,-10887.3,4326,-10887.5,4325.3,-10887.9,4325,-10887.6,4324.3,-10888,4323.3,-10886.7,4323.4,-10886.5,4323.2,-10886.3,4322.9,-10886.4,4321.9,-10884.8,4322.3,-10884.5,4322.5,-10884.4,4322.6,-10884.2,4323.3,-10883.8]],
      [0.66, [4321.4,-10891.5,4321.3,-10891.4,4321.1,-10891.6,4320.8,-10891.5,4321.1,-10890.9,4321.3,-10890.3,4321.7,-10890.5,4322,-10890.1,4321.5,-10889.8,4321.7,-10889.5,4322.1,-10889.7,4322.4,-10889.4,4323.1,-10890.2,4322.6,-10890.6,4322.3,-10890.3,4322.2,-10890.5,4322.1,-10890.8,4322.4,-10890.9,4322.1,-10891.7]],
      [0.66, [4320.2,-10889.4,4319.6,-10889.1,4319.9,-10888.3,4320.4,-10888.2,4320.6,-10888.2,4321.8,-10888.9,4321.4,-10889.7,4320.9,-10889.5,4321,-10889.2,4320.4,-10889]],
      [0.66, [4322.3,-10887.3,4321.7,-10888,4320.5,-10886.9,4321.1,-10886.2]],
    ], skip: [[4323.6, -10889.77], [4322.66, -10897.49], [4323.91, -10883.25], [4321.43, -10891.47], [4320.16, -10889.35], [4322.34, -10887.25]] },
    { region: 'east', key: 'balloons', name: '鹿野高台熱氣球', x: -2859.5, z: 8703.1, angle: 0, hu: 0.5, hv: 0.5, zone: [-2859.5, 8703.1, 0.2, 0.2], skip: [] },
    { region: 'east', key: 'jvillage', name: '花蓮將軍府', x: 2172.86, z: -3100.6, angle: 0, hu: 3.6, hv: 3.0, houses: [
      [0.3, 0.3, [2174.2,-3100.7,2174.2,-3100.7,2173.9,-3099.8,2174.4,-3099.6,2174.4,-3099.5,2175.6,-3099.1,2175.6,-3099.2,2176.2,-3099,2176.4,-3099.8,2176.5,-3099.9,2176.2,-3100,2175.4,-3100.3,2174.7,-3100.5,2174.5,-3100.6,2174.6,-3100.7,2174.3,-3100.8]],
      [0.3, 0.3, [2173.1,-3101.6,2173.1,-3101.5,2173.1,-3101.5,2172.9,-3101.6,2172.8,-3101.6,2171.8,-3102,2171.5,-3101.1,2171.8,-3101,2171.7,-3100.8,2173.1,-3100.3,2173.1,-3100.5,2173.4,-3100.4,2173.6,-3101,2173.8,-3100.9,2173.9,-3101.3]],
      [0.3, 0.3, [2170.2,-3102.4,2169.9,-3102.5,2169.6,-3101.7,2169.9,-3101.5,2170.6,-3101.3,2170.7,-3101.3,2171.1,-3102.2,2170.6,-3102.4,2170.5,-3102.4,2170.3,-3102.5]],
      [0.3, 0.3, [2172.8,-3099.1,2172.3,-3099.3,2172,-3098.5,2172.4,-3098.3,2172.9,-3098.2,2173.2,-3098.8,2172.8,-3098.9]],
      [0.3, 0.3, [2171.3,-3098.7,2172,-3098.5,2172.3,-3099.3,2171.7,-3099.4,2171.7,-3099.3,2171.3,-3099.5,2171.2,-3099.1,2171.1,-3098.8]],
      [0.3, 0.3, [2170.6,-3099.8,2170,-3100,2169.8,-3099.2,2170.7,-3098.9,2170.8,-3099.3,2170.9,-3099.6,2170.6,-3099.7]],
      [0.3, 0.3, [2175.3,-3101.9,2174.7,-3102.1,2174.3,-3100.9,2174.9,-3100.8]],
      [0.3, 0.3, [2172.3,-3103.7,2171.9,-3103.8,2171.6,-3102.9,2172.1,-3102.8,2172.2,-3103,2172.1,-3103.1,2172.2,-3103.3]]], skip: [[2174.22, -3100.66], [2173.13, -3101.63], [2170.22, -3102.36], [2172.84, -3099.07], [2171.31, -3098.71], [2170.61, -3099.83], [2175.3, -3101.94], [2172.35, -3103.66]] },
    { region: 'east', key: 'jvillage', name: '松園別館', white: true, x: 2196.84, z: -3126.0, angle: 0, hu: 2.6, hv: 2.6, houses: [
      [0.62, 0.42, [2198.2,-3125,2198,-3125.3,2198.2,-3125.4,2198.4,-3125.5,2198.4,-3125.5,2199.2,-3125.9,2199.1,-3125.9,2198.7,-3126.8,2197.9,-3126.4,2198.3,-3125.8,2198.1,-3125.7,2197.8,-3125.6,2197.7,-3126,2196.2,-3125.2,2196,-3125.6,2197.1,-3126.2,2197.1,-3126.3,2196.8,-3126.8,2195.5,-3126.1,2194.8,-3125.7,2195.1,-3125.1,2195.7,-3125.5,2195.9,-3125.1,2195.4,-3124.8,2195.2,-3125.1,2194.9,-3125,2195.1,-3124.6,2194.9,-3124.5,2195.4,-3123.5,2196.4,-3124,2196.4,-3123.9,2196.8,-3124.2,2196.8,-3124.2]],
      [0.3, 0.26, [2194.8,-3125.7,2195.1,-3125.1,2195.7,-3125.5,2196,-3125.6,2197.1,-3126.2,2197.1,-3126.3,2196.8,-3126.8,2195.5,-3126.1]],
      [0.3, 0.26, [2196.7,-3128.6,2197.2,-3127.7,2197.9,-3128.1,2197.4,-3129]]], skip: [[2198.2, -3124.98], [2194.78, -3125.67], [2196.68, -3128.56]] },
    { region: 'east', key: 'redlight', name: '花蓮港紅燈塔', x: 2324.1, z: -2981.46, angle: 0, hu: 0.6, hv: 0.6, skip: [[2323.91, -2979.73]] },
    { region: 'east', key: 'ldcf', name: '羅東文化工場', x: 3717.4, z: -10746.2, angle: -1.177, hu: 4.9, hv: 3.5, skip: [[3719.37, -10750.3]] },
    { region: 'east', key: 'logpond', name: '羅東林業文化園區貯木池', x: 3807.7, z: -10882.5, angle: 0, hu: 11, hv: 15.5, pad: 0.6, station: [3795.29, -10883.3], pond: [3817.5,-10867.6,3817.6,-10872.9,3817.1,-10874.6,3816.2,-10874.8,3815.6,-10876.1,3817.4,-10880.2,3817.2,-10881.3,3817.6,-10882.7,3817.1,-10884.3,3817.5,-10885.8,3817.0,-10887.5,3817.6,-10888.6,3817.7,-10889.6,3818.0,-10890.3,3817.9,-10891.0,3818.5,-10893.2,3818.0,-10895.5,3817.1,-10896.3,3816.3,-10897.5,3797.8,-10896.1,3797.0,-10894.7,3797.7,-10893.7,3797.3,-10891.9,3797.9,-10889.1,3798.7,-10888.7,3802.7,-10869.9,3804.0,-10869.1,3806.0,-10868.6], skip: [] },
    { region: 'east', key: 'gvillage', name: '花蓮文化創意產業園區', style: 'white', x: 2087.0, z: -3058.5, angle: 0, hu: 7, hv: 7, houses: [
      [0.75, [2081,-3065.6,2079.6,-3064.6,2083,-3060,2084.5,-3061]],
      [0.75, [2087.3,-3057.2,2084.5,-3061,2083,-3060,2085.8,-3056.1]],
      [0.55, [2089.6,-3054,2087.3,-3057.2,2085.8,-3056.1,2088.1,-3053]],
      [0.55, [2088.4,-3065.7,2085.2,-3063.3,2086.2,-3062,2089.4,-3064.4]],
      [0.55, [2084.9,-3055,2082.7,-3053.4,2083.7,-3051.9,2085.9,-3053.4]],
      [0.55, [2092.1,-3061.8,2089.9,-3060.4,2090.5,-3059.4,2092.8,-3060.8]],
      [0.55, [2089.4,-3060.2,2087.2,-3058.8,2087.8,-3057.8,2090.1,-3059.2]],
      [0.55, [2093.3,-3060.1,2091.1,-3058.8,2091.7,-3057.8,2093.9,-3059.1]],
      [0.55, [2090.7,-3058.6,2088.5,-3057.2,2089.1,-3056.2,2091.3,-3057.6]],
      [0.55, [2092.6,-3057,2091.2,-3056.2,2091.8,-3055.2,2093.2,-3056.1]]], skip: [[2081.04, -3065.64], [2087.25, -3057.15], [2089.55, -3054.04], [2088.36, -3065.7], [2084.95, -3054.97], [2092.13, -3061.82], [2089.44, -3060.18], [2093.29, -3060.14], [2090.72, -3058.57], [2092.62, -3057.01]] },
    { region: 'east', key: 'gvillage', name: '宜蘭酒廠', style: 'brick', x: 3553.0, z: -11687.5, angle: 0, hu: 7, hv: 7, houses: [
      [0.75, [3543.9,-11685.4,3549.8,-11685.7,3549.6,-11689.3,3543.7,-11688.9]],
      [0.75, [3560.3,-11693.7,3558.7,-11693.6,3558.7,-11694.1,3559.1,-11694.1,3559.1,-11695.2,3557.8,-11695.1,3557.8,-11694.2,3556.7,-11694.1,3556.8,-11692.8,3555.6,-11692.7,3555.6,-11693.2,3552.7,-11693.1,3552.7,-11692.7,3555.3,-11692.8,3555.3,-11692.6,3552.8,-11692.5,3552.8,-11690.7,3556.8,-11690.9,3556.8,-11692.1,3557.2,-11692.2,3557.2,-11691.2,3560.4,-11691.4,3560.3,-11692.6,3557.8,-11692.5,3557.9,-11691.6,3557.5,-11691.5,3557.5,-11693.3,3557.8,-11693.3,3557.8,-11692.8,3560.3,-11692.9]],
      [0.75, [3557,-11685,3559.4,-11685,3559.3,-11685.7,3555,-11685.5,3555.2,-11681.5,3559.8,-11681.6,3559.7,-11683.3,3557.1,-11683.2]],
      [0.55, [3551.9,-11685.9,3551.7,-11689.5,3550,-11689.4,3550.2,-11685.8]],
      [0.55, [3551.7,-11681.6,3552.9,-11681.8,3552.3,-11685.1,3551.1,-11684.9]],
      [0.55, [3556.9,-11687,3555.4,-11686.9,3555.4,-11687.1,3556.8,-11687.3,3556.8,-11687.9,3553.2,-11687.6,3553.3,-11686.4,3556.9,-11686.6]],
      [0.55, [3551.4,-11691.2,3547.4,-11691.1,3547.4,-11690.5,3551.5,-11690.6]],
      [0.55, [3547.3,-11693.4,3547.3,-11692.8,3551.2,-11693,3551.2,-11693.6]],
      [0.55, [3556.8,-11688.3,3556.7,-11688.9,3552.9,-11688.6,3553,-11688]],
      [0.55, [3554.1,-11681.4,3553.9,-11684.2,3553.3,-11684.2,3553.4,-11681.4]],
      [0.55, [3547.5,-11691.8,3551.2,-11692.1,3551.2,-11692.5,3547.5,-11692.2]],
      [0.55, [3552.7,-11693.7,3556.1,-11693.9,3556,-11694.3,3552.7,-11694.1]],
      [0.55, [3554.2,-11689,3556.6,-11689.1,3556.6,-11689.6,3554.2,-11689.5]]], skip: [[3543.92, -11685.36], [3560.29, -11693.66], [3557.04, -11684.97], [3551.87, -11685.94], [3551.67, -11681.59], [3556.86, -11687.04], [3551.45, -11691.2], [3547.31, -11693.44], [3556.78, -11688.25], [3554.05, -11681.39], [3547.51, -11691.77], [3552.71, -11693.66], [3554.19, -11689.04]] },
    { region: 'east', key: 'jingpu', name: '北回歸線標誌（靜浦）', x: 981.07, z: 2749.32, angle: 0, hu: 0.9, hv: 0.9, skip: [[981.15, 2749.55]] },
    { region: 'east', key: 'tianhou', name: '礁溪協天廟', x: 3762.17, z: -12368.28, angle: 0.233, hu: 1.7, hv: 2.8, skip: [[3762.97, -12365.27], [3764.02, -12369.13]] },
    { region: 'east', key: 'changhong', name: '長虹橋', x: 885.65, z: 2559.9, angle: -2.168, hu: 7.7, hv: 0.6, zone: [885.65, 2559.9, 1, 1], skip: [] },
    { region: 'east', key: 'tobacco', name: '鳳林菸樓', x: 694.1, z: -588.2, angle: 0, hu: 1.2, hv: 1.2, houses: [
      [727.9,-577.9,726.7,-578.3,726.1,-577.2,727.2,-576.5],
      [720.8,-572.2,719.7,-572.5,719.5,-571.4,720.6,-571],
      [675.4,-568.8,674.4,-569.2,674.1,-568.5,675.1,-568.1,675.3,-568.4],
      [695.3,-588.8,693.5,-589.4,693,-587.3,694,-586.9,694.3,-588.3,695,-588],
      [701.1,-615.9,702.5,-615.5,703,-616.6,701.6,-617.1],
      [720,-631.1,720.2,-632.3,719.4,-632.6,719,-631.5],
      [578.3,-489.3,579.4,-488.9,579.9,-490,578.9,-490.4,578.6,-490.1],
      [583,-503.9,581.6,-504.5,581,-502.8,582.4,-502.3]], skip: [[727.85, -577.9], [720.84, -572.22], [675.43, -568.77], [695.3, -588.82], [701.11, -615.91], [719.97, -631.14], [578.27, -489.3], [583.03, -503.93]] },
    { region: 'east', key: 'ruisui', name: '北回歸線標誌（瑞穗）', x: -429.33, z: 2593.56, angle: 0, hu: 1.6, hv: 1.6, walls: [[-431.6, 2594.7, -434.2, 2593.9, -434.3, 2594.2, -431.7, 2595.1], [-429.1, 2591.4, -428.9, 2591.1, -431.1, 2589.4, -431.3, 2589.7]], skip: [[-430.01, 2594.63], [-431.59, 2594.71], [-429.08, 2591.36]] },
    { region: 'east', key: 'qxtstone', name: '七星潭石雕', x: 2317.5, z: -3670, angle: 0, hu: 0.5, hv: 0.5, zone: [2317.5, -3670, 0.3, 0.3], pts: [[2324.16, -3636.19], [2320.08, -3642.5], [2322.67, -3650.48], [2314.58, -3650.06], [2317.2, -3664.14], [2313.71, -3667.55], [2320.87, -3668.64], [2312.99, -3672.15], [2312.86, -3669.97], [2314.02, -3673.2], [2315.72, -3674.63], [2316.68, -3675.41], [2319.37, -3673.08], [2319.34, -3670.61], [2313.3, -3678.75], [2315.85, -3683.73], [2302.75, -3709.46]], skip: [] },
    { region: 'east', key: 'jimmy', name: '幾米廣場', x: 3638.54, z: -11638.83, angle: 0.33, hu: 1.0, hv: 3.4, skip: [] },
    { region: 'east', key: 'duoliang', name: '多良車站', x: -4494.5, z: 13185.4, angle: -1.911, hu: 2.5, hv: 1.0, pad: 1.2, skip: [] },
    { region: 'east', key: 'jvillage', name: '花蓮鐵道文化園區', x: 2144.2, z: -3039.2, angle: 0, hu: 2.5, hv: 2.5, houses: [
      [0.32, 0.3, [2143.7,-3040.3,2143.2,-3040.9,2142.7,-3040.6,2142.2,-3040.3,2144.3,-3037.3,2144.8,-3037.7,2145.3,-3038.1]],
      [0.32, 0.3, [2146.3,-3039,2145.1,-3040.8,2144.6,-3040.5,2144,-3040.1,2144.8,-3038.8,2145.2,-3038.3,2145.7,-3038.8]],
      [0.32, 0.3, [2145.2,-3041.1,2144.8,-3041.7,2143.5,-3040.8,2143.9,-3040.2]],
      [0.32, 0.3, [2145.3,-3037,2144,-3036.1,2144.3,-3035.7,2145.6,-3036.6]]], skip: [[2143.72, -3040.27], [2146.34, -3039.04], [2145.23, -3041.11], [2145.34, -3037.03], [2142.36, -3040.83]] },
    { region: 'east', key: 'xiaoyeliu', name: '小野柳', x: -2036.8, z: 9995, angle: 0, hu: 4, hv: 12, zone: [-2036.8, 9995, 0.3, 0.3], skip: [] },
    { region: 'east', key: 'tianfeng', name: '天峰塔', x: 977.03, z: -5311.89, angle: 0, hu: 0.9, hv: 0.9, skip: [[976.92, -5312.24]] },
    { region: 'east', key: 'xiangde', name: '天祥祥德寺', x: 978.8, z: -5301.5, angle: 0.41, hu: 1.25, hv: 3.4, skip: [[980.8, -5299.8]] },
    { region: 'east', key: 'tianhou', name: '花蓮港天宮', x: 1908.6, z: -3401.6, angle: 1.044, hu: 3.4, hv: 2.6, skip: [[1912.92, -3402.94]] },
    { region: 'east', key: 'gvillage', name: '都蘭新東糖廠', style: 'white', x: -1772.5, z: 9147, angle: 0, hu: 6, hv: 6, houses: [
      [1.6, [-1777.1,9146.1,-1774.5,9148.2,-1773,9146.3,-1775.7,9144.3]],
      [1.4, [-1768.3,9143.1,-1767.6,9144,-1767.8,9144.1,-1768.4,9143.3,-1769.2,9143.8,-1768.4,9144.9,-1764,9141.8,-1764.9,9140.6]],
      [0.5, [-1777.5,9159.4,-1776.6,9158.3,-1780.6,9155.1,-1781.5,9156.1]],
      [1.0, [-1764.9,9147.9,-1763.5,9146.5,-1764,9145.9,-1765,9147,-1766.9,9145,-1767.7,9145.9,-1766.6,9147,-1766.2,9146.6]],
      [1.4, [-1773.4,9138.4,-1774.4,9139.7,-1772.9,9140.9,-1771.9,9139.6]],
      [1.0, [-1774,9141.8,-1775,9140.9,-1776,9142.2,-1774.5,9143.5,-1773.9,9142.8,-1774.5,9142.4]]], skip: [[-1777.14, 9146.15], [-1768.29, 9143.06], [-1777.46, 9159.35], [-1764.93, 9147.9], [-1773.37, 9138.39], [-1773.99, 9141.8]] },
    { region: 'east', key: 'beinan', name: '卑南遺址月形石柱', x: -2882.6, z: 10037.9, angle: 0.3, hu: 0.7, hv: 0.7, skip: [] },
    { region: 'east', key: 'tiehua', name: '鐵花村音樂聚落', x: -2566.6, z: 10465.8, angle: 0, hu: 3.4, hv: 3.6, skip: [] },
    { region: 'east', key: 'haibin', name: '臺東海濱公園地標', x: -2425, z: 10500, angle: 0.7, hu: 2.6, hv: 2.6, skip: [] },
    { region: 'east', key: 'wushi', name: '烏石港遊客中心', x: 4433.08, z: -12930.61, angle: -0.63, hu: 1.0, hv: 3.3, skip: [[4434.41, -12932.84]] },
    { region: 'east', key: 'changhong', name: '東河橋', x: -944.75, z: 8009, angle: 1.312, hu: 11.6, hv: 0.6, archH: 3.2, dd: 0.45, zone: [-944.75, 8009, 1, 1], skip: [] },
    { region: 'east', key: 'dongdamen', name: '東大門夜市', x: 2143.4, z: -3026.8, angle: 0.6, hu: 3.2, hv: 2.8, skip: [] },
    { region: 'east', key: 'xiaoyeliu', name: '石梯坪', grey: true, x: 1157.5, z: 2348, angle: 0, hu: 3.5, hv: 10, zone: [1157.5, 2348, 0.3, 0.3], skip: [] },
    { region: 'east', key: 'jcwtree', name: '金城武樹', x: -1993.34, z: 6663.71, angle: 0, hu: 0.8, hv: 0.8, skip: [] },
  );
})();
