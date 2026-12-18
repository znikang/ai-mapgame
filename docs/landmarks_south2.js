// 地標的細緻造型（south 區，另一批）。用法同 landmarks.js：在 LM 加造型函式、在 SITES 加位置（region 寫 'south'）。
// 工具都從 landmarks.js 的 window.TT_LMKIT 拿；這個檔出錯只會影響這個檔裡的地標。
(() => {
  const T = window.THREE, X = window.TT_LMKIT, LM = window.TT_LM, SITES = window.TT_LM_SITES;
  if (!T || !X || !LM || !SITES) return;
  const { Kit, winTex, tileTex, lineTex, mkTex, rng, chamfer, notch, SQ, face, bbox, LIT, L, V3, hall, temple, brickMats, cupola, block } = X;

  const SS = (z) => z * z * (3 - 2 * z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 世界座標的外框 → 模型座標（以 S.x/S.z 為原點、轉 S.angle）
  const toLocalPts = (S, W) => { const cs = Math.cos(S.angle), sn = Math.sin(S.angle), P = []; for (let i = 0; i < W.length; i += 2) { const dx = W[i] - S.x, dz = W[i + 1] - S.z; P.push([dx * cs - dz * sn, dx * sn + dz * cs]); } return P; };
  const capShape = (P) => new T.ShapeGeometry(new T.Shape(P.map((q) => new T.Vector2(q[0], -q[1])))).rotateX(-Math.PI / 2);
  // 一面牆（在 x-y 平面畫外形、可挖洞），往 +z 擠出 d，再置中：用來做城門洞、拱廊
  const slab = (outer, holes, d) => {
    const sh = new T.Shape(outer.map((q) => new T.Vector2(q[0], q[1])));
    for (const h of holes || []) sh.holes.push(new T.Path(h.map((q) => new T.Vector2(q[0], q[1]))));
    return new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2);
  };
  const archPts = (w, h, n) => { const P = [[-w / 2, 0], [w / 2, 0], [w / 2, h - w / 2]]; for (let i = 1; i < n; i++) { const a = i / n * Math.PI; P.push([Math.cos(a) * w / 2, h - w / 2 + Math.sin(a) * w / 2]); } P.push([-w / 2, h - w / 2]); return P; };
  const flag = (c) => c.stdMat(0.85, 0.1, 0.1, { roughness: 0.6, side: T.DoubleSide }, [0.3, 0.03, 0.03]);

  // ---------------------------------------------------------------- 布袋 高跟鞋教堂
  // 2016 年在布袋海邊蓋的「高跟鞋」：320 片藍色玻璃拼成的一隻高跟鞋，高 17.76 公尺、長 25 公尺、寬 12 公尺。
  // 鞋尖朝南、鞋跟朝北（不確定），底下是一座白色平臺。
  SITES.push({ region: 'south', key: 's2heel', name: '高跟鞋教堂', x: -3601.72, z: -5283.3, angle: Math.PI / 2 - 0.08, hu: 1.35, hv: 0.75, skip: [[-3601.93, -5284.48]], pad: 0.5 });
  LM.s2heel = (c, S) => {
    const K = Kit(c);
    const glass = c.stdMat(0.42, 0.66, 0.9, { roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.82, side: T.DoubleSide, map: lineTex('s2_heel', 10, 6, '#ffffff', '#c7d9ea', 3) }, [0.18, 0.36, 0.6]);
    const frame = c.stdMat(0.9, 0.93, 0.96, { roughness: 0.4, metalness: 0.4 }, [0.4, 0.45, 0.5]);
    const white = c.stdMat(0.93, 0.93, 0.9, { roughness: 0.7 }, [0.2, 0.2, 0.2]);
    // 白色平臺
    K.box(white, 3.2, 0.12, 1.9, 0, 0.0, 0);
    K.box(white, 0.6, 0.06, 0.5, 0, 0.0, 1.1);
    // 鞋身：沿著長度 t（0 = 鞋尖、1 = 鞋跟）每一圈是個橢圓；底線（鞋底）從地面拱上去，頂線從鞋面一路斜升到後跟
    const X0 = -1.3, X1 = 1.22;
    const yb = (t) => 0.06 + 0.86 * SS(clamp((t - 0.4) / 0.42, 0, 1));
    const yt = (t) => t < 0.3 ? 0.06 + 0.62 * Math.sqrt(t / 0.3) : t < 0.8 ? L(0.68, 1.4, SS((t - 0.3) / 0.5)) : L(1.4, 1.86, Math.sqrt((t - 0.8) / 0.2));
    const hw = (t) => (t < 0.3 ? L(0.1, 0.56, Math.sqrt(t / 0.3)) : L(0.56, 0.4, (t - 0.3) / 0.7)) * Math.pow(Math.sin(Math.PI * clamp(t, 0.004, 0.996)), 0.18);
    const ring = (s, t) => { const a = s * Math.PI * 2, b = yb(t), h = Math.max(0.02, yt(t) - b), e = Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.25); const sa = Math.sin(a), ca = Math.cos(a), up = sa > 0 ? Math.pow(sa, 0.45) : -Math.pow(-sa, 0.8); return [L(X0, X1, t), b + h / 2 + up * h / 2 * e, Math.sign(ca) * Math.pow(Math.abs(ca), sa > 0 ? 1.4 : 0.7) * hw(t)]; };
    K.grid(glass, ring, 32, 40, [0, 1, 0], (s, t) => [t * 6, s * 4]);
    // 玻璃之間的白色骨架：沿著鞋身幾條縱向與環向的細桿
    for (let k = 0; k < 8; k++) for (let i = 0; i < 20; i++) { const s = k / 8, p = ring(s, i / 20), q = ring(s, (i + 1) / 20); K.rod(frame, V3(...p), V3(...q), 0.012); }
    for (let i = 2; i < 20; i += 2) for (let k = 0; k < 16; k++) { const t = i / 20, p = ring(k / 16, t), q = ring((k + 1) / 16, t); K.rod(frame, V3(...p), V3(...q), 0.01); }
    // 細跟：鞋跟底下往下收的圓錐柱
    const hx = L(X0, X1, 0.92);
    K.cyl(glass, 0.2, 0.09, yb(0.92) - 0.06, 14, hx, 0.06 + (yb(0.92) - 0.06) / 2, 0);
    K.cyl(frame, 0.1, 0.1, 0.04, 14, hx, 0.08, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 北門 水晶教堂
  // 北門井仔腳附近的白色婚紗教堂：白色鋼骨配透明玻璃，尖尖的人字屋頂，北端一座尖塔，四周是一圈淺水池。
  SITES.push({ region: 'south', key: 's2crystal', name: '水晶教堂', x: -3868.9, z: -4024.95, angle: Math.PI, hu: 0.65, hv: 0.9, skip: [[-3869.51, -4024.12]], pad: 0.6 });
  LM.s2crystal = (c, S) => {
    const K = Kit(c);
    const gw = winTex('s2_crys', { nx: 6, ny: 4, frame: '#f4f6f8', glass: ['#cfe6f0', '#dceef5', '#c4e0ec'], gx: 0.22, gy: 0.16, lit: 0.8, litCols: ['#fff4d8'], seed: 4 });
    const glass = c.stdMat(1.1, 1.1, 1.1, { roughness: 0.25, metalness: 0.0, map: gw.map, emissiveMap: gw.emis }, LIT);
    const white = c.stdMat(1.0, 1.0, 1.0, { roughness: 0.5 }, [0.45, 0.45, 0.47]);
    const roofG = c.stdMat(0.97, 0.98, 1.0, { roughness: 0.3, metalness: 0.05, side: T.DoubleSide, map: lineTex('s2_crr', 8, 6, '#ffffff', '#f2f4f6', 4) }, [0.4, 0.45, 0.5]);
    const water = c.stdMat(0.42, 0.62, 0.72, { roughness: 0.08, metalness: 0.3 }, [0.05, 0.1, 0.14]);
    // 正堂：玻璃牆、白框；屋頂很陡，屋脊順著長邊（z）
    const w = 0.42, d = 0.62, H = 0.62, R = 0.62;
    K.box(white, w * 2 + 0.1, 0.08, d * 2 + 0.1, 0, 0.04, -0.1);
    K.at(0, 0, -0.1, Math.PI / 2);
    K.box(glass, d * 2, H, w * 2, 0, 0.08 + H / 2, 0, { cell: [w * 2 / 3, H] });
    K.colonnade(white, d, w, 0.08, 0.08 + H, 6, 4, 0.02, true);
    K.gable(roofG, glass, { hu: d, hv: w, h: R, y: 0.08 + H, p: 1, over: 0.06, ridge: white, ridgeH: 0.04, ridgeW: 0.05 });
    K.at(0, 0, 0, 0);
    // 北端（+z）：尖塔＋入口門廊
    const tz = 0.62;
    K.box(white, 0.36, 0.95, 0.32, 0, 0.08 + 0.475, tz);
    K.box(glass, 0.28, 0.6, 0.34, 0, 0.42, tz, { cell: [0.14, 0.3] });
    K.box(white, 0.42, 0.06, 0.38, 0, 1.06, tz);
    K.loft(white, SQ, [[1.09, 0.17, 0.15], [1.95, 0.01, 0.01]], { z: tz });
    K.cyl(white, 0.008, 0.008, 0.18, 6, 0, 2.02, tz); K.box(white, 0.09, 0.016, 0.016, 0, 2.05, tz);
    // 南端兩根小尖柱
    for (const sx of [-1, 1]) K.loft(white, SQ, [[0.08, 0.04], [0.9, 0.04], [1.3, 0.005]], { x: sx * 0.44, z: -0.74 });
    K.done();
  };

  // ---------------------------------------------------------------- 恆春古城 城門（南門、東門、西門）
  // 1875 年築的恆春縣城：城門是紅磚與咾咕石砌的厚牆，中間一個圓拱門洞，上面有雉堞和一座紅瓦的城樓（磚牆、拱窗）。
  // 南門在圓環中間、最完整。
  SITES.push({ region: 'south', key: 's2hcgate', name: '恆春古城南門', x: 2510.34, z: 9942.1, angle: -0.356, hu: 1.02, hv: 0.52, skip: [[2511.13, 9942.91]], pad: 0.25 });
  SITES.push({ region: 'south', key: 's2hcgate', name: '恆春古城東門', x: 2565.41, z: 9907.3, angle: Math.PI / 2 - 0.06, hu: 0.85, hv: 0.45, skip: [[2564.96, 9907.51]], pad: 0.2 });
  SITES.push({ region: 'south', key: 's2hcgate', name: '恆春古城西門', x: 2494.6, z: 9890.13, angle: -2.58, hu: 1.0, hv: 0.45, skip: [[2495.8, 9889.89]], pad: 0.2 });
  // 臺南府城的城門：白灰牆的城台，大南門上是紅柱單簷城樓，大東門是重簷城樓；兌悅門沒有城樓
  SITES.push({ region: 'south', key: 's2hcgate', style: 'tn', name: '臺灣府城大南門', x: -3040.1, z: -961.4, angle: -0.05, hu: 1.0, hv: 0.45, skip: [[-3039.13, -961.79]], pad: 0.25 });
  SITES.push({ region: 'south', key: 's2hcgate', style: 'tn', dbl: true, name: '臺灣府城大東門', x: -2898.95, z: -962.75, angle: 1.246, hu: 1.0, hv: 0.42, skip: [[-2899.27, -962.92]], pad: 0.2 });
  SITES.push({ region: 'south', key: 's2hcgate', style: 'zy', name: '兌悅門', x: -3133.69, z: -1113.57, angle: -1.78, hu: 0.72, hv: 0.6, skip: [[-3132.94, -1114.13]], pad: 0.2 });
  // 左營 鳳山縣舊城（1826 年，咾咕石與紅磚砌的城門，沒有城樓）：北門拱辰門、東門鳳儀門、南門啟文門
  SITES.push({ region: 'south', key: 's2hcgate', style: 'zy', gods: true, name: '鳳山縣舊城北門', x: -2152.11, z: 2430.16, angle: 0.15, hu: 0.9, hv: 0.5, skip: [[-2151.73, 2429.65]], pad: 0.2 });
  SITES.push({ region: 'south', key: 's2hcgate', style: 'zy', name: '鳳山縣舊城東門', x: -2148.93, z: 2486.94, angle: -1.83, hu: 0.8, hv: 0.5, skip: [[-2148.14, 2486.21]], pad: 0.2 });
  SITES.push({ region: 'south', key: 's2hcgate', style: 'zy', name: '鳳山縣舊城南門', x: -2188.88, z: 2516.51, angle: 0.21, hu: 0.72, hv: 0.56, skip: [[-2188.26, 2515.85]], pad: 0.2 });
  LM.s2hcgate = (c, S) => {
    const K = Kit(c), hu = S.hu, hv = S.hv;
    const st = S.style || 'hc';
    const brick = st === 'tn' ? c.stdMat(0.92, 0.9, 0.84, { roughness: 0.85, map: lineTex('s2_tnw', 8, 6, '#ffffff', '#e6e1d6', 2) }, [0.3, 0.29, 0.26])
      : st === 'zy' ? c.stdMat(0.72, 0.66, 0.56, { roughness: 0.95, map: lineTex('s2_zyc', 14, 9, '#ffffff', '#b9ad98', 3) }, [0.15, 0.14, 0.12])
      : c.stdMat(0.66, 0.36, 0.27, { roughness: 0.9, map: lineTex('s2_hcb', 16, 10, '#ffffff', '#c9a99c', 2) }, [0.22, 0.1, 0.06]);
    const stone = c.stdMat(0.66, 0.62, 0.54, { roughness: 0.95, map: lineTex('s2_hcs', 10, 4, '#ffffff', '#cfc7b6', 3) }, [0.15, 0.14, 0.12]);
    const dark = c.stdMat(0.12, 0.1, 0.09, { roughness: 0.9 });
    const m = {
      base: stone,
      wall: c.stdMat(0.7, 0.4, 0.3, { roughness: 0.85 }, [0.3, 0.14, 0.08]),
      col: c.stdMat(0.62, 0.16, 0.1, { roughness: 0.65 }, [0.4, 0.1, 0.05]),
      beam: c.stdMat(0.5, 0.16, 0.12, { roughness: 0.6 }, [0.2, 0.06, 0.04]),
      tile: c.stdMat(0.74, 0.33, 0.2, { roughness: 0.6, map: tileTex() }, [0.2, 0.08, 0.04]),
      tileD: c.stdMat(0.55, 0.24, 0.14, { side: T.DoubleSide, roughness: 0.6 }, [0.15, 0.06, 0.03]),
      ridge: c.stdMat(0.7, 0.3, 0.18, { roughness: 0.55 }, [0.2, 0.08, 0.04]),
    };
    const H = 0.62, W = hu * 2, D = hv * 2, aw = 0.42, ah = 0.44;
    // 城台：下半段石砌、上半段紅磚，中間挖一個圓拱門洞（沿 z 穿過去）
    const out = [[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]];
    for (const sx of [-1, 1]) K.box(stone, W / 2 - aw / 2 + 0.03, 0.52, D + 0.06, sx * (aw / 2 + (W / 2 - aw / 2 + 0.03) / 2), -0.04, 0);
    K.add(brick, slab(out, [archPts(aw, ah, 12)], D), 0, 0, 0);
    K.add(dark, slab(archPts(aw, ah, 12), [], D - 0.02), 0, 0.0, 0);   // 門洞裡面暗暗的（從遠處看才有洞的感覺）
    K.box(stone, aw + 0.14, 0.06, D + 0.02, 0, -0.02, 0);
    // 門額
    K.box(stone, 0.32, 0.1, 0.02, 0, ah + 0.07, D / 2 + 0.01); K.box(stone, 0.32, 0.1, 0.02, 0, ah + 0.07, -D / 2 - 0.01);
    // 雉堞：四邊一圈
    K.box(brick, W, 0.04, D, 0, H + 0.02, 0);
    for (const sz of [-1, 1]) for (let i = 0; i < Math.round(W / 0.16); i++) { const x = -W / 2 + 0.08 + i * (W - 0.16) / (Math.round(W / 0.16) - 1); K.box(brick, 0.09, 0.1, 0.05, x, H + 0.09, sz * (D / 2 - 0.025)); }
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) K.box(brick, 0.05, 0.1, 0.09, sx * (W / 2 - 0.025), H + 0.09, L(-D / 2 + 0.12, D / 2 - 0.12, i / 2));
    // 城樓：恆春是紅磚小屋、四面拱窗、紅瓦歇山頂；臺南府城是紅柱的開敞樓閣（大東門是重簷）；左營舊城沒有城樓
    K.at(0, H + 0.04, 0, 0);
    if (st === 'hc') {
      hall(K, m, { hu: Math.min(0.5, hu * 0.48), hv: Math.min(0.26, hv * 0.52), H: 0.3, y0: 0.02, nu: 0, ov: 0.12, gh: 0.1, r: 0.022, cell: 0.08, swallow: true });
      for (const sz of [-1, 1]) for (const x of [-0.2, 0, 0.2]) K.add(dark, slab(archPts(0.08, 0.14, 6), [], 0.02), x * Math.min(1, hu / 1.0), 0.1, sz * Math.min(0.26, hv * 0.52) * 0.8 + sz * 0.01);
    } else if (st === 'tn') {
      const mt = Object.assign({}, m, { wall: c.stdMat(0.6, 0.14, 0.1, { roughness: 0.7 }, [0.3, 0.06, 0.04]), tile: c.stdMat(0.62, 0.62, 0.6, { roughness: 0.6, map: tileTex() }, [0.1, 0.1, 0.1]), tileD: c.stdMat(0.5, 0.5, 0.48, { side: T.DoubleSide, roughness: 0.6 }, [0.08, 0.08, 0.08]), ridge: c.stdMat(0.7, 0.68, 0.64, { roughness: 0.55 }, [0.12, 0.12, 0.12]) });
      hall(K, mt, { hu: Math.min(0.62, hu * 0.6), hv: Math.min(0.32, hv * 0.62), H: 0.3, y0: 0.03, nu: 4, nv: 2, ov: 0.14, gh: 0.12, r: 0.022, cell: 0.08, swallow: true, dbl: !!S.dbl, H2: 0.1 });
    }
    K.at(0, 0, 0, 0);
    // 左營北門：拱門兩側浮雕門神（神荼、鬱壘）
    if (S.gods) for (const sx of [-1, 1]) { K.box(m.col, 0.16, 0.3, 0.02, sx * (aw / 2 + 0.14), 0.24, D / 2 + 0.012); K.box(c.stdMat(0.15, 0.35, 0.3, { roughness: 0.6 }), 0.1, 0.16, 0.025, sx * (aw / 2 + 0.14), 0.26, D / 2 + 0.014); K.box(c.stdMat(0.9, 0.7, 0.3, { roughness: 0.5 }, [0.3, 0.2, 0.05]), 0.06, 0.06, 0.03, sx * (aw / 2 + 0.14), 0.36, D / 2 + 0.015); }
    // 登城的斜坡步道（城內側，-z）
    if (st === 'hc') { K.at(W / 2 - 0.25, 0, -D / 2, 0); K.box(stone, 0.22, 0.04, 0.9, 0, 0.2, -0.36, { rx: -0.62 }); K.at(0, 0, 0, 0); }
    K.done();
  };

  // 六角形的格子貼圖（高雄流行音樂中心的白色六角外皮）：白底、細縫、少數格子是玻璃
  const hexTex = (key, holes) => {
    const k = 's2_hex_' + key;
    if (hexTex[k]) return hexTex[k];
    const Sz = 256, cv = document.createElement('canvas'); cv.width = cv.height = Sz;
    const g = cv.getContext('2d'), r = rng(holes * 100 + 3);
    g.fillStyle = '#f4f5f4'; g.fillRect(0, 0, Sz, Sz);
    const R = Sz / 6, w = Math.sqrt(3) * R;   // 一張 256 正好擺得下整數格，接縫不會錯開
    g.strokeStyle = '#b9c0c2'; g.lineWidth = 3;
    for (let j = -1; j < 5; j++) for (let i = -1; i < 4; i++) {
      const cx = (i + (j % 2 ? 0.5 : 0)) * (Sz / 3), cy = j * R * 1.5 * (Sz / (R * 1.5 * 4)) / 1;
      g.beginPath(); for (let a = 0; a < 6; a++) { const t = Math.PI / 6 + a * Math.PI / 3; g.lineTo(cx + Math.cos(t) * R * 0.98, cy + Math.sin(t) * R * 0.98); } g.closePath();
      if (r() < holes) { g.fillStyle = r() < 0.5 ? '#5a7486' : '#6c8697'; g.fill(); }
      g.stroke();
    }
    return (hexTex[k] = mkTex(cv));
  };
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) k = !k; } return k; };

  // ---------------------------------------------------------------- 高雄流行音樂中心：海洋文化展覽館（珊瑚礁群）
  // 真愛碼頭旁一長串六角形的白色屋頂：每一格是一根六角柱撐起一片六角形的大屋頂，高低錯落，像海底的珊瑚礁。
  SITES.push({ region: 'south', key: 's2reef', name: '高雄流行音樂中心 珊瑚礁群', x: -2132.7, z: 3111.3, angle: 0, hu: 6.9, hv: 7.0, skip: [[-2134.58, 3104.94]], pad: 0.3 });
  LM.s2reef = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const W = [-2134.6, 3104.9, -2135.3, 3104.6, -2135.9, 3104.9, -2136.6, 3104.6, -2136.6, 3103.9, -2137.3, 3103.6, -2138.0, 3104.1, -2137.9, 3104.9, -2137.2, 3105.2, -2137.2, 3105.8, -2136.4, 3106.1, -2136.4, 3106.9, -2135.7, 3107.2, -2135.7, 3107.8, -2136.2, 3108.1, -2136.2, 3108.8, -2136.8, 3109.2, -2136.7, 3109.9, -2137.3, 3110.3, -2137.3, 3111.1, -2136.5, 3111.4, -2136.5, 3112.0, -2137.1, 3112.3, -2137.0, 3113.1, -2137.7, 3113.5, -2137.6, 3114.2, -2138.2, 3114.7, -2138.2, 3115.5, -2137.5, 3115.8, -2137.5, 3116.6, -2136.8, 3116.9, -2136.2, 3116.4, -2135.4, 3116.8, -2134.9, 3116.4, -2134.2, 3116.7, -2133.6, 3116.3, -2132.9, 3116.7, -2132.3, 3116.3, -2131.7, 3116.6, -2131.1, 3116.2, -2130.5, 3116.6, -2129.9, 3116.2, -2129.9, 3115.5, -2129.4, 3115.2, -2128.8, 3115.6, -2128.2, 3115.2, -2127.7, 3115.6, -2127.0, 3115.2, -2126.4, 3115.6, -2125.8, 3115.3, -2125.1, 3115.6, -2124.4, 3115.1, -2124.4, 3114.3, -2125.2, 3113.9, -2125.8, 3114.3, -2126.4, 3113.9, -2126.4, 3113.2, -2127.1, 3112.9, -2127.1, 3112.2, -2127.8, 3111.8, -2127.8, 3111.2, -2128.6, 3110.8, -2129.1, 3111.1, -2129.8, 3110.8, -2130.4, 3111.2, -2131.0, 3110.8, -2131.0, 3110.1, -2131.7, 3109.8, -2131.7, 3109.2, -2131.2, 3108.8, -2131.3, 3108.0, -2131.7, 3107.9, -2131.9, 3107.8, -2131.9, 3106.9, -2132.6, 3106.6, -2132.6, 3105.9, -2133.4, 3105.5, -2133.9, 3105.9, -2134.6, 3105.6];
    const P = toLocalPts(S, W);
    const roof = c.stdMat(0.96, 0.97, 0.96, { roughness: 0.5, map: hexTex('reef', 0.22) }, [0.35, 0.36, 0.36]);
    const under = c.stdMat(0.86, 0.88, 0.88, { roughness: 0.6 }, [0.5, 0.48, 0.4]);
    const gw = winTex('s2_reefg', { nx: 6, ny: 2, frame: '#dfe4e6', glass: ['#4f6a7a', '#5b7787', '#46606f'], gx: 0.08, gy: 0.12, lit: 0.6, seed: 12 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.2, metalness: 0.3, map: gw.map, emissiveMap: gw.emis }, LIT);
    const deck = c.stdMat(0.78, 0.76, 0.72, { roughness: 0.85 }, [0.15, 0.14, 0.12]);
    const r = rng(29), R = 0.7, w = Math.sqrt(3) * R;
    // 六角格的中心：對齊原外框的鋸齒邊（左上角那一格的中心在世界座標 -2137.3, 3104.3）
    const ox = -2137.3 - S.x, oz = 3104.3 - S.z;
    for (let j = -1; j < 14; j++) for (let i = -2; i < 14; i++) {
      const x = ox + (i + (j & 1 ? 0.5 : 0)) * w * 0.992, z = oz + j * R * 1.5 * 0.995;
      if (!inPoly(P, x, z)) continue;
      const y0 = gh(x, z), ht = 0.75 + r() * 0.75 + (Math.abs(x + z * 0.3) < 2 ? 0.25 : 0);
      if (r() < 0.62) K.cyl(glass, R * 0.84, R * 0.84, ht - 0.05, 6, x, y0 + (ht - 0.05) / 2 - 0.1, z, { flat: true, cell: [0.9, ht] });
      else { K.cyl(under, 0.12, 0.2, ht, 6, x, y0 + ht / 2 - 0.1, z, { flat: true }); K.cyl(deck, R * 0.9, R * 0.9, 0.06, 6, x, y0 + 0.0, z, { flat: true }); }
      // 六角形的屋頂：上面平、下面往中間收（像一朵倒過來的傘）
      K.cyl(roof, R * 0.99, R * 0.99, 0.08, 6, x, y0 + ht, z, { flat: true });
      K.cyl(under, R * 0.99, R * 0.4, 0.14, 6, x, y0 + ht - 0.11, z, { flat: true });
    }
    K.done();
  };

  // ---------------------------------------------------------------- 高雄流行音樂中心：海音館（高低塔）
  // 主場館是一座扁圓的大廳，外皮是白色六角格；旁邊兩座同樣六角格外皮的塔，高塔在西南角的方形基座上。
  SITES.push({ region: 'south', key: 's2music', name: '高雄流行音樂中心 海音館', x: -2162.7, z: 3114.4, angle: 0, hu: 7.5, hv: 8.5, skip: [[-2165.29, 3110.46]], pad: 0.3, zone: [-2164.5, 3118, 8.6, 9.5] });
  LM.s2music = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const W = [-2165.3, 3110.5, -2165.8, 3110.8, -2165.8, 3111.4, -2166.2, 3111.8, -2166.3, 3112.3, -2166.9, 3112.8, -2167.0, 3113.1, -2166.5, 3113.3, -2166.7, 3113.8, -2166.6, 3114.0, -2166.6, 3114.3, -2167.1, 3114.7, -2167.3, 3115.3, -2167.2, 3115.7, -2165.6, 3118.6, -2163.6, 3120.2, -2161.5, 3119.5, -2161.0, 3119.8, -2160.6, 3119.8, -2160.0, 3118.4, -2159.3, 3118.2, -2158.8, 3117.3, -2158.1, 3117.0, -2157.9, 3116.3, -2158.4, 3115.8, -2158.2, 3115.4, -2157.7, 3115.2, -2157.5, 3114.7, -2157.7, 3114.3, -2157.5, 3113.9, -2157.7, 3113.7, -2157.8, 3113.7, -2158.4, 3112.8, -2158.4, 3112.3, -2158.8, 3111.8, -2159.3, 3111.8, -2160.0, 3111.0, -2160.0, 3110.5, -2160.7, 3110.0, -2160.6, 3109.4, -2161.2, 3109.2, -2161.8, 3109.4, -2162.3, 3109.3, -2162.9, 3109.7, -2163.4, 3109.7, -2163.9, 3110.1, -2164.3, 3110.1, -2164.9, 3110.6];
    const P = toLocalPts(S, W);
    const skin = c.stdMat(0.97, 0.98, 0.97, { roughness: 0.5, map: hexTex('music', 0.3) }, [0.4, 0.42, 0.42]);
    const tw = winTex('s2_mct', { nx: 6, ny: 6, frame: '#f2f3f2', glass: ['#556f7f', '#607b8b', '#4c6574'], gx: 0.3, gy: 0.35, lit: 0.55, seed: 31 });
    const tower = c.stdMat(1, 1, 1, { roughness: 0.5, map: hexTex('musict', 0.5), emissiveMap: tw.emis }, LIT);
    const glassB = c.stdMat(0.35, 0.47, 0.55, { roughness: 0.2, metalness: 0.4 }, [0.4, 0.35, 0.25]);
    let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; }
    const y0 = gh(cx, cz);
    // 大廳：沿外框的玻璃基座，上面一個扁扁的六角格穹頂
    K.loft(glassB, P, [[y0 - 0.3, 1, 1], [y0 + 0.7, 1, 1]]);
    const ins = (k) => P.map((q) => [cx + (q[0] - cx) * k, cz + (q[1] - cz) * k]);
    K.loft(skin, ins(1), [[y0 + 0.7, 1.02, 1.02], [y0 + 1.6, 0.98, 0.98], [y0 + 2.3, 0.82, 0.82], [y0 + 2.75, 0.56, 0.56], [y0 + 2.95, 0.25, 0.25]], { x: cx * -0.0, z: 0, cell: [2.2, 2.2] });
    // 兩座塔：截面是不規則的六邊形，越往上越扭轉
    const towerAt = (tx, tz, rr, H, rot) => {
      const N = 10, Y0 = gh(tx, tz);
      for (let k = 0; k < N; k++) {
        const ya = Y0 - 0.2 + H * k / N, yb = Y0 - 0.2 + H * (k + 1) / N;
        const prof = (y) => Array.from({ length: 6 }, (_, i) => { const a = rot + i * Math.PI / 3 + (y - Y0) * 0.04, rad = rr * (1 - 0.18 * (y - Y0) / H) * (i % 2 ? 0.86 : 1); return [Math.cos(a) * rad, Math.sin(a) * rad]; });
        const A = prof(ya), B = prof(yb), Q = [];
        for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; Q.push(tx + A[i][0], ya, tz + A[i][1], tx + A[j][0], ya, tz + A[j][1], tx + B[j][0], yb, tz + B[j][1], tx + A[i][0], ya, tz + A[i][1], tx + B[j][0], yb, tz + B[j][1], tx + B[i][0], yb, tz + B[i][1]); }
        const U = []; for (let i = 0; i < 6; i++) { const u0 = i * 0.8, u1 = (i + 1) * 0.8, v0 = ya / 1.6, v1 = yb / 1.6; U.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
        // 法線朝外：tris 的法線是 (c-a)×(b-a) 取反，這個繞向剛好朝外
        K.tris(tower, Q, U);
        if (k === N - 1) { const top = B.map((q) => [tx + q[0], tz + q[1]]); K.add(skin, capShape(top), 0, yb, 0); K.loft(skin, top, [[yb, 1, 1], [yb + 0.3, 1, 1]], { cap: false }); }
      }
    };
    const t1 = toLocalPts(S, [-2168.6, 3122.7])[0], t2 = toLocalPts(S, [-2160.2, 3113.2])[0];
    towerAt(t1[0], t1[1], 2.6, 6.5, 0.66);
    towerAt(t2[0], t2[1], 1.9, 4.0, 0.2);
    // 高塔的方形基座
    K.at(t1[0], y0, t1[1], -0.66);
    K.box(glassB, 5.2, 0.8, 5.0, 0, 0.2, 0);
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 鳳山 大東文化藝術中心
  // 2012 年啟用：展覽館、圖書館、演藝廳幾棟銀灰色沖孔金屬外皮的量體，中間的廣場用五朵白色的「漏斗」薄膜罩起來，
  // 薄膜從地面的細柱往上張開成大傘，傘心開口通風。
  SITES.push({ region: 'south', key: 's2dadong', name: '大東文化藝術中心', x: -1400.5, z: 3045.6, angle: -0.187, hu: 8.6, hv: 5.6, skip: [[-1408.79, 3041.22], [-1410, 3047.91], [-1397.36, 3041.81], [-1408.52, 3039.76]], pad: 0.4 });
  LM.s2dadong = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const mw = winTex('s2_ddw', { nx: 12, ny: 3, frame: '#a9b0b4', glass: ['#8f979c', '#9aa2a7', '#4f5d66'], gx: 0.1, gy: 0.5, lit: 0.25, seed: 41 });
    const metal = c.stdMat(1, 1, 1, { roughness: 0.45, metalness: 0.45, map: mw.map, emissiveMap: mw.emis }, LIT);
    const roofM = c.stdMat(0.72, 0.74, 0.74, { roughness: 0.7 }, [0.1, 0.1, 0.1]);
    const gl = winTex('s2_ddg', { nx: 8, ny: 2, frame: '#cfd5d8', glass: ['#3f5664', '#4a6170', '#36505e'], gx: 0.06, gy: 0.1, lit: 0.7, seed: 42 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.2, metalness: 0.3, map: gl.map, emissiveMap: gl.emis }, LIT);
    const mem = c.stdMat(0.98, 0.98, 0.97, { roughness: 0.55, side: T.DoubleSide }, [0.55, 0.55, 0.52]);
    const steel = c.stdMat(0.9, 0.9, 0.9, { roughness: 0.4, metalness: 0.5 }, [0.3, 0.3, 0.3]);
    const y0 = gh(0, 0);
    const bld = (W, H, gH) => {
      const P = toLocalPts(S, W);
      K.loft(glass, P, [[y0 - 0.3, 1, 1], [y0 + gH, 1, 1]], { cell: [2.4, gH + 0.3] });
      K.loft(metal, P, [[y0 + gH, 1, 1], [y0 + H, 1, 1]], { cell: [3.2, H - gH] });
      K.add(roofM, capShape(P), 0, y0 + H, 0);
      return P;
    };
    bld([-1408.8, 3041.2, -1409.6, 3045.6, -1402.3, 3047.0, -1401.4, 3042.6], 1.7, 0.45);                                         // 展覽館
    bld([-1397.4, 3041.8, -1399.6, 3045.7, -1395.6, 3047.9, -1393.4, 3044.1], 1.55, 0.45);                                         // 圖書館
    const PB = bld([-1410, 3047.9, -1402.6, 3049.3, -1395.2, 3053.5, -1394.1, 3051.7, -1395, 3051.1, -1400.8, 3047.9, -1402.4, 3047.6, -1409.7, 3046.3], 1.6, 0.4);   // 演藝廳（長條）
    // 演藝廳的舞臺塔
    const ft = toLocalPts(S, [-1405.5, 3047.6])[0];
    K.at(ft[0], y0, ft[1], 0); K.box(metal, 2.4, 2.9, 1.4, 0, 1.45, 0.1, { cell: [2.4, 1.45] }); K.box(roofM, 2.3, 0.04, 1.3, 0, 2.91, 0.1); K.at(0, 0, 0, 0);
    // 五朵白色漏斗薄膜：細柱、往上張開的喇叭形、上緣一圈鋼環
    const fun = (wx, wz, R, H) => {
      const q = toLocalPts(S, [wx, wz])[0], yy = gh(q[0], q[1]);
      K.cyl(steel, 0.07, 0.1, H * 0.35, 10, q[0], yy + H * 0.175, q[1]);
      const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push([L(0.1, R, Math.pow(t, 1.9)), H * (0.3 + 0.7 * Math.pow(t, 0.75))]); }
      K.lathe(mem, prof, 28, q[0], yy, q[1], { sz: 0.82 });
      K.add(steel, new T.TorusGeometry(R, 0.035, 6, 32).rotateX(Math.PI / 2), q[0], yy + H, q[1], { sz: 0.82 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; K.rod(steel, V3(q[0], yy + H * 0.33, q[1]), V3(q[0] + Math.cos(a) * R * 0.95, yy + H, q[1] + Math.sin(a) * R * 0.95 * 0.82), 0.02); }
    };
    fun(-1405.2, 3040.3, 1.9, 2.5); fun(-1400.6, 3041.5, 1.7, 2.3); fun(-1399.9, 3044.3, 1.6, 2.6); fun(-1397.6, 3049.0, 1.8, 2.4); fun(-1393.4, 3047.3, 1.6, 2.2);
    K.done();
  };

  // ---------------------------------------------------------------- 嘉義 北門驛
  // 1912 年阿里山森林鐵路的起點站：整棟用阿里山檜木蓋的日式小站，深褐色雨淋板外牆、白色窗框、黑瓦屋頂，
  // 正面中間一個人字形的入口門廊；站後就是鐵道，停著紅色的阿里山小火車。
  SITES.push({ region: 'south', key: 's2beimen', name: '北門驛', x: -464.91, z: -6497.58, angle: 0.38, hu: 1.08, hv: 0.55, skip: [[-464.1, -6498.48]], pad: 0.4 });
  LM.s2beimen = (c, S) => {
    const K = Kit(c), hu = S.hu, hv = S.hv;
    const wood = c.stdMat(0.42, 0.27, 0.17, { roughness: 0.85, map: lineTex('s2_bmw', 1, 24, '#ffffff', '#8d7a6c', 2) }, [0.1, 0.06, 0.03]);
    const trim = c.stdMat(0.93, 0.92, 0.88, { roughness: 0.6 }, [0.3, 0.3, 0.28]);
    const roofM = c.stdMat(0.24, 0.26, 0.3, { roughness: 0.6, map: tileTex(), side: T.DoubleSide }, [0.04, 0.04, 0.05]);
    const stone = c.stdMat(0.66, 0.64, 0.6, { roughness: 0.9 }, [0.12, 0.12, 0.11]);
    const win = c.stdMat(0.2, 0.24, 0.26, { roughness: 0.3 }, [0.9, 0.7, 0.4]);
    const red = c.stdMat(0.78, 0.16, 0.1, { roughness: 0.5 }, [0.3, 0.05, 0.03]);
    const cream = c.stdMat(0.95, 0.88, 0.68, { roughness: 0.5 }, [0.3, 0.26, 0.18]);
    const dark = c.stdMat(0.14, 0.14, 0.15, { roughness: 0.6 });
    const W = hu * 1.8, D = hv * 1.5, H = 0.42;
    K.box(stone, W + 0.12, 0.08, D + 0.12, 0, 0.04, 0);
    K.box(wood, W, H, D, 0, 0.08 + H / 2, 0, { cell: [1, H] });
    // 窗：前後兩排白框窗
    for (const sz of [-1, 1]) for (let i = 0; i < 7; i++) { const x = L(-W / 2 + 0.16, W / 2 - 0.16, i / 6); if (sz > 0 && Math.abs(x) < 0.3) continue; K.box(trim, 0.16, 0.2, 0.02, x, 0.32, sz * (D / 2 + 0.005)); K.box(win, 0.12, 0.16, 0.02, x, 0.32, sz * (D / 2 + 0.012)); }
    // 四坡（寄棟）屋頂
    const y1 = 0.08 + H;
    K.loft(roofM, SQ, [[y1 - 0.02, W / 2 + 0.16, D / 2 + 0.16], [y1, W / 2 + 0.16, D / 2 + 0.16], [y1 + 0.42, W / 2 - D / 2 + 0.12, 0.02]]);
    K.box(dark, W - D + 0.3, 0.04, 0.05, 0, y1 + 0.43, 0);
    // 正面門廊：人字形屋頂，屋脊垂直於主屋脊
    K.box(wood, 0.62, H, 0.36, 0, 0.08 + H / 2, D / 2 + 0.18, { cell: [1, H] });
    K.box(win, 0.3, 0.3, 0.02, 0, 0.23, D / 2 + 0.37);
    K.at(0, 0, D / 2 + 0.2, Math.PI / 2);
    K.gable(roofM, wood, { hu: 0.26, hv: 0.38, h: 0.28, y: y1, p: 1, over: 0.06, ridge: dark, ridgeH: 0.03, ridgeW: 0.04 });
    K.at(0, 0, 0, 0);
    // 站後月臺雨棚與阿里山小火車（紅色車身、米色腰帶）
    K.box(stone, W + 0.6, 0.1, 0.5, 0, 0.05, -D / 2 - 0.5);
    for (let i = 0; i < 6; i++) K.cyl(wood, 0.02, 0.02, 0.4, 6, L(-W / 2, W / 2, i / 5), 0.3, -D / 2 - 0.6);
    K.box(roofM, W + 0.4, 0.03, 0.55, 0, 0.5, -D / 2 - 0.45, { rx: -0.1 });
    for (const [x, len] of [[-1.25, 1.3], [0.2, 1.3], [1.5, 0.9]]) {
      const z = -D / 2 - 1.0;
      K.box(red, len, 0.26, 0.24, x, 0.23, z);
      K.box(cream, len + 0.005, 0.05, 0.245, x, 0.27, z);
      K.box(dark, len - 0.06, 0.06, 0.2, x, 0.07, z);
      K.box(red, len, 0.03, 0.2, x, 0.375, z);
      for (let i = 0; i < Math.round(len / 0.18); i++) K.box(win, 0.1, 0.07, 0.25, x - len / 2 + 0.12 + i * 0.18, 0.32, z);
    }
    K.done();
  };

  // ---------------------------------------------------------------- 臺南車站
  // 1936 年的二層車站：米白色的牆面、平屋頂，正面朝西，中央大廳較高，兩翼二樓以前是「鐵道飯店」；一樓前面有一長條雨庇。
  SITES.push({ region: 'south', key: 's2tnsta', name: '臺南車站', x: -2947.3, z: -1074.2, angle: -1.753, hu: 2.75, hv: 1.45, skip: [[-2948.07, -1073.23]], pad: 0.3 });
  LM.s2tnsta = (c, S) => {
    const K = Kit(c);
    const ww = winTex('s2_tns', { nx: 8, ny: 2, frame: '#efe9dc', glass: ['#3c4a52', '#46545c', '#34424a'], gx: 0.55, gy: 0.4, lit: 0.6, litCols: ['#ffe7b0'], seed: 51, bandEvery: 1, band: '#ffffff' });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT);
    const trim = c.stdMat(0.97, 0.96, 0.92, { roughness: 0.6 }, [0.4, 0.38, 0.34]);
    const roofM = c.stdMat(0.62, 0.62, 0.6, { roughness: 0.8 }, [0.1, 0.1, 0.1]);
    const win = c.stdMat(0.22, 0.27, 0.3, { roughness: 0.3 }, [0.9, 0.75, 0.45]);
    const sign = c.stdMat(0.15, 0.18, 0.4, { roughness: 0.5 }, [0.1, 0.12, 0.4]);
    const H = 1.15;
    // 兩翼
    for (const sx of [-1, 1]) {
      const x = sx * 1.6;
      K.box(wall, 2.1, H, 2.2, x, H / 2, -0.15, { cell: [1.05, H / 2] });
      K.box(trim, 2.16, 0.08, 2.26, x, H + 0.02, -0.15);
      K.box(trim, 2.1, 0.12, 0.04, x, H + 0.1, 0.95);
      K.box(roofM, 2.0, 0.02, 2.1, x, H + 0.06, -0.15);
    }
    // 中央大廳：高一截，正面三扇高窗，頂上一排字與時鐘
    const HC = 1.6;
    K.box(trim, 1.2, HC, 2.5, 0, HC / 2, -0.1);
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.34; K.box(win, 0.22, 0.85, 0.03, x, 0.75, 1.16); K.box(trim, 0.05, 0.9, 0.05, x + 0.15, 0.75, 1.16); }
    K.box(sign, 0.8, 0.12, 0.03, 0, 1.38, 1.16);
    K.cyl(trim, 0.13, 0.13, 0.04, 20, 0, 1.38, 1.18, { rx: Math.PI / 2 }); K.cyl(win, 0.1, 0.1, 0.045, 20, 0, 1.38, 1.18, { rx: Math.PI / 2 });
    K.box(trim, 1.28, 0.1, 2.58, 0, HC + 0.05, -0.1);
    // 正面的雨庇與門廊
    K.box(trim, 5.3, 0.06, 0.45, 0, 0.48, 1.18);
    for (let i = 0; i < 12; i++) { const x = L(-2.5, 2.5, i / 11); if (Math.abs(x) < 0.5) continue; K.cyl(trim, 0.025, 0.025, 0.45, 6, x, 0.225, 1.36); }
    K.box(trim, 1.4, 0.1, 0.9, 0, 0.6, 1.5); for (const sx of [-1, 1]) K.box(trim, 0.1, 0.6, 0.1, sx * 0.62, 0.3, 1.9);
    K.done();
  };

  // ---------------------------------------------------------------- 安平 億載金城（二鯤鯓砲臺）
  // 1876 年沈葆楨請法國工程師設計的西式稜堡砲臺：四角各伸出一個箭頭形的稜堡，外牆是紅磚，牆頭是長草的土堤，
  // 中間一大片草地操練場；城門是紅磚拱門（門額「億載金城」），門外一座小橋跨過護城河。稜堡上擺著阿姆斯脫朗大砲。
  SITES.push({ region: 'south', key: 's2yizai', name: '億載金城', x: -3498.1, z: -968.6, angle: 0, hu: 10.4, hv: 10.4, skip: [[-3492.09, -969.31]], pad: 0.2 });
  LM.s2yizai = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const W = [-3492.1, -969.3, -3495.2, -973.8, -3494.5, -974.9, -3496.1, -978.8, -3496.7, -978.9, -3499.4, -975.9, -3499.4, -974.5, -3503.7, -971.4, -3504.9, -972.3, -3508.3, -970.8, -3508.3, -970.1, -3506.6, -969.3, -3505.7, -967.9, -3504.7, -968.6, -3504.1, -968.6, -3503.8, -968.4, -3503.6, -967.9, -3503.8, -967.6, -3503.6, -967.2, -3503.2, -967.2, -3502.8, -967, -3502.6, -966.8, -3502.5, -966.3, -3502.8, -965.9, -3502.5, -965.4, -3502.1, -965.4, -3501.7, -965.3, -3501.4, -964.9, -3501.3, -964.4, -3501.6, -964, -3501.3, -963.6, -3500.9, -963.7, -3500.6, -963.4, -3500.4, -963, -3500.5, -962.6, -3500.8, -962.2, -3501.7, -962, -3500, -958.3, -3499.6, -958.2, -3497.1, -960.9, -3497.4, -962.2, -3492.6, -965.8, -3491.3, -964.8, -3487.9, -966.4, -3487.8, -967, -3490.8, -969.8];
    // 西南邊那一段原資料是沿著樹叢畫的鋸齒，換成直線
    const P0 = toLocalPts(S, W), P = P0.filter((q, i) => i < 13 || i > 37);
    const brick = c.stdMat(0.62, 0.3, 0.22, { roughness: 0.9, map: lineTex('s2_yzb', 24, 8, '#ffffff', '#c2a090', 2) }, [0.18, 0.07, 0.04]);
    const grass = c.stdMat(0.42, 0.62, 0.3, { roughness: 0.95 }, [0.03, 0.05, 0.02]);
    const lawn = c.stdMat(0.5, 0.7, 0.36, { roughness: 0.95 }, [0.03, 0.05, 0.02]);
    const stone = c.stdMat(0.7, 0.68, 0.62, { roughness: 0.9 }, [0.15, 0.14, 0.12]);
    const iron = c.stdMat(0.16, 0.17, 0.18, { roughness: 0.4, metalness: 0.6 }, [0.03, 0.03, 0.03]);
    const dark = c.stdMat(0.1, 0.08, 0.07, { roughness: 0.9 });
    let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; }
    const sh = (k) => P.map((q) => [cx + (q[0] - cx) * k, cz + (q[1] - cz) * k]);
    const y0 = gh(cx, cz), Hw = 0.55;
    // 紅磚外牆（略往內斜）、牆頂一圈磚帽
    K.loft(brick, P, [[y0 - 0.4, 1.0, 1.0], [y0 + Hw, 1.0, 1.0]], { cell: [1.2, 0.6], cap: false });
    K.loft(stone, P, [[y0 + Hw, 1.004, 1.004], [y0 + Hw + 0.05, 1.004, 1.004]], { cap: false });
    // 牆頭的土堤：外緣到內緣一圈草坡，內側往下坡到操練場
    const A = sh(1.0), B = sh(0.86), C = sh(0.74);
    const ringTris = (mat, P1, y1, P2, y2) => { const Q = []; for (let i = 0; i < P1.length; i++) { const j = (i + 1) % P1.length; Q.push(P1[i][0], y1, P1[i][1], P2[j][0], y2, P2[j][1], P1[j][0], y1, P1[j][1], P1[i][0], y1, P1[i][1], P2[i][0], y2, P2[i][1], P2[j][0], y2, P2[j][1]); } K.tris(mat, Q); K.tris(mat, Q.map((v, k) => v).reduce((o, v, k, a) => { if (k % 9 === 0) o.push(a[k], a[k + 1], a[k + 2], a[k + 6], a[k + 7], a[k + 8], a[k + 3], a[k + 4], a[k + 5]); return o; }, [])); };
    ringTris(grass, A, y0 + Hw + 0.05, B, y0 + Hw + 0.12);
    ringTris(grass, B, y0 + Hw + 0.12, C, y0 + 0.16);
    K.add(lawn, capShape(C), 0, y0 + 0.16, 0);
    // 城門：在東北邊的城牆上，紅磚拱門、白色門額，往外一座石橋跨過護城河
    const g1 = toLocalPts(S, [-3493.65, -971.55])[0], ry = Math.atan2(0.823, -0.567);
    K.at(g1[0], y0, g1[1], ry);
    K.add(brick, slab([[-0.9, -0.4], [0.9, -0.4], [0.9, 0.78], [0.5, 0.86], [-0.5, 0.86], [-0.9, 0.78]], [archPts(0.42, 0.5, 12).map((q) => [q[0], q[1] - 0.0])], 0.9), 0, 0, 0);
    K.add(dark, slab(archPts(0.42, 0.5, 12), [], 0.86), 0, 0, 0);
    K.box(stone, 0.7, 0.14, 0.03, 0, 0.64, 0.46);
    K.box(c.stdMat(0.15, 0.15, 0.16, { roughness: 0.5 }), 0.56, 0.09, 0.035, 0, 0.64, 0.465);
    for (let i = 0; i < 9; i++) K.box(stone, 0.6, 0.05, 0.36, 0, -0.06 + Math.sin((i + 0.5) / 9 * Math.PI) * 0.12, 0.65 + i * 0.36);
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) K.box(stone, 0.05, 0.12, 0.37, sx * 0.3, 0.02 + Math.sin((i + 0.5) / 9 * Math.PI) * 0.12, 0.65 + i * 0.36);
    K.at(0, 0, 0, 0);
    // 稜堡尖端擺大砲；操練場中間一座砲臺遺跡的小土墩
    const gun = (wx, wz) => { const q = toLocalPts(S, [wx, wz])[0], d = Math.hypot(q[0] - cx, q[1] - cz), ux = (q[0] - cx) / d, uz = (q[1] - cz) / d; const x = q[0] - ux * 1.3, z = q[1] - uz * 1.3, y = y0 + Hw + 0.1; K.at(x, y, z, Math.atan2(ux, uz)); K.box(stone, 0.3, 0.12, 0.5, 0, 0.06, 0); K.cyl(iron, 0.05, 0.08, 0.7, 10, 0, 0.22, 0.12, { rx: Math.PI / 2 - 0.08 }); K.at(0, 0, 0, 0); };
    gun(-3496.7, -978.9); gun(-3508.3, -970.4); gun(-3499.6, -958.2); gun(-3487.8, -966.7);
    K.done();
  };

  // ---------------------------------------------------------------- 祀典大天后宮（臺南）
  // 原本是明寧靖王的府邸，1684 年改為媽祖廟：紅牆、紅柱、燕尾脊，三進的廟埕往東延伸。正面朝西北西。
  SITES.push({ region: 'south', key: 's2matsu', name: '祀典大天后宮', x: -3058.1, z: -1067.5, angle: -1.896, hu: 2.0, hv: 3.15, skip: [[-3055.9, -1065.24], [-3063.7, -1068.9]], pad: 0.1 });
  LM.s2matsu = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.72, 0.7, 0.66, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(0.74, 0.22, 0.15, { roughness: 0.75 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.66, 0.12, 0.08, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.18, 0.34, 0.42, { roughness: 0.6 }, [0.07, 0.14, 0.17]),
      tile: c.stdMat(0.88, 0.4, 0.16, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
      tileD: c.stdMat(0.66, 0.28, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.95, 0.72, 0.26, { roughness: 0.45 }, [0.4, 0.28, 0.06]),
    };
    temple(K, m, S);
    K.done();
  };

  // ---------------------------------------------------------------- 北港朝天宮
  // 臺灣媽祖信仰的總本山之一（1694 年）：坐北朝南，三川殿、正殿（媽祖）、觀音殿、聖父母殿層層往後，
  // 屋頂上滿滿的彩色剪黏與交趾陶，兩側龍虎門。
  SITES.push({ region: 'south', key: 's2chaotian', name: '北港朝天宮', x: -2002.8, z: -7387.05, angle: -0.21, hu: 2.25, hv: 3.4, skip: [[-2003.15, -7386.93], [-2001.43, -7385.64], [-2001.21, -7384.11], [-2002.89, -7390.42], [-2003, -7389.65], [-2004.24, -7384.69], [-2003.89, -7388.23], [-2001.51, -7389.41], [-2002.03, -7387.96], [-2002.17, -7386.07], [-2003.42, -7387.39], [-2003.73, -7387.44], [-2003.14, -7388.9], [-2003.63, -7384.55], [-2005.06, -7386.95], [-2002.17, -7383.67], [-2003.18, -7387.35], [-2002.34, -7386.8]], pad: 0.1 });
  LM.s2chaotian = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.74, 0.72, 0.68, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(0.76, 0.24, 0.16, { roughness: 0.7 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.7, 0.14, 0.1, { roughness: 0.55 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.12, 0.42, 0.36, { roughness: 0.55 }, [0.05, 0.16, 0.13]),
      tile: c.stdMat(0.92, 0.56, 0.16, { roughness: 0.45, map: tt }, [0.3, 0.16, 0.03]),
      tileD: c.stdMat(0.2, 0.46, 0.38, { side: T.DoubleSide, roughness: 0.5 }, [0.06, 0.16, 0.12]),
      ridge: c.stdMat(0.16, 0.6, 0.5, { roughness: 0.4 }, [0.08, 0.3, 0.24]),
    };
    temple(K, m, S);
    // 屋脊上的剪黏：三川殿與正殿脊上一排彩色的小人物與雙龍搶珠
    const col = [c.stdMat(0.95, 0.75, 0.2, { roughness: 0.4 }, [0.4, 0.3, 0.05]), c.stdMat(0.2, 0.55, 0.85, { roughness: 0.4 }, [0.06, 0.18, 0.3]), c.stdMat(0.9, 0.3, 0.3, { roughness: 0.4 }, [0.35, 0.08, 0.06])];
    const f = S.hu / 2.6, r = rng(7);
    for (const [z, y, w] of [[S.hv - 0.6 * f, 1.43 * f, 1.0 * f], [0.1, 1.95 * f, 0.9 * f]]) {
      for (let i = 0; i < 9; i++) K.add(col[i % 3], new T.CapsuleGeometry(0.025 * f * 2, 0.06 * f * 2, 3, 6), L(-w, w, i / 8), y + 0.06 * f, z, { rz: (r() - 0.5) * 0.6 });
      K.add(col[0], new T.SphereGeometry(0.06 * f * 1.6, 10, 8), 0, y + 0.16 * f, z);
      for (const sx of [-1, 1]) K.add(col[1], new T.TorusGeometry(0.12 * f * 1.5, 0.025 * f * 1.5, 6, 12, Math.PI), sx * 0.28 * f * 1.5, y + 0.08 * f, z, { ry: 0 });
    }
    K.done();
  };

  // ---------------------------------------------------------------- 高雄 大港橋
  // 2020 年啟用、跨第三船渠的人行旋轉橋（長約 110 公尺）：白色微拱的橋面，駁二那一端立著一支像白帆一樣後仰的橋塔，
  // 斜張鋼索拉住整座橋身；要讓船通過時，橋身繞著橋塔底下的轉盤水平旋轉 90 度。
  SITES.push({ region: 'south', key: 's2dagang', name: '大港橋', x: -2216.45, z: 3120.0, angle: -2.042, hu: 6.0, hv: 0.9, skip: [], pad: 0.1 });
  LM.s2dagang = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const white = c.stdMat(0.97, 0.97, 0.96, { roughness: 0.4 }, [0.45, 0.45, 0.47]);
    const deckM = c.stdMat(0.82, 0.8, 0.76, { roughness: 0.8 }, [0.2, 0.2, 0.2]);
    const glassR = c.stdMat(0.7, 0.85, 0.9, { roughness: 0.1, transparent: true, opacity: 0.45 }, [0.1, 0.2, 0.25]);
    const cableM = c.stdMat(0.85, 0.86, 0.88, { roughness: 0.3, metalness: 0.6 }, [0.5, 0.5, 0.55]);
    const lamp = c.stdMat(0.9, 0.95, 1, { roughness: 0.3 }, [0.6, 0.9, 1.2]);
    const wy = Math.max(gh(0, 0), gh(-5, 0), gh(5, 0)), D0 = wy + 0.82, X0 = -5.7, X1 = 5.3, N = 22;
    const dy = (x) => D0 + 0.14 * (1 - Math.pow((x - (X0 + X1) / 2) / ((X1 - X0) / 2), 2));
    // 橋面：一段一段的箱梁，底下流線形
    for (let i = 0; i < N; i++) {
      const xa = L(X0, X1, i / N), xb = L(X0, X1, (i + 1) / N), ya = dy(xa), yb = dy(xb), xm = (xa + xb) / 2, ym = (ya + yb) / 2, a = Math.atan2(yb - ya, xb - xa), len = xb - xa + 0.01;
      K.box(deckM, len, 0.05, 0.56, xm, ym, 0, { rz: a });
      K.box(white, len, 0.16, 0.62, xm, ym - 0.1, 0, { rz: a });
      K.box(white, len, 0.06, 0.4, xm, ym - 0.21, 0, { rz: a });
      for (const sz of [-1, 1]) { K.box(glassR, len, 0.12, 0.015, xm, ym + 0.09, sz * 0.29, { rz: a }); K.box(white, len, 0.02, 0.03, xm, ym + 0.16, sz * 0.29, { rz: a }); }
      if (i % 3 === 0) for (const sz of [-1, 1]) K.box(lamp, 0.04, 0.02, 0.02, xm, ym + 0.03, sz * 0.27);
    }
    // 轉盤與橋塔（駁二那一端）：橋塔是一片往岸上後仰、上窄下寬的白色弧形板
    const px = 5.0;
    K.cyl(white, 0.62, 0.7, D0 - wy + 0.2, 24, px, wy + (D0 - wy) / 2 - 0.15, 0);
    K.cyl(deckM, 0.6, 0.6, 0.03, 24, px, D0 + 0.03, 0);
    const mast = (t) => [px + 0.15 + 1.25 * t * t, D0 + 0.05 + 3.0 * t];
    for (let i = 0; i < 14; i++) {
      const t0 = i / 14, t1 = (i + 1) / 14, a = mast(t0), b = mast(t1), w0 = L(0.3, 0.1, t0), w1 = L(0.3, 0.1, t1), th = L(1.0, 0.14, Math.pow(t0, 0.8));
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      K.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 0);
      K.box(white, th, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.02, (w0 + w1) / 2, 0, 0, 0, { rz: ang - Math.PI / 2 });
      K.at(0, 0, 0, 0);
    }
    // 鋼索：從橋塔上段拉到橋面兩側，成扇形
    for (let k = 0; k < 8; k++) {
      const t = L(0.45, 0.95, k / 7), m = mast(t), x = L(3.6, -4.6, k / 7);
      for (const sz of [-1, 1]) K.rod(cableM, V3(m[0], m[1], sz * 0.05), V3(x, dy(x) + 0.02, sz * 0.31), 0.012);
    }
    // 另一端的橋墩
    K.cyl(white, 0.16, 0.2, D0 - wy, 12, -4.2, wy + (D0 - wy) / 2 - 0.2, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 日式宿舍群（屏東 勝利星村）
  // 日治時期的陸軍官舍：一棟棟木造平房，深色雨淋板或灰泥外牆、架高的地板、黑灰色日本瓦的四坡（寄棟）或兩坡屋頂。
  // houses：每棟 [中心 x, 中心 z, 長邊方向角, 長, 寬]（世界座標，取自資料裡原本的外框）
  const jpVillage = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(S.seed || 5);
    const woods = [c.stdMat(0.36, 0.24, 0.16, { roughness: 0.85, map: lineTex('s2_jpw', 1, 20, '#ffffff', '#8a786a', 2) }, [0.08, 0.05, 0.03]), c.stdMat(0.5, 0.36, 0.24, { roughness: 0.85, map: lineTex('s2_jpw2', 1, 20, '#ffffff', '#8a786a', 2) }, [0.1, 0.07, 0.04]), c.stdMat(0.9, 0.87, 0.8, { roughness: 0.8 }, [0.25, 0.24, 0.2])];
    const roofs = [c.stdMat(0.24, 0.25, 0.27, { roughness: 0.6, map: tileTex(), side: T.DoubleSide }, [0.04, 0.04, 0.05]), c.stdMat(0.32, 0.33, 0.36, { roughness: 0.6, map: tileTex(), side: T.DoubleSide }, [0.05, 0.05, 0.06])];
    const stone = c.stdMat(0.6, 0.58, 0.54, { roughness: 0.9 }, [0.1, 0.1, 0.09]);
    const trim = c.stdMat(0.92, 0.9, 0.84, { roughness: 0.6 }, [0.3, 0.28, 0.22]);
    const win = c.stdMat(0.22, 0.26, 0.28, { roughness: 0.3 }, [0.9, 0.72, 0.42]);
    const H = S.houses;
    for (let i = 0; i < H.length; i += 5) {
      const x = H[i] - S.x, z = H[i + 1] - S.z, a = H[i + 2], w = H[i + 3], d = H[i + 4], y = gh(x, z);
      const wall = woods[(r() * 3) | 0], roof = roofs[(r() * 2) | 0], hw = w / 2 - 0.08, hd = d / 2 - 0.08, Hh = 0.26;
      K.at(x, y, z, -a);
      K.box(stone, w - 0.1, 0.07, d - 0.1, 0, 0.0, 0);
      K.box(wall, hw * 2, Hh, hd * 2, 0, 0.035 + Hh / 2, 0, { cell: [1, Hh] });
      for (const sz of [-1, 1]) for (let k = 0; k < Math.max(2, Math.round(w / 0.45)); k++) { const xx = L(-hw + 0.18, hw - 0.18, k / (Math.max(2, Math.round(w / 0.45)) - 1)); K.box(trim, 0.2, 0.15, 0.015, xx, 0.17, sz * (hd + 0.005)); K.box(win, 0.16, 0.11, 0.02, xx, 0.17, sz * (hd + 0.01)); }
      const y1 = 0.035 + Hh, ov = 0.12, rh = Math.min(0.34, d * 0.24);
      if (r() < 0.72) K.loft(roof, SQ, [[y1 - 0.02, hw + ov, hd + ov], [y1, hw + ov, hd + ov], [y1 + rh, Math.max(0.04, hw - hd + 0.06), 0.02]]);
      else K.gable(roof, wall, { hu: hw, hv: hd + ov, h: rh, y: y1, p: 1, over: ov, ridge: roof, ridgeH: 0.03, ridgeW: 0.05 });
      // 玄關：長邊正中凸出一小間
      if (r() < 0.6) { const sz = r() < 0.5 ? 1 : -1; K.box(wall, 0.32, 0.22, 0.22, 0, 0.035 + 0.11, sz * (hd + 0.1)); K.loft(roof, SQ, [[0.26, 0.22, 0.17], [0.38, 0.02, 0.17]], { z: sz * (hd + 0.12) }); }
    }
    K.at(0, 0, 0, 0);
    K.done();
  };
  LM.s2village = jpVillage;
  SITES.push({ region: 'south', key: 's2village', name: '勝利星村', x: -159.0, z: 2449.9, angle: 0, hu: 14.8, hv: 9.5, seed: 11, houses: [-158.80,2452.20,-0.043,2.32,1.90, -165.50,2445.68,-0.071,2.31,1.40, -168.90,2445.92,-0.071,2.31,1.40, -172.50,2446.18,-0.071,2.31,1.40, -165.30,2447.98,-0.071,2.30,1.40, -168.85,2448.32,-0.071,2.21,1.40, -169.10,2442.98,-0.071,2.31,1.40, -172.40,2448.48,-0.071,2.31,1.40, -149.43,2447.60,-0.045,2.20,1.10, -152.30,2454.25,-0.091,2.11,1.10, -164.20,2455.26,-0.071,1.71,1.40, -161.20,2457.55,-0.059,1.72,1.40, -166.70,2457.96,-0.071,1.71,1.40, -166.90,2455.44,-0.071,1.71,1.40, -172.20,2458.34,-0.071,1.71,1.40, -145.27,2456.50,-0.045,2.20,1.10, -146.17,2445.40,-0.045,2.20,1.10, -149.07,2451.00,-0.045,2.20,1.10, -152.50,2451.15,0.000,2.20,1.10, -152.65,2447.75,0.000,2.10,1.10, -152.80,2443.30,-0.048,2.15,1.10, -163.90,2457.84,-0.071,1.71,1.40, -169.60,2458.14,-0.071,1.71,1.40, -169.75,2455.64,-0.071,1.81,1.40, -169.90,2453.04,-0.071,1.71,1.40, -172.80,2453.04,-0.071,1.71,1.40, -172.30,2455.86,-0.071,1.71,1.40, -146.03,2447.40,-0.045,2.20,1.10, -145.72,2450.80,-0.045,2.20,1.10, -145.53,2453.70,-0.045,2.20,1.10, -146.40,2443.00,-0.048,2.15,1.10, -146.47,2441.40,-0.045,2.20,1.10, -148.77,2456.70,-0.045,2.20,1.10, -149.47,2445.50,-0.045,2.20,1.10, -149.73,2441.50,-0.045,2.20,1.10, -149.63,2443.10,-0.045,2.20,1.10, -152.03,2456.80,-0.045,2.20,1.10, -152.73,2445.60,-0.045,2.20,1.10, -152.90,2441.65,0.000,2.20,1.10, -148.85,2454.05,-0.091,2.21,1.10, -158.60,2457.05,-0.059,1.72,1.40, -159.45,2442.60,0.000,1.70,1.40, -159.00,2447.05,-0.059,1.72,1.40, -162.15,2442.70,0.000,1.50,1.40, -165.60,2442.85,-0.071,1.50,1.40, -164.50,2452.45,1.429,1.51,1.40, -167.25,2452.85,-0.071,1.41,1.40, -161.50,2452.55,1.499,1.41,1.30, -161.02,2446.75,-0.050,2.00,0.80], skip: [[-157.67, 2451.21], [-164.42, 2444.94], [-167.8, 2445.15], [-171.44, 2445.42], [-164.19, 2447.22], [-167.75, 2447.56], [-168, 2442.21], [-171.33, 2447.74], [-148.38, 2446.99], [-151.31, 2453.65], [-163.44, 2454.54], [-160.41, 2456.79], [-165.91, 2457.22], [-166.08, 2454.65], [-171.42, 2457.57], [-144.24, 2455.87], [-145.13, 2444.8], [-148.01, 2450.41], [-151.5, 2450.55], [-151.6, 2447.16], [-151.76, 2442.67], [-163.15, 2457.07], [-168.82, 2457.36], [-168.96, 2454.86], [-169.08, 2452.26], [-171.98, 2452.28], [-171.54, 2455.11], [-144.97, 2446.83], [-144.67, 2450.27], [-144.46, 2453.13], [-145.36, 2442.42], [-145.45, 2440.79], [-147.72, 2456.12], [-148.42, 2444.93], [-148.67, 2440.89], [-148.59, 2442.49], [-150.99, 2456.24], [-151.69, 2445.04], [-151.89, 2441.07], [-147.83, 2453.44], [-157.8, 2456.29], [-158.6, 2441.88], [-158.17, 2446.33], [-161.42, 2442.03], [-164.93, 2442.15], [-163.9, 2451.67], [-166.62, 2452.05], [-160.86, 2451.78], [-160.06, 2446.31]], zone: [-159.0, 2449.9, 0.5, 0.5] });
  SITES.push({ region: 'south', key: 's2village', name: '勝利星村 成功區', x: -151.3, z: 2499.5, angle: 0, hu: 9.8, hv: 7.5, seed: 12, houses: [-154.10,2497.50,-0.395,2.62,1.52, -148.12,2497.24,-0.339,1.80,1.61, -150.32,2493.06,1.166,1.62,1.52, -145.70,2496.85,1.134,1.66,1.43, -146.50,2495.00,-0.395,1.35,1.17, -156.64,2498.52,-0.427,1.30,1.21, -156.81,2495.67,-0.349,1.30,1.17, -158.41,2496.47,-0.349,1.30,1.17, -158.63,2499.29,-0.395,1.30,1.21, -155.30,2495.10,-0.395,1.35,1.17, -147.23,2493.19,-0.395,1.30,1.21, -156.11,2501.07,-0.349,1.30,1.17, -154.30,2500.40,-0.395,1.35,1.17, -146.98,2501.09,-0.395,1.30,1.17, -142.99,2502.33,-0.349,1.30,1.17, -144.59,2503.03,-0.349,1.30,1.17, -160.07,2497.11,-0.395,1.30,1.21, -142.49,2505.13,-0.349,1.30,1.17, -144.49,2505.96,-0.395,1.30,1.12, -144.61,2500.17,-0.349,1.30,1.17], skip: [[-152.63, 2497.73], [-147.02, 2497.71], [-149.34, 2493.54], [-144.69, 2497.31], [-145.72, 2495.3], [-155.83, 2498.78], [-156.03, 2495.99], [-157.61, 2496.75], [-157.84, 2499.58], [-154.46, 2495.4], [-146.44, 2493.51], [-155.28, 2501.38], [-153.53, 2500.69], [-146.16, 2501.37], [-142.19, 2502.63], [-143.83, 2503.34], [-159.26, 2497.39], [-141.71, 2505.42], [-143.66, 2506.24], [-143.81, 2500.49]], zone: [-151.3, 2499.5, 0.5, 0.5] });

  // ---------------------------------------------------------------- 左營 蓮池潭 北極亭 玄天上帝神像
  // 蓮池潭北邊湖中的北極亭：底下是八角形的兩層廟亭與假山，上面站著高聳的玄天上帝（含基座總高約 72 公尺），
  // 右手高舉七星劍，腳邊有龜、蛇；一條長長的九曲橋從北岸接過來。
  SITES.push({ region: 'south', key: 's2xuanwu', name: '北極亭玄天上帝', x: -2088.7, z: 2384.6, angle: 0, hu: 1.2, hv: 1.2, skip: [[-2089.22, 2382.67]], pad: 0.3, far: true });
  LM.s2xuanwu = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const y0 = Math.max(gh(0, 0), 0) + 0.05;
    const yel = c.stdMat(0.95, 0.78, 0.36, { roughness: 0.55 }, [0.45, 0.32, 0.1]);
    const red = c.stdMat(0.76, 0.16, 0.1, { roughness: 0.55 }, [0.4, 0.08, 0.04]);
    const roofM = c.stdMat(0.92, 0.5, 0.16, { roughness: 0.5, side: T.DoubleSide }, [0.35, 0.16, 0.04]);
    const green = c.stdMat(0.18, 0.5, 0.36, { roughness: 0.5, side: T.DoubleSide }, [0.06, 0.18, 0.12]);
    const rock = c.stdMat(0.55, 0.5, 0.44, { roughness: 0.95, flatShading: true }, [0.1, 0.09, 0.07]);
    const gold = c.stdMat(0.95, 0.74, 0.28, { roughness: 0.35, metalness: 0.55 }, [0.6, 0.42, 0.12]);
    const robe = c.stdMat(0.96, 0.8, 0.34, { roughness: 0.45, metalness: 0.25 }, [0.55, 0.4, 0.12]);
    const sash = c.stdMat(0.78, 0.18, 0.14, { roughness: 0.5 }, [0.35, 0.07, 0.05]);
    const skin = c.stdMat(0.32, 0.22, 0.16, { roughness: 0.6 }, [0.12, 0.08, 0.05]);
    const hair = c.stdMat(0.08, 0.08, 0.09, { roughness: 0.5 }, [0.02, 0.02, 0.02]);
    const steel = c.stdMat(0.85, 0.87, 0.9, { roughness: 0.25, metalness: 0.8 }, [0.5, 0.52, 0.56]);
    const stone = c.stdMat(0.82, 0.8, 0.76, { roughness: 0.8 }, [0.2, 0.2, 0.18]);
    K.at(0, y0, 0, 0);
    // 兩層八角廟亭
    K.cyl(stone, 1.15, 1.2, 0.2, 8, 0, 0.0, 0, { flat: true });
    K.cyl(yel, 0.86, 0.86, 0.42, 8, 0, 0.31, 0, { flat: true, ry: Math.PI / 8 });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; K.cyl(red, 0.035, 0.035, 0.42, 6, Math.sin(a) * 0.96, 0.31, Math.cos(a) * 0.96); }
    K.lathe(roofM, [[1.28, 0.5], [1.15, 0.54], [0.9, 0.66], [0.72, 0.74]], 8, 0, 0, 0, { flat: true, ry: Math.PI / 8 });
    K.cyl(yel, 0.66, 0.66, 0.32, 8, 0, 0.9, 0, { flat: true, ry: Math.PI / 8 });
    K.lathe(green, [[0.98, 1.04], [0.86, 1.08], [0.62, 1.2], [0.5, 1.26]], 8, 0, 0, 0, { flat: true, ry: Math.PI / 8 });
    // 假山：一堆不規則的石頭，越往上越窄
    const r = rng(17);
    for (let i = 0; i < 22; i++) { const t = i / 22, a = r() * Math.PI * 2, rr = L(0.55, 0.1, t) * (0.6 + r() * 0.5); K.add(rock, new T.DodecahedronGeometry(L(0.42, 0.22, t) * (0.8 + r() * 0.4), 0), Math.cos(a) * rr, L(1.3, 2.0, t) + r() * 0.1, Math.sin(a) * rr, { flat: true, ry: r() * 6, sy: 0.7 }); }
    // 神像：底 2.05，高約 5
    const B = 2.05;
    K.lathe(robe, [[0.6, 0], [0.58, 0.4], [0.5, 1.2], [0.42, 2.0], [0.38, 2.5], [0.4, 2.7], [0.01, 2.72]], 24, 0, B, 0, { sz: 0.78 });
    K.lathe(sash, [[0.42, 2.38], [0.43, 2.48], [0.42, 2.58]], 24, 0, B, 0, { sz: 0.8 });
    K.box(sash, 0.14, 1.2, 0.04, 0, B + 1.75, 0.31, { rx: 0.06 });   // 垂下的腰帶
    // 胸甲與肩
    K.lathe(gold, [[0.4, 0], [0.46, 0.4], [0.48, 0.8], [0.4, 1.05], [0.01, 1.08]], 20, 0, B + 2.7, 0, { sz: 0.72 });
    K.add(robe, new T.CapsuleGeometry(0.2, 0.7, 4, 10).rotateZ(Math.PI / 2), 0, B + 3.62, 0);
    K.add(gold, new T.SphereGeometry(0.2, 10, 8), 0, B + 3.28, 0.3, { sz: 0.4 });   // 護心鏡
    // 頭：黑臉、黑髮髻、長鬚
    K.cyl(skin, 0.11, 0.13, 0.2, 10, 0, B + 3.86, 0);
    K.add(skin, new T.SphereGeometry(0.24, 14, 12), 0, B + 4.12, 0.02, { sy: 1.12 });
    K.add(hair, new T.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, B + 4.16, -0.03);
    K.cyl(gold, 0.08, 0.12, 0.2, 10, 0, B + 4.46, -0.04);
    K.add(hair, new T.ConeGeometry(0.15, 0.55, 8), 0, B + 3.74, 0.17, { rx: Math.PI + 0.25 });
    // 右手高舉七星劍
    const sh = V3(0.52, B + 3.6, 0), el = V3(0.86, B + 3.95, 0.08), hd = V3(0.9, B + 4.45, 0.12);
    const limb = (a, b, rr, mat) => { const d = b.clone().sub(a), len = d.length(); const g = new T.CapsuleGeometry(rr, len, 4, 8); g.lookAt && 0; const q = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()); const e = new T.Euler().setFromQuaternion(q, 'YXZ'); K.add(mat, g, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, { rx: e.x, ry: e.y, rz: e.z }); };
    limb(sh, el, 0.15, robe); limb(el, hd, 0.12, robe);
    K.add(skin, new T.SphereGeometry(0.1, 8, 6), hd.x, hd.y + 0.05, hd.z);
    limb(V3(hd.x, hd.y + 0.12, hd.z), V3(hd.x + 0.12, hd.y + 1.7, hd.z + 0.05), 0.035, steel);
    K.box(gold, 0.3, 0.05, 0.08, hd.x, hd.y + 0.16, hd.z);
    // 左手在胸前捏訣
    const sl = V3(-0.52, B + 3.6, 0), el2 = V3(-0.62, B + 3.05, 0.22), hd2 = V3(-0.25, B + 3.2, 0.42);
    limb(sl, el2, 0.15, robe); limb(el2, hd2, 0.12, robe); K.add(skin, new T.SphereGeometry(0.1, 8, 6), hd2.x, hd2.y, hd2.z);
    // 腳邊的龜與蛇
    K.add(green, new T.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), -0.42, B + 0.02, 0.5, { sy: 0.6 });
    K.add(green, new T.SphereGeometry(0.1, 8, 6), -0.42, B + 0.1, 0.86);
    K.add(c.stdMat(0.3, 0.55, 0.25, { roughness: 0.5 }, [0.08, 0.15, 0.06]), new T.TorusGeometry(0.22, 0.05, 6, 16).rotateX(Math.PI / 2), 0.42, B + 0.06, 0.48);
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 原臺南地方法院（司法博物館）
  // 1912 年森山松之助設計的巴洛克式法院：米白牆面、灰黑色馬薩式屋頂，正門朝北，入口上方一座高聳的圓頂，
  // 門廊是成對的愛奧尼克柱與山牆。
  SITES.push({ region: 'south', key: 's2court', name: '原臺南地方法院', x: -3064.16, z: -987.45, angle: 2.869, hu: 7.3, hv: 3.2, skip: [[-3067.94, -990.15]], pad: 0.2 });
  LM.s2court = (c, S) => {
    const K = Kit(c);
    const W = [-3067.9, -990.1, -3070.1, -990.6, -3070.7, -987.7, -3071.2, -987.8, -3071.7, -985.8, -3066.5, -984.6, -3066.2, -986.3, -3067.4, -986.5, -3067.3, -987.2, -3065.2, -986.7, -3065.2, -986.5, -3064.5, -986.4, -3063.2, -986.1, -3063.0, -986.0, -3062.9, -986.7, -3061.3, -986.3, -3060.3, -986.1, -3059.3, -985.8, -3057.9, -985.5, -3057.6, -987.1, -3059.2, -987.5, -3059.1, -987.8, -3060.6, -988.1, -3060.7, -987.9, -3062.6, -988.3, -3062.4, -988.7, -3063.7, -989.0, -3063.7, -989.3, -3064.7, -989.5, -3064.7, -989.2, -3068.0, -989.9];
    const P = toLocalPts(S, W);
    const ww = winTex('s2_court', { nx: 6, ny: 2, frame: '#efe6d2', glass: ['#3b4850', '#45535b', '#34424a'], gx: 0.55, gy: 0.42, lit: 0.5, litCols: ['#ffe7b0'], seed: 61, bandEvery: 1, band: '#ffffff' });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT);
    const trim = c.stdMat(0.97, 0.95, 0.9, { roughness: 0.6 }, [0.42, 0.4, 0.35]);
    const slate = c.stdMat(0.3, 0.33, 0.36, { roughness: 0.55, map: lineTex('s2_csl', 12, 8, '#ffffff', '#c9cfd4', 2) }, [0.05, 0.06, 0.07]);
    const win = c.stdMat(0.22, 0.27, 0.3, { roughness: 0.3 }, [0.9, 0.75, 0.45]);
    const H = 1.15;
    K.loft(wall, P, [[-0.2, 1, 1], [H, 1, 1]], { cell: [1.8, H + 0.2] });
    K.loft(trim, P, [[H, 1, 1], [H + 0.1, 1, 1]], { cap: false });
    // 馬薩式屋頂：沿外框往內退一點、往上斜
    let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; }
    K.loft(slate, P, [[H + 0.1, 1, 1], [H + 0.45, 1, 1]], { cap: false });
    K.add(slate, capShape(P), 0, H + 0.45, 0);
    // 正門（朝北 = 模型 +z）：門廊、成對的柱子、山牆；後面一座高圓頂
    const e = toLocalPts(S, [-3067.2, -989.9])[0], ex = e[0], ez = e[1];
    K.at(ex, 0, ez, 0);
    K.box(trim, 1.7, 0.18, 0.8, 0, 0.0, 0.35);
    for (const x of [-0.62, -0.46, 0.46, 0.62, -0.18, 0.18]) K.cyl(trim, 0.055, 0.065, 1.0, 12, x, 0.58, 0.62);
    K.box(trim, 1.6, 0.16, 0.5, 0, 1.16, 0.45);
    K.tris(trim, [-0.82, 1.24, 0.71, 0.82, 1.24, 0.71, 0, 1.62, 0.71, -0.82, 1.24, 0.71, 0, 1.62, 0.71, 0.82, 1.24, 0.71]);
    K.tris(slate, [-0.85, 1.22, 0.74, 0, 1.65, 0.74, 0, 1.65, 0.1, -0.85, 1.22, 0.74, 0, 1.65, 0.1, -0.85, 1.22, 0.1, 0.85, 1.22, 0.74, 0.85, 1.22, 0.1, 0, 1.65, 0.1, 0.85, 1.22, 0.74, 0, 1.65, 0.1, 0, 1.65, 0.74]);
    K.box(win, 0.4, 0.6, 0.03, 0, 0.4, 0.2);
    // 圓頂：方形鼓座、往上收的馬薩式圓頂、頂上的小塔
    const dz = -0.6;
    K.box(wall, 1.3, 0.55, 1.3, 0, H + 0.25, dz, { cell: [1.3, 0.55] });
    K.box(trim, 1.38, 0.08, 1.38, 0, H + 0.55, dz);
    K.lathe(slate, [[0.66, 0], [0.64, 0.3], [0.56, 0.62], [0.42, 0.88], [0.24, 1.04], [0.1, 1.1]], 4, 0, H + 0.58, dz, { flat: true, ry: Math.PI / 4, sx: 1.4, sz: 1.4 });
    for (const [qx, qz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) K.box(trim, 0.16, 0.24, 0.16, qx * 0.55, H + 0.82, dz + qz * 0.55);
    K.cyl(trim, 0.08, 0.1, 0.3, 8, 0, H + 1.82, dz);
    K.cyl(slate, 0.005, 0.09, 0.35, 8, 0, H + 2.13, dz);
    K.at(0, 0, 0, 0);
    // 東側另一座較小的屋頂塔（大廳上方）
    const e2 = toLocalPts(S, [-3061.5, -987.6])[0];
    K.at(e2[0], 0, e2[1], 0); K.box(wall, 0.7, 0.4, 0.7, 0, H + 0.2, 0); K.lathe(slate, [[0.5, 0], [0.42, 0.25], [0.2, 0.45], [0.02, 0.5]], 4, 0, H + 0.4, 0, { flat: true, ry: Math.PI / 4 }); K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 屏東 鵬灣跨海大橋
  // 大鵬灣出海口上的單塔斜張橋：一支往岸上後仰的白色橋塔（約 72 公尺），單面鋼索成扇形拉住跨越水道的主跨；
  // 橋面本身是地圖原本就有的高架道路，這裡只補上橋塔與鋼索。位置與方向是依水道與道路估的。
  SITES.push({ region: 'south', key: 's2dapeng', name: '鵬灣跨海大橋', x: -462.4, z: 4987.0, angle: -0.789, hu: 9, hv: 1.2, skip: [], pad: 0.1, far: true });
  LM.s2dapeng = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const white = c.stdMat(0.96, 0.96, 0.95, { roughness: 0.4 }, [0.4, 0.4, 0.42]);
    const cableM = c.stdMat(0.85, 0.86, 0.88, { roughness: 0.3, metalness: 0.6 }, [0.6, 0.6, 0.65]);
    const red = c.stdMat(0.85, 0.2, 0.15, { roughness: 0.4 }, [1.2, 0.2, 0.1]);
    const D = Math.max(gh(-12, 0), gh(12, 0), 0) + 0.8, px = 6.2;
    // 橋塔：兩片薄板在頂端相接的「人」字形，整支往 +x（岸上）後仰
    const top = (t, sd) => [px + 2.0 * t, D + 7.0 * t, sd * 0.32 * (1 - t)];
    for (const sd of [-1, 1]) for (let i = 0; i < 12; i++) {
      const a = top(i / 12, sd), b = top((i + 1) / 12, sd), w = L(0.9, 0.3, i / 12);
      const d = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), q = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), e = new T.Euler().setFromQuaternion(q, 'YXZ');
      K.add(white, new T.BoxGeometry(w, len + 0.03, 0.26), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { rx: e.x, ry: e.y, rz: e.z });
    }
    K.box(white, 0.7, D - gh(px, 0) + 0.2, 1.2, px, (D + gh(px, 0)) / 2 - 0.1, 0);
    K.add(red, new T.SphereGeometry(0.1, 8, 6), px + 2.0, D + 7.1, 0);
    // 鋼索：橋塔上段 → 主跨（-x）與後方的背索（+x）
    for (let k = 0; k < 9; k++) {
      const t = L(0.38, 0.95, k / 8), m = top(t, 0);
      K.rod(cableM, V3(m[0], m[1], 0), V3(L(4.6, -7.5, k / 8), D + 0.05, 0), 0.025);
      K.rod(cableM, V3(m[0], m[1], 0), V3(px + L(1.6, 5.4, k / 8), D + 0.05, 0), 0.025);
    }
    K.done();
  };

  // ================================================================ 第三批
  const templeMats = (c, o) => {
    const tt = tileTex();
    o = o || {};
    return {
      base: c.stdMat(0.74, 0.72, 0.68, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(...(o.wall || [0.74, 0.22, 0.15]), { roughness: 0.72 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.68, 0.13, 0.09, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(...(o.beam || [0.16, 0.4, 0.36]), { roughness: 0.55 }, [0.06, 0.15, 0.13]),
      tile: c.stdMat(...(o.tile || [0.9, 0.48, 0.16]), { roughness: 0.5, map: tt }, [0.26, 0.12, 0.03]),
      tileD: c.stdMat(...(o.tileD || [0.62, 0.28, 0.1]), { side: T.DoubleSide, roughness: 0.55 }, [0.18, 0.08, 0.02]),
      ridge: c.stdMat(...(o.ridge || [0.92, 0.66, 0.24]), { roughness: 0.45 }, [0.35, 0.24, 0.06]),
    };
  };

  // ---------------------------------------------------------------- 雲林 西螺大橋
  // 1953 年通車、全長 1,939 公尺的紅色華倫式鋼桁架橋，31 孔，跨過濁水溪；當年是遠東第一長橋。
  // 橋面是地圖原本的道路，這裡補上兩側的紅色桁架、頂上的橫撐與底下的橋墩。
  SITES.push({ region: 'south', key: 's2xiluo', name: '西螺大橋', x: -398.5, z: -10104.5, angle: 0, hu: 12, hv: 96, skip: [], pad: 0.1, far: true, zone: [0, 0, 0, 0] });
  LM.s2xiluo = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const red = c.stdMat(0.82, 0.16, 0.12, { roughness: 0.5, metalness: 0.2 }, [0.3, 0.05, 0.03]);
    const conc = c.stdMat(0.72, 0.7, 0.66, { roughness: 0.85 }, [0.1, 0.1, 0.09]);
    // 橋的中心線（南端 → 北端，世界座標），中間有兩個小轉折
    const W = [[-380.7, -10199.2], [-395.0, -10122.45], [-407.5, -10055.85], [-416.15, -10009.8]].map((q) => [q[0] - S.x, q[1] - S.z]);
    const seg = [], tot = [0];
    for (let i = 0; i + 1 < W.length; i++) { const l = Math.hypot(W[i + 1][0] - W[i][0], W[i + 1][1] - W[i][1]); seg.push(l); tot.push(tot[i] + l); }
    const LEN = tot[tot.length - 1];
    const at = (s) => { let i = 0; while (i < seg.length - 1 && s > tot[i + 1]) i++; const t = (s - tot[i]) / seg[i], a = W[i], b = W[i + 1], dx = (b[0] - a[0]) / seg[i], dz = (b[1] - a[1]) / seg[i]; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx, dz }; };
    const hA = Math.max(gh(W[0][0], W[0][1]), 0), hB = Math.max(gh(W[3][0], W[3][1]), 0);
    const deck = (s) => hA + (hB - hA) * s / LEN + 0.32 - 0.65 * (1 - SS(clamp(Math.min(s, LEN - s) / 10, 0, 1)));   // 兩端引道往下接地面
    const P = (s, side, y) => { const q = at(s); return V3(q.x - q.dz * side, deck(s) + y, q.z + q.dx * side); };
    const N = 31, sp = LEN / N, Ht = 0.95, hw = 0.5;
    for (let k = 0; k < N; k++) {
      const s0 = k * sp, s1 = (k + 1) * sp, sm = (s0 + s1) / 2;
      for (const sd of [-hw, hw]) {
        // 每孔：上弦（兩端往下收）、下弦、W 形斜桿與直桿
        const nb = 4, xs = Array.from({ length: nb + 1 }, (_, i) => L(s0, s1, i / nb));
        const top = () => Ht;
        for (let i = 0; i < nb; i++) {
          K.rod(red, P(xs[i], sd, 0), P(xs[i + 1], sd, 0), 0.05);
          K.rod(red, P(xs[i], sd, top(i)), P(xs[i + 1], sd, top(i + 1)), 0.06);
          if (i % 2 === 0) K.rod(red, P(xs[i], sd, top(i) * (i ? 1 : 0)), P(xs[i + 1], sd, top(i + 1)), 0.04); else K.rod(red, P(xs[i], sd, top(i)), P(xs[i + 1], sd, 0), 0.04);
          if (i > 0) K.rod(red, P(xs[i], sd, 0), P(xs[i], sd, top(i)), 0.03);
        }
        K.rod(red, P(s0, sd, 0), P(s0, sd, Ht), 0.05);
      }
      // 頂上的橫撐與交叉
      for (const t of [0.25, 0.5, 0.75]) K.rod(red, P(L(s0, s1, t), -hw, Ht), P(L(s0, s1, t), hw, Ht), 0.03);
      K.rod(red, P(L(s0, s1, 0.25), -hw, Ht), P(L(s0, s1, 0.75), hw, Ht), 0.02); K.rod(red, P(L(s0, s1, 0.25), hw, Ht), P(L(s0, s1, 0.75), -hw, Ht), 0.02);
      // 橋墩（每孔的接頭底下）
      const q = at(s0), g0 = gh(q.x, q.z);
      if (k > 0) { K.at(q.x, 0, q.z, Math.atan2(q.dx, q.dz)); K.box(conc, 1.3, deck(s0) - g0 + 0.3, 0.35, 0, (deck(s0) + g0) / 2 - 0.2, 0); K.at(0, 0, 0, 0); }
    }
    K.done();
  };

  // ---------------------------------------------------------------- 屏東 山川琉璃吊橋
  // 三地門與瑪家之間跨過隘寮溪的人行吊橋（2015 年，長 262 公尺）：兩端各一對門形的橋塔，主纜垂成弧線，
  // 吊索間掛滿一串串彩色的琉璃珠，是排灣族的工藝。
  SITES.push({ region: 'south', key: 's2shanchuan', name: '山川琉璃吊橋', x: 1572.55, z: 2108.7, angle: 0, hu: 4.5, hv: 14, skip: [], pad: 0.1, far: true, zone: [0, 0, 0, 0] });
  LM.s2shanchuan = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const white = c.stdMat(0.92, 0.9, 0.86, { roughness: 0.6 }, [0.2, 0.2, 0.18]);
    const steel = c.stdMat(0.35, 0.38, 0.42, { roughness: 0.4, metalness: 0.6 }, [0.1, 0.1, 0.12]);
    const deckM = c.stdMat(0.55, 0.45, 0.35, { roughness: 0.8 }, [0.1, 0.08, 0.06]);
    const beads = [[0.95, 0.75, 0.2], [0.2, 0.55, 0.85], [0.85, 0.25, 0.25], [0.3, 0.7, 0.4]].map((q) => c.stdMat(q[0], q[1], q[2], { roughness: 0.3, metalness: 0.2 }, [q[0] * 0.5, q[1] * 0.5, q[2] * 0.5]));
    const pw = [c.stdMat(0.8, 0.14, 0.1, { roughness: 0.6 }, [0.3, 0.05, 0.03]), c.stdMat(0.95, 0.75, 0.2, { roughness: 0.6 }, [0.35, 0.25, 0.05]), c.stdMat(0.1, 0.1, 0.1, { roughness: 0.6 })];
    const A = [1568.6 - S.x, 2121.5 - S.z], B = [1576.5 - S.x, 2095.9 - S.z], LEN = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / LEN, dz = (B[1] - A[1]) / LEN;
    const yA = gh(A[0], A[1]) + 0.1, yB = gh(B[0], B[1]) + 0.1;
    const P = (s, side, y) => V3(A[0] + dx * s - dz * side, y, A[1] + dz * s + dx * side);
    const sag = (s) => L(yA, yB, s / LEN) + 2.6;   // 橋面跟地圖原本畫的步道橋同高
    const Ht = 2.4, cab = (s) => sag(s) + Ht - 0.1 - (Ht - 0.6) * 4 * (s / LEN) * (1 - s / LEN);
    // 橋塔
    for (const [s, y] of [[0, yA], [LEN, yB]]) {
      const yt = sag(s) + Ht; for (const sd of [-0.62, 0.62]) { const p = P(s, sd, y); K.box(white, 0.32, yt - y + 0.6, 0.32, p.x, (yt + y) / 2 - 0.3, p.z); }
      // 門形橋塔：頂上一道橫梁，梁上是排灣族的紅、黃、黑三色紋帶與百步蛇菱形紋
      const p = P(s, 0, y); K.at(p.x, 0, p.z, Math.atan2(dx, dz));
      K.box(white, 1.6, 0.36, 0.34, 0, yt + 0.12, 0); K.box(white, 1.6, 0.16, 0.3, 0, yt - 0.75, 0);
      for (const [k, m] of [[0, pw[0]], [1, pw[1]], [2, pw[2]]]) K.box(m, 1.62, 0.07, 0.36, 0, yt + 0.02 + k * 0.08, 0);
      for (let i = 0; i < 5; i++) K.box(pw[2], 0.1, 0.1, 0.37, -0.6 + i * 0.3, yt + 0.1, 0, { rz: Math.PI / 4 });
      K.at(0, 0, 0, 0);
    }
    const n = 60;
    for (let i = 0; i < n; i++) {
      const s0 = LEN * i / n, s1 = LEN * (i + 1) / n;
      // 橋面
      const a = P((s0 + s1) / 2, 0, (sag(s0) + sag(s1)) / 2);
      K.at(a.x, a.y, a.z, Math.atan2(dx, dz)); K.box(deckM, 0.8, 0.05, s1 - s0 + 0.02, 0, 0, 0, { rx: -Math.atan2(sag(s1) - sag(s0), s1 - s0) }); K.at(0, 0, 0, 0);
      for (const sd of [-0.45, 0.45]) {
        K.rod(steel, P(s0, sd * 1.25, cab(s0)), P(s1, sd * 1.25, cab(s1)), 0.055);                 // 主纜
        K.rod(steel, P(s0, sd, sag(s0) + 0.35), P(s1, sd, sag(s1) + 0.35), 0.015);              // 扶手
        if (i % 2 === 0 && i > 0) {
          K.rod(steel, P(s0, sd * 1.25, cab(s0)), P(s0, sd, sag(s0)), 0.012);                     // 吊索
          for (let k = 1; k < 7; k++) { const t = k / 7, y = L(sag(s0), cab(s0), t); if (y - sag(s0) < 0.35) continue; const q = P(s0, sd * L(1, 1.25, t), y); K.add(beads[(i + k) % 4], new T.SphereGeometry(0.055, 8, 6), q.x, y, q.z); }
        }
      }
    }
    K.done();
  };

  // ---------------------------------------------------------------- 高雄 中鋼集團總部大樓
  // 2012 年完工、高 135 公尺：四根方形量體繞著中心排成風車形，外面是深灰色的鋼構格子，
  // 每隔八層一道錯開的「空中花園」樓層把四根串在一起。
  SITES.push({ region: 'south', key: 's2csc', name: '中鋼集團總部大樓', x: -2030.78, z: 3262.81, angle: 0, hu: 3.3, hv: 3.3, skip: [[-2032.03, 3265.85]], pad: 0.2, far: true });
  LM.s2csc = (c, S) => {
    const K = Kit(c);
    const W = [-2032.0, 3265.8, -2030.3, 3265.2, -2030.7, 3264.1, -2030.0, 3263.9, -2029.6, 3265.1, -2027.8, 3264.4, -2028.5, 3262.5, -2029.8, 3262.9, -2030.0, 3262.2, -2028.8, 3261.8, -2029.5, 3259.6, -2031.3, 3260.3, -2030.8, 3261.6, -2031.6, 3261.8, -2032.1, 3260.6, -2033.8, 3261.2, -2033.1, 3263.2, -2031.7, 3262.8, -2031.5, 3263.4, -2032.7, 3263.9];
    const P = toLocalPts(S, W);
    const gw = winTex('s2_csc', { nx: 4, ny: 4, frame: '#5c636a', glass: ['#3f5a6b', '#4a6678', '#37505f'], gx: 0.14, gy: 0.18, lit: 0.28, seed: 71 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.25, metalness: 0.4, map: gw.map, emissiveMap: gw.emis }, LIT);
    const frame = c.stdMat(0.42, 0.44, 0.46, { roughness: 0.5, metalness: 0.3 }, [0.05, 0.05, 0.06]);
    const garden = c.stdMat(0.35, 0.55, 0.3, { roughness: 0.9 }, [0.04, 0.06, 0.03]);
    const H = 13.5, B = [0, 3.4, 6.8, 10.2];
    for (let k = 0; k < 4; k++) {
      const y0 = B[k], y1 = k < 3 ? B[k + 1] - 0.3 : H;
      K.loft(glass, P, [[y0 - (k ? 0 : 0.3), 1, 1], [y1, 1, 1]], { cell: [1.6, 1.6], cap: false });
      // 外框：每一段上下一圈粗鋼梁
      K.loft(frame, P, [[y1 - 0.12, 1.03, 1.03], [y1 + 0.02, 1.03, 1.03]]);
      if (k < 3) { K.loft(frame, P, [[y1, 0.86, 0.86], [y1 + 0.3, 0.86, 0.86]]); K.add(garden, capShape(P.map((q) => [q[0] * 0.86, q[1] * 0.86])), 0, y1 + 0.31, 0); }
    }
    // 外露的鋼柱：每個轉角一根
    for (const q of P) K.box(frame, 0.12, H, 0.12, q[0] * 1.02, H / 2, q[1] * 1.02);
    K.add(frame, capShape(P), 0, H + 0.02, 0);
    K.box(frame, 1.2, 0.8, 1.2, 0, H + 0.4, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 旗津 彩虹教堂
  // 旗津海岸公園的裝置藝術：一座只有骨架的白色拱門教堂，門框內側漆成彩虹色，站在沙灘上對著台灣海峽。
  SITES.push({ region: 'south', key: 's2rainbow', name: '彩虹教堂', x: -2323.72, z: 3292.18, angle: 0.16, hu: 0.9, hv: 1.5, skip: [[-2322.78, 3293.6]], pad: 0.9 });
  LM.s2rainbow = (c, S) => {
    const K = Kit(c);
    const white = c.stdMat(0.97, 0.97, 0.96, { roughness: 0.5 }, [0.3, 0.3, 0.3]);
    const cols = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#3949ab', '#8e24aa'].map((h) => { const q = new T.Color(h); return c.stdMat(q.r, q.g, q.b, { roughness: 0.5 }, [q.r * 0.4, q.g * 0.4, q.b * 0.4]); });
    // 尖拱形的門框：白色外框、內側一圈圈彩虹色
    const arch = (z, w, h) => {
      const n = 12, pts = [];
      for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI; pts.push([Math.cos(a) * w / 2, h * 0.62 + Math.sin(a) * h * 0.38 * (1 - 0.25 * Math.abs(Math.cos(a)))]); }
      const path = [[w / 2, 0], ...pts, [-w / 2, 0]];
      for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1]; K.rod(white, V3(a[0], a[1], z), V3(b[0], b[1], z), 0.06); }
      cols.forEach((m, k) => { const s = 1 - (k + 1) * 0.07; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1]; K.rod(m, V3(a[0] * s, a[1] * (a[1] > 0.01 ? (s + 0.02) : 1), z + 0.03), V3(b[0] * s, b[1] * (b[1] > 0.01 ? (s + 0.02) : 1), z + 0.03), 0.025); } });
    };
    for (const z of [-1.3, -0.45, 0.4, 1.25]) arch(z, 1.5, 1.3);
    for (const sx of [-0.75, 0.75]) K.rod(white, V3(sx, 0.82, -1.3), V3(sx, 0.82, 1.25), 0.04);
    K.rod(white, V3(0, 1.3, -1.3), V3(0, 1.3, 1.25), 0.05);
    K.box(c.stdMat(0.85, 0.8, 0.7, { roughness: 0.9 }), 1.8, 0.06, 2.9, 0, 0.0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 東港 東隆宮
  // 東港迎王平安祭典的主廟（溫府千歲），廟前東隆街上一座金光閃閃的「黃金牌樓」：五開間、三層屋簷，全貼金箔。
  SITES.push({ region: 'south', key: 's2donglong', name: '東港東隆宮', x: -524.94, z: 4831.56, angle: Math.PI, hu: 2.6, hv: 2.3, skip: [[-526.41, 4830.24]], pad: 0.1, zone: [-524.9, 4829, 3, 5] });
  LM.s2donglong = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const m = templeMats(c);
    temple(K, m, S);
    // 黃金牌樓：在廟前（模型 +z）的東隆街上
    const gold = c.stdMat(1.0, 0.78, 0.3, { roughness: 0.35, metalness: 0.3 }, [0.5, 0.34, 0.08]);
    const goldD = c.stdMat(0.9, 0.64, 0.18, { roughness: 0.3, metalness: 0.7, side: T.DoubleSide }, [0.45, 0.3, 0.06]);
    const red = c.stdMat(0.78, 0.14, 0.1, { roughness: 0.5 }, [0.3, 0.05, 0.03]);
    const gz = 10.2, gy = gh(0, gz);
    K.at(0, gy, gz, 0);
    const xs = [-1.6, -0.95, -0.35, 0.35, 0.95, 1.6];
    for (const x of xs) { K.box(gold, 0.16, 1.5, 0.16, x, 0.75, 0); K.box(gold, 0.3, 0.12, 0.3, x, 0.06, 0); }
    K.box(red, 3.3, 0.22, 0.14, 0, 1.45, 0); K.box(gold, 0.8, 0.3, 0.16, 0, 1.75, 0.01);
    const roofT = (x, w, y, d) => { K.at(x, gy + y, gz, 0); K.skirt(goldD, { hu: w, hv: d, iu: w * 0.8, iv: 0.02, h: 0.24, lift: 0.1, ns: 3, nt: 6, fascia: gold, fasciaH: 0.03 }); K.box(gold, w * 1.7, 0.05, 0.06, 0, 0.26, 0); for (const sx of [-1, 1]) K.box(gold, 0.04, 0.14, 0.06, sx * w * 0.85, 0.32, 0, { rz: sx * 0.5 }); K.at(0, gy, gz, 0); };
    roofT(0, 0.55, 2.0, 0.45); roofT(-0.65, 0.42, 1.62, 0.4); roofT(0.65, 0.42, 1.62, 0.4); roofT(-1.3, 0.42, 1.52, 0.38); roofT(1.3, 0.42, 1.52, 0.38);
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 北門 南鯤鯓代天府
  // 全臺王爺廟的總廟（五府千歲），坐東南朝西北：寬闊的前埕、三川殿、正殿與後殿，屋頂滿是彩色剪黏。
  SITES.push({ region: 'south', key: 's2nks', name: '南鯤鯓代天府', x: -3657.68, z: -4267.78, angle: -2.2, hu: 4.2, hv: 4.3, skip: [[-3652.4, -4269.88], [-3652.09, -4270.13]], pad: 0.2 });
  LM.s2nks = (c, S) => {
    const K = Kit(c);
    const m = templeMats(c, { tile: [0.95, 0.58, 0.18], ridge: [0.2, 0.6, 0.5] });
    temple(K, m, S);
    // 東南側原本是一棟灰頂的長條殿（廟的側廂），換成同樣的紅柱黃瓦長殿
    const q = toLocalPts(S, [-3650.15, -4267.64])[0];
    K.at(q[0], 0, q[1], Math.PI / 2); hall(K, m, { hu: 2.6, hv: 0.75, H: 0.5, nu: 8, r: 0.03, ov: 0.25, gh: 0.3, swallow: true }); K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 臺南 延平郡王祠
  // 祭祀鄭成功的祠廟，1963 年改建成福州式的宮殿：紅牆紅柱、灰瓦燕尾脊，坐東朝西，前面是長長的庭園。
  SITES.push({ region: 'south', key: 's2yanping', name: '延平郡王祠', x: -2997.2, z: -970.8, angle: -Math.PI / 2 - 0.05, hu: 1.85, hv: 3.15, skip: [[-3000.36, -969.21]], pad: 0.2 });
  LM.s2yanping = (c, S) => {
    const K = Kit(c);
    temple(K, templeMats(c, { tile: [0.5, 0.52, 0.52], tileD: [0.4, 0.42, 0.42], ridge: [0.62, 0.62, 0.6], beam: [0.55, 0.12, 0.08] }), S);
    K.done();
  };

  // ---------------------------------------------------------------- 安南 四草大眾廟
  // 祭祀鎮海元帥陳酉的廟（清代古戰場旁），廟後就是四草綠色隧道的紅樹林水道。
  SITES.push({ region: 'south', key: 's2sicao', name: '四草大眾廟', x: -3741.44, z: -1326.02, angle: 0.347, hu: 1.65, hv: 2.55, skip: [[-3740.8, -1328.61]], pad: 0.2 });
  LM.s2sicao = (c, S) => {
    const K = Kit(c);
    temple(K, templeMats(c, { tile: [0.92, 0.5, 0.16] }), S);
    K.done();
  };

  // ---------------------------------------------------------------- 高雄展覽館
  // 2014 年啟用、在亞洲新灣區港邊：玻璃帷幕的展覽廳，上面罩著一片像海浪起伏的白色大屋頂，往港口那側挑出成遮陽大雨庇。
  SITES.push({ region: 'south', key: 's2kec', name: '高雄展覽館', x: -2067.65, z: 3231.0, angle: 0.34, hu: 11, hv: 7, skip: [[-2077.71, 3229.33]], pad: 0.4 });
  LM.s2kec = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const W = [-2077.7, 3229.3, -2077.7, 3231.1, -2077.8, 3232.9, -2077.9, 3234.1, -2077.7, 3234.9, -2077.4, 3235.9, -2076.7, 3237.3, -2075.9, 3238.9, -2075.1, 3239.8, -2074.2, 3240.3, -2055.8, 3233.8, -2055.6, 3232.7, -2055.5, 3231.7, -2055.7, 3230.6, -2056.1, 3229.0, -2056.9, 3227.3, -2057.4, 3226.5, -2058.2, 3225.3, -2059.1, 3224.0, -2060.4, 3222.4, -2061.3, 3221.1, -2077.9, 3226.8, -2077.8, 3227.8];
    const P = toLocalPts(S, W);
    const gw = winTex('s2_kec', { nx: 10, ny: 2, frame: '#d9dee1', glass: ['#4a6676', '#557282', '#41606f'], gx: 0.06, gy: 0.1, lit: 0.7, litCols: ['#fff1c9', '#e6f4ff'], seed: 81 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.2, metalness: 0.3, map: gw.map, emissiveMap: gw.emis }, LIT);
    const roof = c.stdMat(0.97, 0.97, 0.96, { roughness: 0.4, map: lineTex('s2_kecr', 24, 6, '#ffffff', '#dfe3e6', 2) }, [0.3, 0.3, 0.32]);
    const under = c.stdMat(0.86, 0.87, 0.88, { roughness: 0.6, side: T.DoubleSide }, [0.45, 0.42, 0.36]);
    const steel = c.stdMat(0.9, 0.9, 0.9, { roughness: 0.4, metalness: 0.4 }, [0.2, 0.2, 0.2]);
    const y0 = gh(0, 0), H = 1.1;
    K.loft(glass, P, [[y0 - 0.3, 0.97, 0.97], [y0 + H, 0.97, 0.97]], { cell: [2.5, H + 0.3] });
    // 浪形屋頂：沿長邊方向起伏三道浪，一側往外挑出
    const hu = 11.2, hv0 = -6.2, hv1 = 8.2;
    const f = (u, v) => y0 + 1.75 + 0.55 * Math.sin(u * 4.4 + v * 1.6) * (0.6 + 0.4 * v) + 0.35 * v - 0.25 * Math.abs(u) * Math.abs(u);
    K.grid(roof, (a, b) => { const u = L(-1, 1, b), v = L(0, 1, a); return [u * hu, f(u, v), L(hv0, hv1, v)]; }, 20, 60, [0, 1, 0], (a, b) => [b * 6, a * 3]);
    K.grid(under, (a, b) => { const u = L(-1, 1, b), v = L(0, 1, a); return [u * hu, f(u, v) - 0.1, L(hv0, hv1, v)]; }, 20, 60, [0, -1, 0]);
    // 撐起挑簷的細柱（樹枝狀）
    for (let i = 0; i < 7; i++) { const u = L(-0.8, 0.8, i / 6), x = u * hu, z = 7.0, yt = f(u, (z - hv0) / (hv1 - hv0)) - 0.1, yb = gh(x, z); K.rod(steel, V3(x, yb, z), V3(x, yb + (yt - yb) * 0.55, z), 0.06); for (const d of [-1, 1]) K.rod(steel, V3(x, yb + (yt - yb) * 0.55, z), V3(x + d * 0.8, yt, z + 0.4), 0.035); }
    // 屋頂與玻璃廳之間的支柱
    for (let i = 0; i < 10; i++) for (const z of [-5.2, 0, 5.0]) { const u = L(-0.85, 0.85, i / 9), v = (z - hv0) / (hv1 - hv0); K.rod(steel, V3(u * hu, y0 + H, z), V3(u * hu, f(u, v) - 0.1, z), 0.04); }
    K.done();
  };

  // ================================================================ 第四批
  // ---------------------------------------------------------------- 臺南 祀典武廟
  // 全臺唯一官祀的關帝廟（明鄭時期創建），在赤崁樓對面、民族路南側：坐南朝北，沿著永福路是一道長長的朱紅山牆，
  // 上面是層層起伏的屋脊，是府城最有名的街景之一。
  SITES.push({ region: 'south', key: 's2wumiao', name: '祀典武廟', x: -3050.05, z: -1064.95, angle: 2.656, hu: 2.4, hv: 4.7, skip: [[-3046.75, -1065.3], [-3050.8, -1069.43], [-3049.58, -1064.37], [-3047.42, -1066.53], [-3047.02, -1068.48], [-3051.5, -1063.52], [-3051.55, -1061.86], [-3053.4, -1062.03], [-3053.29, -1062.01]], pad: 0.1 });
  LM.s2wumiao = (c, S) => {
    const K = Kit(c);
    const m = templeMats(c, { tile: [0.88, 0.42, 0.16] });
    temple(K, m, S);
    // 永福路那一側（模型 +x）的朱紅長牆：高高的山牆一段一段，上緣是馬背與屋瓦
    const red = c.stdMat(0.78, 0.18, 0.12, { roughness: 0.8 }, [0.35, 0.07, 0.04]);
    const cap = c.stdMat(0.55, 0.5, 0.45, { roughness: 0.7 }, [0.08, 0.07, 0.06]);
    const x = S.hu + 0.06, n = 5;
    for (let i = 0; i < n; i++) {
      const z0 = L(-S.hv, S.hv, i / n), z1 = L(-S.hv, S.hv, (i + 1) / n), h = [0.62, 0.8, 0.95, 0.8, 0.7][i];
      K.box(red, 0.12, h, z1 - z0 + 0.01, x, h / 2, (z0 + z1) / 2, { cell: [1, 1] });
      K.box(cap, 0.2, 0.06, z1 - z0 + 0.03, x, h + 0.02, (z0 + z1) / 2);
      K.cyl(cap, 0.12, 0.12, 0.2, 12, x, h + 0.05, (z0 + z1) / 2, { rz: Math.PI / 2, thL: Math.PI, th0: Math.PI / 2 });   // 馬背
    }
    K.done();
  };

  // ---------------------------------------------------------------- 臺南 大觀音亭與祀典興濟宮
  // 並排的兩座清代廟宇：左邊大觀音亭（觀音菩薩）、右邊興濟宮（保生大帝），共用一片廟埕，朝南南西。
  SITES.push({ region: 'south', key: 's2guanyin', name: '大觀音亭‧祀典興濟宮', x: -2992.8, z: -1098.2, angle: -0.479, hu: 3.1, hv: 2.6, skip: [[-2994.18, -1101.49], [-2995.47, -1099.38], [-2995.04, -1097.35]], pad: 0.1 });
  LM.s2guanyin = (c, S) => {
    const m = templeMats(c);
    // temple() 內部會重設位移，所以兩座廟各自畫在一個子群組裡再左右擺開
    for (const sx of [-1, 1]) { const K = Kit(c), g = new T.Group(); temple(K, m, { hu: 1.4, hv: S.hv }); K.done(g); g.position.x = sx * 1.5; c.g.add(g); }
  };

  // ---------------------------------------------------------------- 臺南 運河博物館（舊臺南運河安平海關）
  // 1926 年的紅磚兩層小洋樓：白色水平飾帶、拱形窗、四坡屋頂，就在安平運河邊。
  SITES.push({ region: 'south', key: 's2canal', name: '運河博物館', x: -3445.97, z: -1089.17, angle: 0, hu: 0.6, hv: 0.65, skip: [[-3445.36, -1089.81]], pad: 0.2 });
  LM.s2canal = (c, S) => {
    const K = Kit(c);
    const bm = brickMats(c);
    const W = 1.2, D = 1.3, H = 0.78;
    K.box(bm.brick, W, H, D, 0, H / 2, 0, { cell: [1.92, 1.56] });
    for (const y of [0.02, 0.39, H]) K.box(bm.white, W + 0.04, 0.05, D + 0.04, 0, y, 0);
    K.loft(bm.roof, SQ, [[H + 0.02, W / 2 + 0.08, D / 2 + 0.08], [H + 0.34, 0.12, 0.18]]);
    // 正面中央的入口與山牆
    K.box(bm.white, 0.4, 0.5, 0.06, 0, 0.27, D / 2 + 0.03);
    K.add(bm.dark, slab(archPts(0.22, 0.36, 8), [], 0.03), 0, 0.02, D / 2 + 0.06);
    K.tris(bm.white, [-0.3, H + 0.02, D / 2 + 0.05, 0.3, H + 0.02, D / 2 + 0.05, 0, H + 0.24, D / 2 + 0.05]);
    K.done();
  };

  // ---------------------------------------------------------------- 仁德 十鼓文創園區（舊仁德糖廠）
  // 日治時期的車路墘糖廠：鏽紅色鐵皮的製糖工場、一支高聳的紅磚煙囪與舊水塔，現在是擊鼓表演的文創園區。
  SITES.push({ region: 'south', key: 's2tendrum', name: '十鼓文創園區', x: -2656.0, z: -422.55, angle: 0, hu: 2.6, hv: 2.2, skip: [[-2655.26, -422.84]], pad: 0.6 });
  LM.s2tendrum = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const rust = c.stdMat(0.62, 0.32, 0.2, { roughness: 0.8, map: lineTex('s2_rust', 24, 1, '#ffffff', '#a88d7d', 3) }, [0.12, 0.05, 0.03]);
    const brick = c.stdMat(0.6, 0.3, 0.22, { roughness: 0.9, map: lineTex('s2_tdb', 8, 20, '#ffffff', '#b89a8e', 2) }, [0.15, 0.06, 0.04]);
    const wall = c.stdMat(0.78, 0.76, 0.7, { roughness: 0.85 }, [0.15, 0.14, 0.12]);
    const win = c.stdMat(0.2, 0.22, 0.24, { roughness: 0.4 }, [0.8, 0.6, 0.35]);
    const steel = c.stdMat(0.3, 0.3, 0.32, { roughness: 0.6, metalness: 0.5 }, [0.04, 0.04, 0.04]);
    // 製糖工場：兩跨連棟的鐵皮廠房（人字頂、頂上一道高側窗）
    for (const z of [-0.6, 0.6]) {
      K.box(wall, 3.0, 0.75, 1.15, 0, 0.375, z);
      for (let i = 0; i < 6; i++) K.box(win, 0.28, 0.25, 1.17, -1.25 + i * 0.5, 0.48, z);
      K.at(0, 0, z, 0); K.gable(rust, rust, { hu: 1.55, hv: 0.62, h: 0.42, y: 0.75, p: 1, over: 0.05 }); K.box(win, 2.8, 0.1, 0.3, 0, 1.12, 0); K.gable(rust, rust, { hu: 1.4, hv: 0.18, h: 0.08, y: 1.17, p: 1, over: 0.02 }); K.at(0, 0, 0, 0);
    }
    // 紅磚煙囪：方形底座往上收成圓柱，高約 45 公尺
    const cx = 2.2, cz = -0.6, y0 = gh(cx, cz);
    K.box(brick, 0.7, 0.6, 0.7, cx, y0 + 0.3, cz, { cell: [0.7, 0.6] });
    K.cyl(brick, 0.16, 0.3, 3.9, 16, cx, y0 + 0.6 + 1.95, cz, { cell: [0.8, 1] });
    for (const y of [1.6, 3.0, 4.3]) K.cyl(steel, 0.27 - y * 0.03, 0.27 - y * 0.03, 0.05, 16, cx, y0 + y, cz);
    K.cyl(brick, 0.2, 0.17, 0.15, 16, cx, y0 + 4.55, cz);
    // 舊水塔
    const wx = 2.1, wz = 1.1, wy = gh(wx, wz);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.rod(steel, V3(wx + a * 0.25, wy, wz + b * 0.25), V3(wx + a * 0.18, wy + 1.4, wz + b * 0.18), 0.03);
    K.cyl(rust, 0.32, 0.32, 0.45, 16, wx, wy + 1.62, wz); K.lathe(rust, [[0.34, 0], [0.2, 0.15], [0.02, 0.22]], 16, wx, wy + 1.84, wz);
    K.done();
  };

  // ---------------------------------------------------------------- 高雄 國立科學工藝博物館
  // 1997 年開館的北館：長條形的白色大樓，立面是一排排白色水平遮陽板，中段鑲著一大片藍色玻璃。
  SITES.push({ region: 'south', key: 's2nstm', name: '國立科學工藝博物館', x: -1817.95, z: 2857.66, angle: 0, hu: 10, hv: 11, skip: [[-1820.06, 2851.37]], pad: 0.3 });
  LM.s2nstm = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const W = [-1820.1, 2851.4, -1821.4, 2852.4, -1822.9, 2850.5, -1822.2, 2849.8, -1821.0, 2850.0, -1820.7, 2847.1, -1827.4, 2846.2, -1828.0, 2853.1, -1827.3, 2853.1, -1825.0, 2853.3, -1824.9, 2852.2, -1823.8, 2851.3, -1822.3, 2853.2, -1823.1, 2853.8, -1823.2, 2855.3, -1823.3, 2856.0, -1823.3, 2856.6, -1823.5, 2857.9, -1823.7, 2860.8, -1820.7, 2860.9, -1819.6, 2861.0, -1818.5, 2861.1, -1817.0, 2861.1, -1816.3, 2860.6, -1815.3, 2861.9, -1815.6, 2862.3, -1815.8, 2862.6, -1816.1, 2863.9, -1815.8, 2865.6, -1815.3, 2866.3, -1815.1, 2866.7, -1813.8, 2867.6, -1812.3, 2867.9, -1810.7, 2867.5, -1809.2, 2866.2, -1808.6, 2864.3, -1808.9, 2862.7, -1809.9, 2861.3, -1811.5, 2860.5, -1813.3, 2860.5, -1813.9, 2860.7, -1814.4, 2861.1, -1815.4, 2859.9];
    const P = toLocalPts(S, W);
    const ww = winTex('s2_nstm', { nx: 12, ny: 3, frame: '#f2f3f2', glass: ['#8fa3ad', '#9bb0ba', '#5c7584'], gx: 0.08, gy: 0.62, lit: 0.4, seed: 91 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.6, map: ww.map, emissiveMap: ww.emis }, LIT);
    const blue = c.stdMat(0.25, 0.48, 0.75, { roughness: 0.15, metalness: 0.4 }, [0.05, 0.1, 0.2]);
    const roof = c.stdMat(0.86, 0.87, 0.86, { roughness: 0.7 }, [0.1, 0.1, 0.1]);
    const y0 = gh(0, 0), H = 3.2;
    K.loft(blue, P, [[y0 - 0.3, 0.995, 0.995], [y0 + 0.7, 0.995, 0.995]], { cap: false });
    K.loft(wall, P, [[y0 + 0.7, 1, 1], [y0 + H, 1, 1]], { cell: [3.6, 0.85] });
    K.loft(roof, P, [[y0 + H, 1.01, 1.01], [y0 + H + 0.12, 1.01, 1.01]]);
    // 西翼中段的大片藍玻璃與頂上的圓形塔
    const g = toLocalPts(S, [-1823.4, 2857.0])[0];
    K.box(blue, 0.3, 2.2, 3.2, g[0], y0 + 1.9, g[1]);
    const t = toLocalPts(S, [-1812.3, 2864.1])[0];
    K.cyl(blue, 2.4, 2.6, 0.6, 32, t[0], y0 + H + 0.3, t[1]); K.cyl(roof, 2.5, 2.5, 0.08, 32, t[0], y0 + H + 0.64, t[1]);
    K.done();
  };

  // ---------------------------------------------------------------- 高雄市立美術館
  // 內惟埤湖邊的美術館：淺灰白色的長形量體、一道道水平長窗，正面挑出一片大雨庇。
  SITES.push({ region: 'south', key: 's2kmfa', name: '高雄市立美術館', x: -2192.24, z: 2691.69, angle: 0, hu: 6.5, hv: 6, skip: [[-2197.65, 2694.1]], pad: 0.3 });
  LM.s2kmfa = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const W = [-2197.7, 2694.1, -2191.9, 2697.9, -2191.2, 2696.8, -2190.2, 2697.5, -2187.5, 2693.5, -2188.1, 2693.1, -2187.8, 2692.6, -2187.4, 2692.1, -2186.3, 2690.5, -2187.7, 2689.5, -2188.7, 2688.9, -2192.0, 2686.8, -2193.2, 2688.6, -2194.4, 2687.8, -2195.3, 2689.3, -2195.8, 2689.1, -2196.8, 2690.6, -2197.4, 2690.2, -2198.5, 2691.9, -2196.9, 2693.0];
    const P = toLocalPts(S, W);
    const ww = winTex('s2_kmfa', { nx: 8, ny: 2, frame: '#e4e3de', glass: ['#3a4850', '#45535b'], gx: 0.05, gy: 0.75, lit: 0.5, seed: 93 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.65, map: ww.map, emissiveMap: ww.emis }, LIT);
    const trim = c.stdMat(0.9, 0.89, 0.86, { roughness: 0.6 }, [0.2, 0.2, 0.18]);
    const glass = c.stdMat(0.3, 0.4, 0.45, { roughness: 0.2, metalness: 0.3 }, [0.22, 0.18, 0.11]);
    const y0 = gh(0, 0);
    let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; }
    K.loft(glass, P, [[y0 - 0.3, 0.98, 0.98], [y0 + 0.45, 0.98, 0.98]], { cap: false });
    K.loft(wall, P, [[y0 + 0.45, 1, 1], [y0 + 1.55, 1, 1]], { cell: [3, 0.55] });
    K.loft(trim, P, [[y0 + 1.55, 1.01, 1.01], [y0 + 1.65, 1.01, 1.01]]);
    // 中央展廳高起的天窗
    K.box(trim, 3.2, 0.5, 2.4, cx, y0 + 1.9, cz); K.box(glass, 3.0, 0.3, 2.2, cx, y0 + 2.2, cz);
    // 入口雨庇（朝東南的湖面）
    const e = toLocalPts(S, [-2187.6, 2692.4])[0];
    K.at(e[0], y0, e[1], -0.98); K.box(trim, 3.0, 0.08, 1.4, 0, 1.0, 0.7); for (const x of [-1.3, 0, 1.3]) K.cyl(trim, 0.05, 0.05, 1.0, 8, x, 0.5, 1.3); K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 義大世界購物廣場 摩天輪
  // 大樹區義大世界 outlet 頂樓的摩天輪（沿用美麗華摩天輪的造型），旁邊是歐式城堡風格的商場。
  SITES.push({ region: 'south', key: 's2edawheel', name: '義大摩天輪', x: -960.5, z: 1880.8, angle: 1.2, hu: 2, hv: 2, skip: [], far: true, zone: [0, 0, 0, 0] });
  LM.s2edawheel = (c, S) => LM.wheel(Object.assign({}, c, { h: 2.6 }), S);

  // ---------------------------------------------------------------- 嘉義 檜意森活村
  // 1914 年起阿里山林業的日式宿舍群（全臺最大的日式木造建築群）：一棟棟檜木平房與兩層樓的營林俱樂部，黑瓦屋頂。
  SITES.push({ region: 'south', key: 's2village', name: '檜意森活村', x: -470.3, z: -6474.3, angle: 0, hu: 7, hv: 8, seed: 21, houses: [-474.40, -6477.50, 0.000, 3.40, 3.20, -467.00, -6468.65, 0.000, 2.80, 1.90, -470.05, -6471.80, 0.000, 2.70, 1.60, -473.10, -6471.25, 0.000, 2.80, 1.90, -468.40, -6481.05, 0.000, 2.80, 1.30, -468.10, -6478.65, 0.000, 2.00, 1.30, -467.10, -6472.20, 0.000, 2.20, 1.20, -467.70, -6475.05, 0.000, 2.00, 1.30, -463.60, -6475.50, 0.000, 2.20, 1.20, -473.50, -6474.30, 0.000, 2.20, 1.20, -471.45, -6481.05, 0.000, 1.90, 1.30, -471.05, -6478.30, 0.000, 1.70, 1.20, -470.50, -6474.80, 0.000, 1.80, 1.20, -472.75, -6467.45, 0.000, 1.70, 1.10], skip: [[-474.58, -6477.57], [-465.75, -6469.63], [-468.89, -6472.57], [-471.96, -6472.21], [-467.13, -6481.68], [-468.87, -6478.78], [-466.14, -6472.8], [-466.81, -6475.7], [-462.62, -6476.13], [-472.52, -6474.89], [-470.56, -6481.69], [-471.93, -6478.71], [-470.8, -6475.16], [-472.02, -6467.99]], zone: [-470.3, -6474.3, 0.5, 0.5] });

  // ---------------------------------------------------------------- 高雄 駁二藝術特區（大勇區倉庫群）與駁二塔
  // 港邊的舊鐵道倉庫：長條的人字頂鐵皮倉庫，牆上滿是彩色壁畫、大鐵捲門；寬的倉庫是連續好幾跨的鋸齒屋頂。
  // houses：[中心 x, 中心 z, 長邊方向角, 長, 寬]（世界座標，取自原本的外框）
  SITES.push({ region: 'south', key: 's2pier2', name: '駁二藝術特區', x: -2236.0, z: 3095.0, angle: 0, hu: 9, hv: 10, houses: [-2230.97, 3094.35, 0.464, 7.16, 5.99, -2236.10, 3104.18, 0.450, 6.66, 2.06, -2240.15, 3091.55, 0.450, 6.44, 1.92, -2231.72, 3099.90, 0.464, 3.58, 2.95, -2234.90, 3098.10, 0.464, 3.35, 2.77, -2243.47, 3094.45, 0.440, 3.76, 1.92, -2240.15, 3096.10, 0.464, 3.35, 1.92, -2238.80, 3088.85, -1.091, 2.82, 1.88, -2236.72, 3089.80, -1.107, 2.91, 1.79], skip: [[-2226.42, 3093.26], [-2232.64, 3104.73], [-2236.82, 3092.08], [-2232.64, 3097.79], [-2232.77, 3097.62], [-2244.72, 3092.8], [-2241.23, 3094.47], [-2237.33, 3087.97], [-2235.25, 3088.94], [-2224.46, 3110.94]], zone: [-2236, 3095, 0.5, 0.5] });
  LM.s2pier2 = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), r = rng(77);
    const walls = [c.stdMat(0.9, 0.88, 0.82, { roughness: 0.8 }, [0.2, 0.2, 0.18]), c.stdMat(0.66, 0.38, 0.26, { roughness: 0.85 }, [0.15, 0.07, 0.04]), c.stdMat(0.55, 0.58, 0.6, { roughness: 0.8 }, [0.1, 0.1, 0.1])];
    const roofM = c.stdMat(0.5, 0.52, 0.54, { roughness: 0.6, metalness: 0.3, map: lineTex('s2_p2r', 30, 1, '#ffffff', '#b9bec2', 2), side: T.DoubleSide }, [0.06, 0.06, 0.07]);
    const paint = [[0.95, 0.75, 0.2], [0.2, 0.6, 0.85], [0.9, 0.3, 0.35], [0.35, 0.7, 0.4], [0.6, 0.35, 0.75]].map((q) => c.stdMat(q[0], q[1], q[2], { roughness: 0.7 }, [q[0] * 0.3, q[1] * 0.3, q[2] * 0.3]));
    const door = c.stdMat(0.28, 0.3, 0.32, { roughness: 0.6, map: lineTex('s2_p2d', 1, 12, '#ffffff', '#8a8f94', 2) }, [0.3, 0.25, 0.15]);
    const Hs = S.houses;
    for (let i = 0; i < Hs.length; i += 5) {
      const x = Hs[i] - S.x, z = Hs[i + 1] - S.z, a = Hs[i + 2], w = Hs[i + 3], d = Hs[i + 4], y = gh(x, z), Hw = 0.7 + r() * 0.2, wall = walls[(r() * 3) | 0];
      K.at(x, y, z, -a);
      K.box(wall, w, Hw, d, 0, Hw / 2 - 0.1, 0, { cell: [1, 1] });
      // 人字頂：寬的倉庫分成好幾跨
      const nb = Math.max(1, Math.round(d / 2.0)), bw = d / nb;
      for (let k = 0; k < nb; k++) { K.at(x, y, z, -a); const M = { x: 0, z: -d / 2 + bw * (k + 0.5) }; K.at(x + (-Math.sin(-a)) * 0 + Math.sin(-a) * M.z, y, z + Math.cos(-a) * M.z, -a); K.gable(roofM, wall, { hu: w / 2, hv: bw / 2, h: 0.25 + bw * 0.06, y: Hw - 0.1, p: 1, over: 0.06 }); }
      K.at(x, y, z, -a);
      // 長邊的大鐵捲門與壁畫
      for (const sz of [-1, 1]) for (let k = 0; k < Math.max(1, Math.floor(w / 1.4)); k++) {
        const xx = -w / 2 + 0.7 + k * 1.4;
        if (xx > w / 2 - 0.3) continue;
        if (r() < 0.55) K.box(door, 0.6, 0.5, 0.02, xx, 0.15, sz * (d / 2 + 0.01)); else K.box(paint[(r() * 5) | 0], 1.0, Hw * 0.75, 0.02, xx, Hw * 0.4 - 0.1, sz * (d / 2 + 0.01));
      }
    }
    K.at(0, 0, 0, 0);
    // 駁二塔：鏽色耐候鋼的格子塔，頂上一圈觀景平台
    const tp = [-2224.38 - S.x, 3110.88 - S.z], ty = gh(tp[0], tp[1]);
    const cor = c.stdMat(0.55, 0.3, 0.18, { roughness: 0.85, metalness: 0.3 }, [0.12, 0.05, 0.03]);
    const Ht = 4.2, rr = (y) => L(0.75, 0.42, y / Ht);
    for (let k = 0; k < 6; k++) {
      const a0 = k / 6 * Math.PI * 2, a1 = (k + 1) / 6 * Math.PI * 2;
      K.rod(cor, V3(tp[0] + Math.cos(a0) * rr(0), ty, tp[1] + Math.sin(a0) * rr(0)), V3(tp[0] + Math.cos(a0 + 0.5) * rr(Ht), ty + Ht, tp[1] + Math.sin(a0 + 0.5) * rr(Ht)), 0.06);
      for (let j = 0; j < 7; j++) { const y0 = j * Ht / 7, y1 = (j + 1) * Ht / 7, t0 = a0 + 0.5 * y0 / Ht, t1 = a1 + 0.5 * y1 / Ht; K.rod(cor, V3(tp[0] + Math.cos(t0) * rr(y0), ty + y0, tp[1] + Math.sin(t0) * rr(y0)), V3(tp[0] + Math.cos(t1) * rr(y1), ty + y1, tp[1] + Math.sin(t1) * rr(y1)), 0.03); }
    }
    K.cyl(cor, 0.25, 0.3, Ht, 12, tp[0], ty + Ht / 2, tp[1]);
    K.cyl(cor, 0.85, 0.7, 0.12, 6, tp[0], ty + Ht, tp[1], { flat: true });
    K.add(c.stdMat(0.6, 0.75, 0.8, { roughness: 0.1, transparent: true, opacity: 0.5 }, [0.2, 0.25, 0.3]), new T.CylinderGeometry(0.82, 0.82, 0.3, 6, 1, true), tp[0], ty + Ht + 0.2, tp[1]);
    K.done();
  };

  // ---------------------------------------------------------------- 鳳山 曹公廟
  // 紀念開鑿曹公圳的鳳山知縣曹謹：紅柱、燕尾脊的廟殿，前殿加正殿兩進。
  SITES.push({ region: 'south', key: 's2caogong', name: '曹公廟', x: -1467.91, z: 3010.04, angle: 0, hu: 1.3, hv: 0.95, skip: [[-1466.67, 3009.14]], pad: 0.15 });
  LM.s2caogong = (c, S) => {
    const K = Kit(c), m = templeMats(c);
    K.box(m.base, 2.6, 0.08, 1.9, 0, 0.0, 0);
    K.at(0, 0, 0.5, 0); hall(K, m, { hu: 1.0, hv: 0.4, H: 0.36, nu: 4, r: 0.025, ov: 0.2, gh: 0.22, swallow: true });
    K.at(0, 0, -0.35, 0); hall(K, m, { hu: 1.1, hv: 0.5, y0: 0.12, H: 0.44, nu: 5, r: 0.028, ov: 0.24, gh: 0.3, swallow: true, dbl: true, H2: 0.12 });
    K.at(0, 0, 0, 0);
    K.done();
  };

})();
