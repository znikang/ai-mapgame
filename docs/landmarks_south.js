// 地標的細緻造型（south 區）。用法同 landmarks.js：在 LM 加造型函式、在 SITES 加位置（region 一定要是 'south'）。
// 工具都從 landmarks.js 的 window.TT_LMKIT 拿；這個檔出錯只會影響這一區的新地標。
(() => {
  const T = window.THREE, X = window.TT_LMKIT, LM = window.TT_LM, SITES = window.TT_LM_SITES;
  if (!T || !X || !LM || !SITES) return;
  const { Kit, winTex, tileTex, lineTex, mkTex, rng, chamfer, notch, SQ, face, bbox, LIT, L, V3, hall, temple, brickMats, cupola, block } = X;

  const SS = (z) => z * z * (3 - 2 * z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const OCT = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)]);

  // ---------------------------------------------------------------- 衛武營國家藝術文化中心
  // 一整片起伏的鋼板大屋頂罩住四個表演廳，屋頂中間像榕樹氣根一樣往下彎到地面，底下是開放的「榕樹廣場」。
  SITES.push({ region: 'south', key: 'weiwuying', name: '衛武營國家藝術文化中心', x: -1616.2, z: 3063.83, angle: -0.343, hu: 11.15, hv: 7.75, skip: [[-1603.1, 3060.15]] });
  LM.weiwuying = (c, S) => {
    const K = Kit(c), hu = S.hu, hv = S.hv;
    const roof = c.stdMat(0.82, 0.84, 0.86, { roughness: 0.35, metalness: 0.35, map: lineTex('s_wwy', 14, 10, '#ffffff', '#c4c9cf', 2) }, [0.18, 0.19, 0.21]);
    const under = c.stdMat(0.93, 0.92, 0.9, { side: T.DoubleSide, roughness: 0.6 }, [0.55, 0.5, 0.42]);
    const wall = c.stdMat(0.9, 0.9, 0.88, { roughness: 0.55 }, [0.3, 0.3, 0.3]);
    const gw = winTex('s_wwyg', { nx: 10, ny: 3, frame: '#9aa4aa', glass: ['#3d5a6c', '#46647a', '#365264'], gx: 0.05, gy: 0.08, lit: 0.7, litCols: ['#fff1c9', '#ffe2a0'], seed: 7 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.2, metalness: 0.3, map: gw.map, emissiveMap: gw.emis }, LIT);
    const ROOTS = [[-0.12, 0.08], [0.24, -0.06], [0.02, 0.5]];
    const f = (u, v) => {
      const e = Math.max(Math.abs(u), Math.abs(v) * 1.05);
      let y = 3.0 + 0.75 * Math.sin(u * 2.6 + 0.4) + 0.5 * Math.cos(v * 2.2 - u * 1.6) + 0.22 * Math.sin(u * 5.2 + v * 3.1);
      y *= 1 - (0.38 + 0.22 * Math.sin(u * 3.3 + v * 2.1 + 1)) * SS(clamp((e - 0.68) / 0.32, 0, 1));
      for (const [a, b] of ROOTS) { const d = Math.hypot((u - a) * 1.3, v - b); y *= 1 - 0.93 * Math.exp(-Math.pow(d / 0.13, 2)); }
      return y;
    };
    const NX = 64, NZ = 44;
    K.grid(roof, (s, t) => { const u = L(-1, 1, t), v = L(-1, 1, s); return [u * hu, f(u, v), v * hv]; }, NZ, NX, [0, 1, 0], (s, t) => [t * 2.2, s * 1.6]);
    K.grid(under, (s, t) => { const u = L(-1, 1, t), v = L(-1, 1, s); return [u * hu * 0.995, f(u, v) - 0.12, v * hv * 0.995]; }, NZ, NX, [0, -1, 0]);
    // 屋簷邊緣：上下兩層之間補一圈
    const P = [], edge = (ax, az, bx, bz) => { for (let i = 0; i < 40; i++) { const u0 = L(ax, bx, i / 40), v0 = L(az, bz, i / 40), u1 = L(ax, bx, (i + 1) / 40), v1 = L(az, bz, (i + 1) / 40), y0 = f(u0, v0), y1 = f(u1, v1); P.push(u0 * hu, y0, v0 * hv, u1 * hu, y1, v1 * hv, u1 * hu, y1 - 0.12, v1 * hv, u0 * hu, y0, v0 * hv, u1 * hu, y1 - 0.12, v1 * hv, u0 * hu, y0 - 0.12, v0 * hv); } };
    edge(-1, 1, 1, 1); edge(1, -1, -1, -1); edge(1, 1, 1, -1); edge(-1, -1, -1, 1);
    K.tris(roof, P);
    // 四個廳：曲面的白牆往上接到屋頂下緣，靠廣場那一面是玻璃
    for (const [cx, cz, w, d] of [[-0.55, -0.42, 0.34, 0.4], [0.58, -0.38, 0.3, 0.42], [0.56, 0.5, 0.26, 0.3], [-0.6, 0.52, 0.22, 0.26]]) {
      const top = Math.min(f(cx - w, cz), f(cx + w, cz), f(cx, cz - d), f(cx, cz + d), f(cx, cz)) - 0.14;
      K.loft(wall, chamfer(0.35), [[-0.1, w * hu, d * hv], [top * 0.55, w * hu * 1.03, d * hv * 1.03], [top, w * hu * 0.98, d * hv * 0.98]], { x: cx * hu, z: cz * hv });
      K.box(glass, w * hu * 1.2, top * 0.5, 0.06, cx * hu, top * 0.25, (cz - Math.sign(cz) * d * 1.02) * hv, { cell: [w * hu * 1.2 / 3, top * 0.5] });
    }
    // 氣根：屋頂彎下來接地的地方，用一圈喇叭形的柱腳收尾
    for (const [a, b] of ROOTS) K.lathe(under, [[0.75, 0], [0.45, 0.12], [0.3, 0.3], [0.36, 0.55]], 18, a * hu, -0.02, b * hv);
    K.done();
  };

  // ---------------------------------------------------------------- 左營蓮池潭龍虎塔
  // 湖上兩座黃牆紅瓦的八角七層塔，西側各有一條龍、一隻老虎（從龍口進、虎口出），再用九曲橋接回岸邊。
  SITES.push({ region: 'south', key: 'longhu', name: '龍虎塔', x: -2128.04, z: 2427.37, angle: 1.234, hu: 1.9, hv: 3.6, skip: [[-2127.84, 2428.5], [-2127.24, 2425.99], [-2128.79, 2426.12], [-2129.27, 2427.39]], pad: 0.2 });
  LM.longhu = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), y0 = gh(0, 0) + 0.02;
    const yel = c.stdMat(0.93, 0.74, 0.32, { roughness: 0.6 }, [0.5, 0.36, 0.1]);
    const red = c.stdMat(0.74, 0.16, 0.1, { roughness: 0.55 }, [0.5, 0.1, 0.05]);
    const roofM = c.stdMat(0.9, 0.42, 0.14, { roughness: 0.5, side: T.DoubleSide }, [0.4, 0.15, 0.03]);
    const stone = c.stdMat(0.78, 0.76, 0.7, { roughness: 0.85 }, [0.2, 0.2, 0.18]);
    const green = c.stdMat(0.22, 0.56, 0.3, { roughness: 0.5 }, [0.06, 0.2, 0.1]);
    const tig = c.stdMat(0.95, 0.62, 0.15, { roughness: 0.55 }, [0.4, 0.22, 0.04]);
    const dark = c.stdMat(0.15, 0.06, 0.05, { roughness: 0.8 }, [0.05, 0.02, 0.01]);
    const gold = c.stdMat(0.9, 0.72, 0.3, { roughness: 0.35, metalness: 0.6 }, [0.5, 0.36, 0.1]);
    K.at(0, y0, 0, 0);
    for (const sx of [-1, 1]) {
      const x = sx * 1.02;
      K.loft(stone, OCT, [[-0.6, 0.82], [0.12, 0.82], [0.14, 0.86]], { x });                                // 湖上的八角平臺
      let y = 0.14, r = 0.6;
      for (let f = 0; f < 7; f++) {
        const h = f ? 0.24 : 0.3;
        K.loft(yel, OCT, [[y, r], [y + h, r]], { x, cell: [0.3, 0.3] });
        for (const [cx, cz] of OCT) K.cyl(red, 0.022, 0.022, h, 6, x + cx * r * 1.04, y + h / 2, cz * r * 1.04);
        y += h;
        K.loft(roofM, OCT, [[y + 0.02, r + 0.2], [y, r + 0.24], [y + 0.12, r * 0.92]], { x });
        y += 0.08; r -= 0.045;
      }
      K.loft(roofM, OCT, [[y, r + 0.24], [y + 0.3, 0.04]], { x });
      K.cyl(gold, 0.012, 0.05, 0.36, 8, x, y + 0.44, 0);
      K.add(gold, new T.SphereGeometry(0.05, 10, 8), x, y + 0.28, 0);
      // 龍（x>0：從岸邊看過去在左、北邊）與虎（右、南邊）：從塔身往西伸出的身體，頭朝西、張開大口當入口
      const body = sx > 0 ? green : tig, n = 9;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), z = L(-0.55, -1.55, t), yy = 0.2 + Math.sin(t * Math.PI) * 0.35, rr = L(0.2, 0.24, Math.sin(t * Math.PI));
        K.add(body, new T.SphereGeometry(rr, 12, 8), x + Math.sin(t * 6) * 0.08 * sx, yy, z, { sx: 1, sy: 0.85 });
        if (sx < 0 && i % 2) K.box(dark, rr * 2.02, 0.04, 0.05, x + Math.sin(t * 6) * 0.08, yy + rr * 0.2, z);   // 虎紋
      }
      const hz = -1.8;
      K.box(body, 0.6, 0.5, 0.5, x, 0.42, hz);                                                            // 頭
      K.box(dark, 0.36, 0.3, 0.06, x, 0.32, hz - 0.25);                                                   // 張開的嘴
      K.box(red, 0.5, 0.06, 0.18, x, 0.2, hz - 0.3);                                                      // 舌頭（門口）
      for (const ex of [-1, 1]) { K.add(gold, new T.SphereGeometry(0.06, 8, 6), x + ex * 0.18, 0.62, hz - 0.24); K.box(body, 0.06, 0.24, 0.06, x + ex * 0.2, 0.78, hz + 0.05, { rx: -0.4 }); }
      if (sx > 0) for (const ex of [-1, 1]) K.cyl(gold, 0.01, 0.03, 0.4, 6, x + ex * 0.14, 0.86, hz + 0.1, { rx: -0.6, rz: ex * 0.3 });   // 龍角
      K.at(0, y0, 0, 0);
    }
    K.box(stone, 1.3, 0.06, 0.22, 0, 0.12, 0); for (const ex of [-1, 1]) K.box(red, 1.3, 0.05, 0.02, 0, 0.17, ex * 0.1);   // 兩塔之間的橋
    K.done();
  };

  // ---------------------------------------------------------------- 奇美博物館
  // 白色的西洋古典建築：中央穹頂、六柱山牆門廊、左右兩翼；門前是廣場，廣場外過一座奧林帕斯橋，再往外是阿波羅噴泉。
  SITES.push({ region: 'south', key: 'chimei', name: '奇美博物館', x: -2805.05, z: -381.2, angle: -Math.PI / 2, hu: 8.2, hv: 8.6, skip: [[-2813.36, -384.24]] });
  LM.chimei = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const wall = c.stdMat(0.95, 0.93, 0.88, { roughness: 0.6, map: lineTex('s_cm', 18, 6, '#ffffff', '#e2ddd2', 2) }, [0.45, 0.42, 0.36]);
    const trim = c.stdMat(0.98, 0.97, 0.94, { roughness: 0.5 }, [0.5, 0.48, 0.42]);
    const roofM = c.stdMat(0.55, 0.6, 0.62, { roughness: 0.5 }, [0.12, 0.13, 0.14]);
    const domeM = c.stdMat(0.9, 0.88, 0.82, { roughness: 0.4 }, [0.45, 0.42, 0.36]);
    const gold = c.stdMat(0.88, 0.72, 0.32, { roughness: 0.35, metalness: 0.6 }, [0.5, 0.36, 0.1]);
    const win = c.stdMat(0.2, 0.26, 0.3, { roughness: 0.3 }, [0.6, 0.5, 0.3]);
    const water = c.stdMat(0.3, 0.55, 0.68, { roughness: 0.1, metalness: 0.2 }, [0.05, 0.12, 0.18]);
    const pal = (x, z, w, d, h) => {
      K.box(wall, w, h, d, x, h / 2 - 0.3, z, { cell: [w / 6, h] });
      K.box(trim, w + 0.12, 0.12, d + 0.12, x, h - 0.3 + 0.06, z);
      K.box(trim, w + 0.06, 0.25, d + 0.06, x, 0.1 - 0.3 + 0.125, z);
      K.loft(roofM, SQ, [[h - 0.18, w / 2 - 0.05, d / 2 - 0.05], [h + 0.3, w / 2 - 0.5, d / 2 - 0.5]], { x, z });
    };
    K.box(trim, 15.6, 0.5, 9.4, 0, -0.05, -0.6);                                                          // 基座
    pal(-5.4, -0.6, 4.6, 8.4, 1.75); pal(5.4, -0.6, 4.6, 8.4, 1.75); pal(0, -1.2, 6.6, 8.6, 2.1);
    // 正面窗列
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const x = sx * (3.6 + i * 0.66); K.box(win, 0.26, 0.6, 0.05, x, 0.75, 3.62); K.box(trim, 0.4, 0.06, 0.08, x, 1.1, 3.63); }
    // 門廊：六根科林斯柱、山牆
    const pz = 3.75;
    K.box(trim, 4.6, 0.2, 1.5, 0, 0.3, pz);
    for (let i = 0; i < 6; i++) { const x = L(-1.9, 1.9, i / 5); K.cyl(trim, 0.15, 0.17, 1.9, 14, x, 1.35, pz + 0.55); K.box(trim, 0.42, 0.12, 0.42, x, 2.36, pz + 0.55); }
    K.box(trim, 4.6, 0.35, 1.5, 0, 2.58, pz);
    K.tris(trim, [-2.35, 2.75, pz + 0.76, 2.35, 2.75, pz + 0.76, 0, 3.55, pz + 0.76, -2.35, 2.75, pz + 0.76, 0, 3.55, pz + 0.76, 2.35, 2.75, pz + 0.76]);
    K.tris(roofM, [-2.4, 2.73, pz + 0.8, 0, 3.6, pz + 0.8, 0, 3.6, pz - 0.8, -2.4, 2.73, pz + 0.8, 0, 3.6, pz - 0.8, -2.4, 2.73, pz - 0.8, 2.4, 2.73, pz + 0.8, 2.4, 2.73, pz - 0.8, 0, 3.6, pz - 0.8, 2.4, 2.73, pz + 0.8, 0, 3.6, pz - 0.8, 0, 3.6, pz + 0.8]);
    K.box(win, 1.0, 1.3, 0.05, 0, 0.95, pz - 0.7);
    // 鼓座與穹頂、頂上的雕像
    K.cyl(trim, 2.05, 2.15, 0.3, 32, 0, 2.05, -1.2);
    K.cyl(wall, 1.85, 1.85, 0.9, 32, 0, 2.65, -1.2, { cell: [0.4, 0.9] });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.cyl(trim, 0.07, 0.07, 0.9, 8, Math.cos(a) * 1.92, 2.65, -1.2 + Math.sin(a) * 1.92); }
    K.cyl(trim, 2.0, 2.0, 0.14, 32, 0, 3.17, -1.2);
    K.lathe(domeM, [[1.85, 0], [1.78, 0.45], [1.55, 0.95], [1.15, 1.35], [0.6, 1.6], [0.25, 1.66], [0.01, 1.67]], 32, 0, 3.24, -1.2);
    K.cyl(trim, 0.28, 0.32, 0.45, 12, 0, 5.1, -1.2);
    K.add(gold, new T.SphereGeometry(0.12, 10, 8).scale(1, 2.4, 1), 0, 5.55, -1.2);
    // 廣場兩側的弧形柱廊
    for (const sx of [-1, 1]) for (let i = 0; i <= 10; i++) { const a = L(0.15, 1.25, i / 10), x = sx * (2.6 + Math.sin(a) * 4.2), z = 5.3 + Math.cos(a) * 4.2 * 0.8 + 1.2; const y = gh(x, z); K.cyl(trim, 0.08, 0.09, 1.0, 10, x, y + 0.5, z); if (i < 10) { const a2 = L(0.15, 1.25, (i + 1) / 10), x2 = sx * (2.6 + Math.sin(a2) * 4.2), z2 = 5.3 + Math.cos(a2) * 4.2 * 0.8 + 1.2; K.at((x + x2) / 2, y + 1.05, (z + z2) / 2, Math.atan2(x2 - x, z2 - z)); K.box(trim, 0.22, 0.14, Math.hypot(x2 - x, z2 - z) + 0.05, 0, 0, 0); K.at(0, 0, 0, 0); } }
    // 奧林帕斯橋：白色石拱橋，欄杆上有雕像
    const bz0 = 21.9, bz1 = 34, by = Math.max(gh(0, bz0), gh(0, bz1));
    const NB = 16;
    for (let i = 0; i < NB; i++) {
      const t0 = i / NB, t1 = (i + 1) / NB, z0 = L(bz0, bz1, t0), z1 = L(bz0, bz1, t1), y0 = by + Math.sin(t0 * Math.PI) * 0.45, y1 = by + Math.sin(t1 * Math.PI) * 0.45;
      K.at(0, (y0 + y1) / 2, (z0 + z1) / 2, 0);
      K.box(trim, 1.4, 0.18, z1 - z0 + 0.02, 0, 0.1, 0, { rx: -Math.atan2(y1 - y0, z1 - z0) });
      for (const sx of [-1, 1]) K.box(trim, 0.08, 0.22, z1 - z0 + 0.02, sx * 0.66, 0.3, 0, { rx: -Math.atan2(y1 - y0, z1 - z0) });
      K.at(0, 0, 0, 0);
      if (i % 3 === 1) for (const sx of [-1, 1]) { K.box(trim, 0.16, 0.22, 0.16, sx * 0.66, y0 + 0.48, z0); K.add(trim, new T.CapsuleGeometry(0.05, 0.16, 3, 8), sx * 0.66, y0 + 0.7, z0); }
    }
    for (const t of [0.1, 0.5, 0.9]) K.cyl(trim, 0.25, 0.3, 1.0, 12, 0, by - 0.4 + Math.sin(t * Math.PI) * 0.45, L(bz0, bz1, t));
    // 阿波羅噴泉
    const fz = 38.15, fy = gh(0, fz);
    K.cyl(trim, 2.0, 2.05, 0.3, 36, 0, fy + 0.15, fz);
    K.cyl(water, 1.85, 1.85, 0.04, 36, 0, fy + 0.27, fz);
    K.cyl(trim, 0.5, 0.65, 0.5, 16, 0, fy + 0.5, fz);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; K.add(gold, new T.CapsuleGeometry(0.1, 0.28, 3, 8), Math.cos(a) * 0.75, fy + 0.55, fz + Math.sin(a) * 0.75, { rz: Math.cos(a) * 0.5, rx: -Math.sin(a) * 0.5 }); }
    K.add(gold, new T.CapsuleGeometry(0.12, 0.42, 3, 8), 0, fy + 1.1, fz);
    K.add(gold, new T.SphereGeometry(0.09, 8, 6), 0, fy + 1.48, fz);
    K.done();
  };

  // ---------------------------------------------------------------- 安平古堡（熱蘭遮城）
  // 紅磚城基原本就有（遠景地標資料裡的矮平臺）；這裡換掉上面那棟：白牆紅瓦的二層洋樓（日治時期的海關宿舍，現在是文物館）
  // 加上旁邊的白色瞭望塔。西南方再補一段長滿榕樹根的荷蘭時代紅磚殘牆。
  SITES.push({ region: 'south', key: 'anping', name: '安平古堡', x: -3484.93, z: -1120.16, angle: 0.4, hu: 1.3, hv: 1.3, skip: [[-3483.53, -1119.49], [-3481.65, -1120.83], [-3476.79, -1126.05], [-3476.96, -1124.7], [-3477.3, -1124.38]], zone: [-3479.5, -1122.5, 7.5, 6.5] });
  LM.anping = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const wall = c.stdMat(0.96, 0.95, 0.92, { roughness: 0.6 }, [0.45, 0.43, 0.38]);
    const roofM = c.stdMat(0.72, 0.2, 0.12, { roughness: 0.55 }, [0.3, 0.07, 0.04]);
    const brick = c.stdMat(0.6, 0.28, 0.2, { roughness: 0.9, map: lineTex('s_ap', 6, 14, '#ffffff', '#bfa094', 2) }, [0.2, 0.08, 0.05]);
    const win = c.stdMat(0.24, 0.3, 0.32, { roughness: 0.3 }, [0.6, 0.5, 0.3]);
    const leaf = c.stdMat(0.22, 0.42, 0.2, { roughness: 0.8, flatShading: true }, [0.03, 0.06, 0.03]);
    const bark = c.stdMat(0.4, 0.33, 0.26, { roughness: 0.9 }, [0.05, 0.04, 0.03]);
    const y0 = Math.max(gh(0, 0), 0.32);
    K.at(0, y0, 0, 0);
    // 洋樓：兩層、四坡紅瓦屋頂、正面一排窗（西邊這棟是熱蘭遮城博物館，城基上那棟是文物陳列館）
    const house = (x, y, z, w, d, h) => {
      K.box(wall, w, h, d, x, y + h / 2, z);
      K.box(wall, w + 0.08, 0.05, d + 0.08, x, y + h / 2, z);
      K.loft(roofM, SQ, [[y + h, w / 2 + 0.1, d / 2 + 0.1], [y + h + 0.02, w / 2 + 0.1, d / 2 + 0.1], [y + h + 0.34, Math.max(0.05, w / 2 - 0.5), Math.max(0.05, d / 2 - 0.5)]], { x, z });
      const n = Math.max(2, Math.round(w / 0.34));
      for (let i = 0; i < n; i++) { const xx = x + L(-w / 2 + 0.17, w / 2 - 0.17, i / (n - 1)); for (const yy of h > 0.5 ? [0.17, 0.53] : [0.2]) K.box(win, 0.16, 0.22, 0.03, xx, y + yy, z + d / 2 + 0.01); }
    };
    house(-0.15, 0, 0.1, 1.7, 1.2, 0.72);
    // 紅磚城基（取代遠景資料裡那塊白色的矮平臺；外框是原資料的世界座標，換成模型座標）
    const W = [-3481.7, -1120.8, -3480.9, -1119.2, -3478.3, -1119.9, -3477.5, -1119.4, -3477.1, -1118.1, -3475.6, -1118.3, -3474.5, -1118.8, -3472.0, -1119.5, -3472.1, -1120.0, -3472.3, -1119.9, -3472.7, -1121.1, -3472.3, -1121.2, -3472.6, -1122.3, -3475.3, -1127.9, -3475.9, -1128.1, -3478.3, -1127.5, -3478.1, -1126.7, -3480.5, -1126.0, -3481.7, -1123.9, -3482.6, -1123.4];
    const cs = Math.cos(S.angle), sn = Math.sin(S.angle), PR = [];
    for (let i = 0; i < W.length; i += 2) { const dx = W[i] - S.x, dz = W[i + 1] - S.z; PR.push([dx * cs - dz * sn, dx * sn + dz * cs]); }
    let pc = [0, 0]; for (const q of PR) { pc[0] += q[0] / PR.length; pc[1] += q[1] / PR.length; }
    const pgy = gh(pc[0], pc[1]) - 0.3;
    K.at(0, 0, 0, 0);
    K.loft(brick, PR, [[pgy, 1, 1], [pgy + 0.62, 1, 1]], { cell: [0.6, 0.6], cap: false });
    K.loft(brick, PR.map((q) => [pc[0] + (q[0] - pc[0]) * 0.985, pc[1] + (q[1] - pc[1]) * 0.985]), [[pgy + 0.62, 1, 1], [pgy + 0.68, 1, 1]], { cell: [0.6, 0.6], cap: false });
    const sh = new T.Shape(PR.map((q) => new T.Vector2(q[0], -q[1])));
    K.add(c.stdMat(0.72, 0.68, 0.6, { roughness: 0.9 }, [0.1, 0.08, 0.06]), new T.ShapeGeometry(sh).rotateX(-Math.PI / 2), 0, pgy + 0.64, 0);
    // 城基上的草地與老樹（城基頂上原本是紅磚色的平面，看起來像一大塊紅板子）
    const grassM = c.stdMat(0.42, 0.6, 0.3, { roughness: 0.95 }, [0.03, 0.05, 0.02]);
    for (const [x, z, w, d] of [[5.6, 1.6, 3.0, 2.2], [5.0, -1.6, 2.4, 1.6], [10.4, 1.8, 1.6, 1.4]]) K.box(grassM, w, 0.02, d, x, pgy + 0.655, z);
    for (const [x, z] of [[4.6, 2.4], [6.6, 2.0], [5.0, -2.2], [11.0, 2.4], [6.2, -0.6]]) { K.cyl(bark, 0.05, 0.08, 0.6, 6, x, pgy + 0.95, z); K.add(leaf, new T.IcosahedronGeometry(0.45, 1).scale(1.1, 0.8, 1.1), x, pgy + 1.4, z); }
    // 城基上的文物陳列館與瞭望塔
    const ty = pgy + 0.68;
    house(8.5, ty, 0.45, 1.6, 1.4, 0.4);
    // 瞭望塔：方形三層，頂上紅色圓頂與白色欄杆
    const tx = 9.55, tz = -0.75;
    K.box(wall, 0.62, 1.4, 0.62, tx, 0.7 + ty, tz);
    K.box(wall, 0.7, 0.06, 0.7, tx, 1.4 + ty, tz);
    K.cyl(wall, 0.26, 0.28, 0.24, 12, tx, 1.55 + ty, tz);
    K.lathe(roofM, [[0.32, 0], [0.3, 0.1], [0.22, 0.2], [0.1, 0.26], [0.01, 0.27]], 16, tx, 1.67 + ty, tz);
    K.cyl(wall, 0.008, 0.012, 0.25, 6, tx, 2.0 + ty, tz);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; K.box(wall, 0.025, 0.08, 0.025, tx + Math.cos(a) * 0.32, 1.47 + ty, tz + Math.sin(a) * 0.32); }
    for (const y of [0.3, 0.75, 1.15]) for (const [ax, az] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) K.box(win, ax ? 0.03 : 0.12, 0.2, az ? 0.03 : 0.12, tx + ax * 0.31, y + ty, tz + az * 0.31);
    // 荷蘭時代的城牆殘跡（西南方），被老榕樹的氣根包住
    K.at(-0.47, gh(-0.47, -9.06), -9.06, -0.4);
    K.box(brick, 3.4, 0.65, 0.35, 0, 0.32, 0, { cell: [0.6, 0.6] });
    for (let i = 0; i < 5; i++) K.box(brick, 0.3, 0.2, 0.4, L(-1.5, 1.5, i / 4), 0.72, 0, { cell: [0.6, 0.6] });
    K.cyl(bark, 0.12, 0.2, 0.9, 8, 0.6, 0.45, 0.25);
    for (let i = 0; i < 6; i++) K.cyl(bark, 0.02, 0.03, 0.7, 5, 0.6 + Math.cos(i) * 0.35, 0.35, 0.25 + Math.sin(i) * 0.25, { rz: Math.cos(i) * 0.3 });
    K.add(leaf, new T.IcosahedronGeometry(0.8, 1).scale(1.2, 0.65, 1), 0.6, 1.25, 0.25);
    K.done();
  };

  // 世界座標的外框 → 模型座標（以 S.x/S.z 為原點、轉 S.angle）
  const toLocalPts = (S, W) => { const cs = Math.cos(S.angle), sn = Math.sin(S.angle), P = []; for (let i = 0; i < W.length; i += 2) { const dx = W[i] - S.x, dz = W[i + 1] - S.z; P.push([dx * cs - dz * sn, dx * sn + dz * cs]); } return P; };
  const capShape = (P) => new T.ShapeGeometry(new T.Shape(P.map((q) => new T.Vector2(q[0], -q[1])))).rotateX(-Math.PI / 2);

  // ---------------------------------------------------------------- 國立臺灣文學館（舊臺南州廳）
  // 1916 年的巴洛克式官廳：L 形的兩翼，米白牆面與白色飾帶，灰藍色的馬薩式屋頂；轉角是主入口，上面頂著一座圓頂。
  SITES.push({ region: 'south', key: 'tnlit', name: '國立臺灣文學館', x: -3031.4, z: -1014.45, angle: 0, hu: 3.8, hv: 4.4, skip: [[-3031.86, -1012.88]] });
  LM.tnlit = (c, S) => {
    const K = Kit(c);
    const W = [-3031.9, -1012.9, -3032.1, -1010.6, -3028.5, -1010.2, -3028.4, -1011.6, -3028.2, -1011.5, -3028.1, -1012.8, -3028.4, -1012.8, -3028.1, -1015.7, -3027.8, -1015.9, -3027.9, -1016.2, -3028.2, -1016.4, -3028.5, -1016.2, -3029.2, -1016.8, -3028.9, -1017.1, -3029.4, -1017.7, -3029.7, -1017.4, -3030.7, -1018.3, -3030.9, -1018.6, -3031.2, -1018.7, -3031.5, -1018.5, -3031.6, -1018.2, -3034.8, -1017.3, -3034.9, -1016.6, -3034.9, -1016.3, -3034.9, -1016, -3035, -1014.5, -3033.8, -1014, -3033.7, -1014.1, -3033.1, -1013.9, -3032.9, -1013.5, -3032.3, -1013.1];
    const P = toLocalPts(S, W);
    const gw = winTex('s_lit', { nx: 8, ny: 2, frame: '#f1e8d6', glass: ['#4a5a62', '#55666e', '#3f4f58'], gx: 0.6, gy: 0.4, lit: 0.6, litCols: ['#ffe9b8'], seed: 16, bandEvery: 1, band: '#ffffff' });
    const wall = c.stdMat(1, 0.97, 0.9, { roughness: 0.7, map: gw.map, emissiveMap: gw.emis }, LIT);
    const trim = c.stdMat(0.98, 0.97, 0.94, { roughness: 0.6 }, [0.45, 0.43, 0.38]);
    const slate = c.stdMat(0.36, 0.4, 0.45, { roughness: 0.55 }, [0.07, 0.08, 0.09]);
    const H = 1.25;
    K.loft(wall, P, [[-0.2, 1, 1], [H, 1, 1]], { cell: [3.4, H + 0.2] });
    K.loft(trim, P, [[H, 1, 1], [H + 0.1, 1.015, 1.015]]);
    // 馬薩式屋頂：沿外框往內收一圈，最上面是平頂
    let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; }
    const inset = (k) => P.map((q) => [cx + (q[0] - cx) * k, cz + (q[1] - cz) * k]);
    K.loft(slate, P, [[H + 0.1, 0.995, 0.995], [H + 0.42, 0.95, 0.95]], { x: cx * 0.05, z: cz * 0.05 });
    K.add(slate, capShape(inset(0.95)), 0, H + 0.42, 0);
    // 轉角入口：斜向東南，門廊、山牆，上面一座八角形鼓座與圓頂
    const ex = -3029.95 - S.x, ez = -1017.75 - S.z, ry = Math.atan2(1, 1) * 1;
    K.at(ex, 0, ez, Math.PI / 4);
    K.box(wall, 1.9, H + 0.3, 1.3, 0, (H + 0.3) / 2 - 0.2, -0.2, { cell: [1.7, H + 0.3] });
    for (let i = 0; i < 4; i++) K.cyl(trim, 0.07, 0.08, H * 0.95, 10, L(-0.7, 0.7, i / 3), H * 0.47, 0.6);
    K.box(trim, 1.8, 0.14, 0.35, 0, H, 0.55);
    K.tris(trim, [-0.9, H + 0.07, 0.72, 0.9, H + 0.07, 0.72, 0, H + 0.5, 0.72, -0.9, H + 0.07, 0.72, 0, H + 0.5, 0.72, 0.9, H + 0.07, 0.72]);
    K.cyl(trim, 0.62, 0.66, 0.5, 8, 0, H + 0.35, -0.2);
    K.lathe(slate, [[0.66, 0], [0.64, 0.3], [0.5, 0.6], [0.28, 0.78], [0.12, 0.84], [0.01, 0.85]], 8, 0, H + 0.6, -0.2);
    K.cyl(trim, 0.08, 0.1, 0.3, 8, 0, H + 1.55, -0.2);
    K.cyl(slate, 0.005, 0.02, 0.35, 6, 0, H + 1.85, -0.2);
    // 兩翼末端的小圓頂
    for (const [wx, wz] of [[-3030.2, -1010.5], [-3034.85, -1015.3]]) { K.at(wx - S.x, 0, wz - S.z, 0); K.cyl(trim, 0.42, 0.42, 0.3, 8, 0, H + 0.25, 0); K.lathe(slate, [[0.44, 0], [0.4, 0.25], [0.25, 0.45], [0.01, 0.52]], 8, 0, H + 0.4, 0); }
    K.done();
  };

  // ---------------------------------------------------------------- 鵝鑾鼻燈塔
  // 臺灣最南端的白色燈塔（21.4 公尺），塔頂是黑色的燈籠與圓頂，晚上會亮。
  SITES.push({ region: 'south', key: 'eluanbi', name: '鵝鑾鼻燈塔', x: 3616.4, z: 11032.67, angle: 0, hu: 0.6, hv: 0.6, skip: [[3616.75, 11032.72], [3618.58, 11032.22], [3615.98, 11034.44], [3617.89, 11034.29], [3618.85, 11031.54]], pad: 1.6 });
  LM.eluanbi = (c, S) => {
    const K = Kit(c);
    const white = c.stdMat(0.97, 0.97, 0.96, { roughness: 0.5 }, [0.3, 0.3, 0.3]);
    const black = c.stdMat(0.12, 0.13, 0.14, { roughness: 0.4, metalness: 0.4 }, [0.03, 0.03, 0.03]);
    const lamp = c.stdMat(0.95, 0.92, 0.75, { roughness: 0.1 }, [3.5, 3.2, 2.2]);
    K.cyl(white, 0.7, 0.72, 0.12, 24, 0, -0.04, 0);
    K.lathe(white, [[0.36, 0], [0.34, 0.6], [0.3, 1.3], [0.27, 1.8], [0.27, 1.86]], 24, 0, 0.02, 0);
    for (const y of [0.45, 0.95, 1.45]) K.box(black, 0.08, 0.14, 0.02, 0, y, 0.33 - y * 0.035);
    K.cyl(white, 0.38, 0.38, 0.06, 24, 0, 1.9, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.cyl(black, 0.008, 0.008, 0.12, 4, Math.cos(a) * 0.36, 1.99, Math.sin(a) * 0.36); }
    K.add(black, new T.TorusGeometry(0.36, 0.008, 4, 32).rotateX(Math.PI / 2), 0, 2.05, 0);
    K.cyl(black, 0.21, 0.21, 0.06, 16, 0, 1.96, 0);
    K.cyl(lamp, 0.19, 0.19, 0.26, 16, 0, 2.12, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; K.cyl(black, 0.006, 0.006, 0.26, 4, Math.cos(a) * 0.195, 2.12, Math.sin(a) * 0.195); }
    K.lathe(black, [[0.23, 0], [0.2, 0.08], [0.12, 0.16], [0.02, 0.2]], 16, 0, 2.25, 0);
    K.cyl(black, 0.004, 0.01, 0.18, 4, 0, 2.53, 0);
    // 燈塔旁的白色平房（原資料把這幾棟畫成三、四層高的公寓，擋住燈塔）
    const gray = c.stdMat(0.5, 0.52, 0.55, { roughness: 0.7 }, [0.05, 0.05, 0.06]);
    for (const [x0, x1, z0, z1] of [[-2.3, -0.4, 1.73, 3.33], [1.1, 2.2, -0.47, 1.33], [0.6, 1.5, 1.63, 2.93], [0.9, 2.5, -1.17, -0.27]]) {
      const y = (S.gh || (() => 0))((x0 + x1) / 2, (z0 + z1) / 2);
      K.box(white, x1 - x0, 0.34, z1 - z0, (x0 + x1) / 2, y + 0.12, (z0 + z1) / 2);
      K.box(gray, x1 - x0 + 0.08, 0.04, z1 - z0 + 0.08, (x0 + x1) / 2, y + 0.31, (z0 + z1) / 2);
      for (let i = 0; i < Math.round((x1 - x0) / 0.35); i++) K.box(black, 0.14, 0.14, (z1 - z0) + 0.02, x0 + 0.2 + i * 0.35, y + 0.15, (z0 + z1) / 2);
    }
    K.done();
  };

  // ---------------------------------------------------------------- 夢時代「高雄之眼」摩天輪
  // 蓋在夢時代購物中心頂樓、離地約 100 公尺的摩天輪，造型沿用美麗華那座（北區），底座放在商場屋頂上。
  SITES.push({ region: 'south', key: 'dmwheel', name: '高雄之眼摩天輪', x: -1979.43, z: 3373.07, angle: 0.35, hu: 2, hv: 2, skip: [] });
  LM.dmwheel = (c, S) => LM.wheel(Object.assign({}, c, { h: 2.88 }), S);

  // ---------------------------------------------------------------- 林百貨（臺南）
  // 1932 年的五層百貨：米白面磚、直條的壁柱，東南轉角削成斜面對著路口；一樓是騎樓，屋頂有小神社的鳥居和電梯機房。
  SITES.push({ region: 'south', key: 'hayashi', name: '林百貨', x: -3050.5, z: -1014.3, angle: -0.18, hu: 1.12, hv: 1.22, skip: [[-3051.32, -1015.72]] });
  LM.hayashi = (c, S) => {
    const K = Kit(c), hu = S.hu, hv = S.hv;
    const gw = winTex('s_hys', { nx: 4, ny: 1, frame: '#e9dfc9', glass: ['#3e4d55', '#4a5a62'], gx: 0.45, gy: 0.3, lit: 0.6, litCols: ['#ffe2a0', '#fff1c9'], seed: 32, sill: '#d8ccb4' });
    const wall = c.stdMat(1, 0.98, 0.94, { roughness: 0.65, map: gw.map, emissiveMap: gw.emis }, LIT);
    const tile = c.stdMat(0.92, 0.88, 0.8, { roughness: 0.6 }, [0.4, 0.37, 0.3]);
    const dark = c.stdMat(0.3, 0.27, 0.24, { roughness: 0.7 }, [0.5, 0.4, 0.25]);
    const red = c.stdMat(0.75, 0.14, 0.1, { roughness: 0.5 }, [0.4, 0.06, 0.04]);
    const ch = 0.36, PR = [[-1, -1], [1, -1], [1, 1 - ch], [1 - ch * 0.9, 1], [-1, 1]];
    const FH = 0.28, NF = 5;
    K.loft(dark, PR, [[-0.1, 0.92, 0.92], [FH, 0.92, 0.92]], { cell: [0.4, FH] });                    // 騎樓後面的店面
    for (const [x, z] of [[-0.85, 1], [-0.3, 1], [0.25, 1], [1, -0.85], [1, -0.3], [1, 0.2]]) K.box(tile, 0.12, FH, 0.12, x * hu * 0.98, FH / 2, z * hv * 0.98);   // 騎樓柱
    K.loft(wall, PR, [[FH, hu, hv], [FH * NF, hu, hv]], { cell: [hu * 2 / 3, FH] });
    for (let f = 1; f <= NF; f++) K.loft(tile, PR, [[FH * f - 0.02, hu * 1.01, hv * 1.01], [FH * f + 0.02, hu * 1.01, hv * 1.01]]);
    K.loft(tile, PR, [[FH * NF, hu * 1.02, hv * 1.02], [FH * NF + 0.12, hu * 1.02, hv * 1.02]]);            // 女兒牆
    // 轉角的直條飾帶
    const cx = (1 - ch * 0.45) * hu, cz = (1 - ch * 0.45) * hv;
    for (const k of [-1, 1]) K.box(tile, 0.05, FH * (NF - 1) + 0.1, 0.05, cx + k * 0.16, FH * (NF + 1) / 2, cz - k * 0.16);
    // 屋頂：電梯機房、小神社（鳥居）
    K.box(tile, 0.7, 0.32, 0.6, -0.45, FH * NF + 0.16, -0.5);
    K.box(tile, 0.3, 0.55, 0.3, -0.75, FH * NF + 0.27, -0.75);
    const sy = FH * NF, sx = 0.35, sz = 0.2;
    K.box(red, 0.03, 0.22, 0.03, sx - 0.1, sy + 0.11, sz + 0.35); K.box(red, 0.03, 0.22, 0.03, sx + 0.1, sy + 0.11, sz + 0.35);
    K.box(red, 0.3, 0.025, 0.04, sx, sy + 0.23, sz + 0.35); K.box(red, 0.24, 0.02, 0.03, sx, sy + 0.19, sz + 0.35);
    K.box(c.stdMat(0.55, 0.45, 0.35, { roughness: 0.7 }, [0.1, 0.08, 0.05]), 0.2, 0.14, 0.18, sx, sy + 0.07, sz);
    K.loft(c.stdMat(0.3, 0.32, 0.3, { roughness: 0.6 }, [0.05, 0.05, 0.05]), SQ, [[sy + 0.14, 0.14, 0.12], [sy + 0.22, 0.02, 0.12]], { x: sx, z: sz });
    K.done();
  };

  // ---------------------------------------------------------------- 臺南孔子廟（全臺首學）
  // 紅牆紅柱、燕尾脊的三進廟宇，坐北朝南。
  SITES.push({ region: 'south', key: 'tnconf', name: '臺南孔子廟', x: -3034.45, z: -1000.4, angle: 0, hu: 1.95, hv: 3.1, skip: [[-3035.14, -997.36], [-3033.26, -998.25], [-3035.13, -1002.09]] });
  LM.tnconf = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.72, 0.7, 0.66, { roughness: 0.85 }, [0.22, 0.2, 0.17]),
      wall: c.stdMat(0.72, 0.2, 0.14, { roughness: 0.75 }, [0.4, 0.1, 0.06]),
      col: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.2, 0.36, 0.34, { roughness: 0.6 }, [0.07, 0.14, 0.13]),
      tile: c.stdMat(0.86, 0.38, 0.16, { roughness: 0.5, map: tt }, [0.24, 0.1, 0.03]),
      tileD: c.stdMat(0.64, 0.27, 0.1, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: c.stdMat(0.86, 0.36, 0.16, { roughness: 0.5 }, [0.3, 0.1, 0.04]),
    };
    temple(K, m, S);
    K.box(m.wall, S.hu * 2, 0.32, 0.06, 0, 0.16, S.hv); K.box(m.wall, S.hu * 2, 0.32, 0.06, 0, 0.16, -S.hv);   // 紅色圍牆
    for (const sx of [-1, 1]) K.box(m.wall, 0.06, 0.32, S.hv * 2, sx * S.hu, 0.16, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 打狗英國領事館官邸（西子灣）
  // 1879 年的紅磚洋樓，四周是一圈拱廊陽台，屋頂是灰瓦四坡頂。
  SITES.push({ region: 'south', key: 'britcon', name: '打狗英國領事館', x: -2389.5, z: 3109.3, angle: -0.42, hu: 0.7, hv: 1.15, skip: [[-2388.77, 3108.31]], pad: 0.4 });
  LM.britcon = (c, S) => {
    const K = Kit(c), hu = S.hu, hv = S.hv;
    const brick = S.white ? c.stdMat(0.96, 0.95, 0.91, { roughness: 0.7 }, [0.4, 0.38, 0.34]) : c.stdMat(0.66, 0.3, 0.2, { roughness: 0.85, map: lineTex('s_brit', 8, 20, '#ffffff', '#c9a99a', 2) }, [0.3, 0.12, 0.06]);
    const white = c.stdMat(0.95, 0.94, 0.9, { roughness: 0.6 }, [0.4, 0.38, 0.34]);
    const roofM = S.white ? c.stdMat(0.62, 0.24, 0.16, { roughness: 0.6 }, [0.1, 0.04, 0.02]) : c.stdMat(0.4, 0.38, 0.36, { roughness: 0.6 }, [0.06, 0.06, 0.05]);
    const dark = c.stdMat(0.18, 0.12, 0.1, { roughness: 0.7 }, [0.5, 0.35, 0.18]);
    const H = 0.36;
    K.box(white, hu * 2 + 0.1, 0.12, hv * 2 + 0.1, 0, -0.02, 0);
    K.box(dark, hu * 1.5, H * 2, hv * 1.6, 0, H, 0);                                                   // 拱廊後面的牆
    for (let f = 0; f < 2; f++) {
      const y = f * H + 0.04;
      K.box(brick, hu * 2, 0.08, hv * 2, 0, y + H - 0.04, 0, { cell: [0.4, 0.1] });                       // 樓板
      // 四面的拱廊：磚柱加上半圓拱
      for (const [ax, n, len] of [[0, 5, hu], [1, 7, hv]]) for (const sd of [-1, 1]) for (let i = 0; i <= n; i++) {
        const t = L(-len, len, i / n), x = ax ? sd * hu : t, z = ax ? t : sd * hv;
        K.box(brick, 0.1, H - 0.05, 0.1, x, y + (H - 0.05) / 2, z, { cell: [0.4, 0.4] });
        if (i < n) { const t2 = L(-len, len, (i + 1) / n), w = Math.abs(t2 - t), xm = ax ? sd * hu : (t + t2) / 2, zm = ax ? (t + t2) / 2 : sd * hv;
          K.cyl(brick, w / 2, w / 2, 0.06, 12, xm, y + H - 0.12 - w * 0.15, zm, { rx: ax ? 0 : Math.PI / 2, rz: ax ? Math.PI / 2 : 0, thL: Math.PI, th0: 0, open: true }); }
      }
      if (f === 0) for (const sd of [-1, 1]) K.box(white, hu * 2, 0.05, 0.03, 0, H * 2 - 0.12, sd * hv);
    }
    K.loft(roofM, SQ, [[H * 2 + 0.04, hu + 0.12, hv + 0.12], [H * 2 + 0.36, 0.08, hv * 0.5]]);
    for (const sx of [-0.25, 0.25]) K.box(brick, 0.1, 0.25, 0.1, sx, H * 2 + 0.3, sx * 1.6);              // 煙囪
    K.done();
  };

  // ---------------------------------------------------------------- 嘉義射日塔
  // 62 公尺高、像一棵巨大神木的觀景塔：玻璃塔身外面包一圈木色直條百葉，頂樓是往外撐開的觀景臺。
  SITES.push({ region: 'south', key: 'sheri', name: '射日塔', x: -317.76, z: -6427.51, angle: 0, hu: 1.3, hv: 1.3, skip: [[-318.33, -6426.5]] });
  LM.sheri = (c, S) => {
    const K = Kit(c);
    const glass = c.stdMat(0.3, 0.38, 0.42, { roughness: 0.15, metalness: 0.4 }, [0.6, 0.45, 0.25]);
    const wood = c.stdMat(0.74, 0.56, 0.36, { roughness: 0.7 }, [0.15, 0.09, 0.04]);
    const conc = c.stdMat(0.82, 0.8, 0.76, { roughness: 0.75 }, [0.2, 0.2, 0.18]);
    const H = 5.6;
    K.cyl(conc, 1.45, 1.5, 0.3, 32, 0, 0.1, 0);
    K.cyl(glass, 1.0, 1.1, H, 24, 0, H / 2, 0);
    const n = 28;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, w = 0.5 + 0.5 * Math.sin(i * 1.7); K.box(wood, 0.1, H, 0.12 + w * 0.06, Math.cos(a) * 1.13, H / 2, Math.sin(a) * 1.13, { ry: -a }); }
    for (const y of [1.4, 2.8, 4.2]) K.cyl(wood, 1.2, 1.2, 0.06, 28, 0, y, 0);
    K.lathe(conc, [[1.1, 0], [1.35, 0.25], [1.42, 0.3]], 28, 0, H, 0);
    K.cyl(glass, 1.3, 1.3, 0.5, 28, 0, H + 0.55, 0);
    K.cyl(conc, 1.45, 1.42, 0.1, 28, 0, H + 0.85, 0);
    K.cyl(conc, 0.5, 0.6, 0.3, 16, 0, H + 1.0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 旗後燈塔（旗津）
  // 旗後山頂的白色燈塔：八角形塔身、黑色燈籠，旁邊是一棟巴洛克式山牆的白色平房。
  SITES.push({ region: 'south', key: 'qihou', name: '旗後燈塔', x: -2410.75, z: 3149.4, angle: -Math.PI / 4, hu: 1.3, hv: 1.0, skip: [[-2410.93, 3148.27], [-2411.56, 3150.07], [-2414.24, 3149.63], [-2412.3, 3150.81], [-2412.73, 3147.52], [-2411.08, 3146.06]], pad: 0.5 });
  LM.qihou = (c, S) => {
    const K = Kit(c);
    const white = c.stdMat(0.97, 0.97, 0.95, { roughness: 0.55 }, [0.35, 0.35, 0.33]);
    const black = c.stdMat(0.12, 0.13, 0.14, { roughness: 0.4, metalness: 0.4 }, [0.03, 0.03, 0.03]);
    const lamp = c.stdMat(0.95, 0.92, 0.75, { roughness: 0.1 }, [3.5, 3.2, 2.2]);
    const roofM = c.stdMat(0.55, 0.55, 0.55, { roughness: 0.6 }, [0.08, 0.08, 0.08]);
    const OCT = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)]);
    K.box(white, 2.3, 0.5, 1.1, -0.1, 0.2, 0);
    K.box(roofM, 2.35, 0.05, 1.15, -0.1, 0.47, 0);
    K.tris(white, [-0.5, 0.45, 0.56, 0.3, 0.45, 0.56, -0.1, 0.75, 0.56, -0.5, 0.45, 0.56, -0.1, 0.75, 0.56, 0.3, 0.45, 0.56]);      // 巴洛克山牆
    for (let i = 0; i < 5; i++) K.box(black, 0.14, 0.24, 0.02, L(-1.0, 0.8, i / 4), 0.22, 0.56);
    const tx = 0.56, tz = 1.0;
    K.loft(white, OCT, [[-0.1, 0.38], [1.15, 0.32]], { x: tx, z: tz });
    K.loft(white, OCT, [[1.15, 0.42], [1.2, 0.42]], { x: tx, z: tz });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; K.cyl(black, 0.007, 0.007, 0.1, 4, tx + Math.cos(a) * 0.4, 1.25, tz + Math.sin(a) * 0.4); }
    K.cyl(lamp, 0.2, 0.2, 0.25, 12, tx, 1.33, tz);
    K.lathe(black, [[0.24, 0], [0.2, 0.08], [0.1, 0.15], [0.01, 0.18]], 12, tx, 1.45, tz);
    K.done();
  };

  // ---------------------------------------------------------------- 高雄港旅運中心
  // 港邊白色的郵輪碼頭：層層疊疊的低樓板沿著碼頭排開，東端拔起一座 15 層的塔樓（塔樓位置是推估的）。
  SITES.push({ region: 'south', key: 'cruise', name: '高雄港旅運中心', x: -2115.5, z: 3196.5, angle: 0, hu: 13.2, hv: 5.5, skip: [[-2128.5, 3193.55]] });
  LM.cruise = (c, S) => {
    const K = Kit(c);
    const W = [-2128.5, 3193.6, -2128.6, 3193.8, -2117.6, 3199.2, -2115.1, 3200.4, -2110.7, 3202.7, -2107.6, 3201.5, -2108.3, 3200.8, -2108.3, 3200.4, -2108, 3200.2, -2107.5, 3200, -2107.2, 3199.9, -2105.7, 3200.7, -2105.6, 3200.8, -2102.5, 3199.3, -2106.3, 3197.2, -2112.8, 3193.4, -2114.5, 3192.7, -2115.3, 3192.4, -2116.3, 3192.6, -2117.1, 3193, -2118.9, 3192.5, -2122.2, 3192, -2123.2, 3192.8, -2124.3, 3192.9, -2125.2, 3192.8, -2126.6, 3192, -2127.5, 3191.5];
    const P = toLocalPts(S, W);
    const gw = winTex('s_cru', { nx: 12, ny: 1, frame: '#f4f6f7', glass: ['#3b5566', '#45616f', '#35505e'], gx: 0.12, gy: 0.45, lit: 0.7, litCols: ['#fff1c9', '#d9f2ff'], seed: 41 });
    const white = c.stdMat(1, 1, 1, { roughness: 0.4, map: gw.map, emissiveMap: gw.emis }, LIT);
    const slab = c.stdMat(0.96, 0.97, 0.98, { roughness: 0.4 }, [0.4, 0.4, 0.42]);
    let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; }
    const ins = (k, dz) => P.map((q) => [cx + (q[0] - cx) * k, cz + (q[1] - cz) * (k * 0.9) + (dz || 0)]);
    const levels = [[0, 1], [0.55, 0.97], [1.05, 0.9], [1.5, 0.8]];
    for (const [y, k] of levels) { K.loft(white, ins(k), [[y, 1, 1], [y + 0.42, 1, 1]], { cell: [6, 0.5] }); K.loft(slab, ins(k * 1.02), [[y + 0.42, 1, 1], [y + 0.52, 1, 1]]); K.add(slab, capShape(ins(k * 1.02)), 0, y + 0.52, 0); }
    // 塔樓：圓角的方塔，每幾層錯開一點
    const tx = -2109.6 - S.x, tz = 3199.6 - S.z, gt = winTex('s_crt', { nx: 6, ny: 3, frame: '#eef2f4', glass: ['#3b5566', '#45616f'], gx: 0.08, gy: 0.3, lit: 0.6, seed: 42 });
    const tw = c.stdMat(1, 1, 1, { roughness: 0.3, metalness: 0.1, map: gt.map, emissiveMap: gt.emis }, LIT);
    for (let i = 0; i < 5; i++) { const y = 1.9 + i * 0.95, o = Math.sin(i * 1.3) * 0.15; K.loft(tw, chamfer(0.3), [[y, 1.4, 1.05], [y + 0.85, 1.4, 1.05]], { x: tx + o, z: tz - o * 0.5, cell: [2.8, 0.85] }); K.loft(slab, chamfer(0.3), [[y + 0.85, 1.48, 1.12], [y + 0.95, 1.48, 1.12]], { x: tx + o, z: tz - o * 0.5 }); }
    K.add(slab, capShape(chamfer(0.3).map((q) => [tx + Math.sin(4 * 1.3) * 0.15 + q[0] * 1.48, tz - Math.sin(4 * 1.3) * 0.075 + q[1] * 1.12])), 0, 1.9 + 5 * 0.95, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 嘉義車站
  // 1933 年的車站：米白色的兩層站房，中間挑高的大廳有三扇直長的大窗，前面一道雨庇；正面朝東南的站前廣場。
  SITES.push({ region: 'south', key: 'cyst', name: '嘉義車站', x: -603.08, z: -6403.36, angle: 0.862, hu: 3.6, hv: 1.4, skip: [[-601.54, -6404.11], [-598.15, -6401.87]] });
  LM.cyst = (c, S) => {
    const K = Kit(c);
    const gw = winTex('s_cy', { nx: 6, ny: 2, frame: '#efe8da', glass: ['#3e4d55', '#4a5a62'], gx: 0.45, gy: 0.4, lit: 0.6, seed: 51 });
    const wall = c.stdMat(1, 0.98, 0.94, { roughness: 0.7, map: gw.map, emissiveMap: gw.emis }, LIT);
    const trim = c.stdMat(0.92, 0.9, 0.85, { roughness: 0.6 }, [0.35, 0.33, 0.3]);
    const glass = c.stdMat(0.25, 0.32, 0.36, { roughness: 0.2 }, [0.9, 0.75, 0.45]);
    const roofM = c.stdMat(0.42, 0.42, 0.42, { roughness: 0.6 }, [0.06, 0.06, 0.06]);
    const blk = (x0, x1, z0, z1, h) => { K.box(wall, x1 - x0, h, z1 - z0, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, { cell: [2.4, 0.76] }); K.box(trim, x1 - x0 + 0.06, 0.07, z1 - z0 + 0.06, (x0 + x1) / 2, h + 0.03, (z0 + z1) / 2); };
    blk(-2.95, -1.3, -1.33, 0, 0.72); blk(1.2, 3.5, -1.33, 0.68, 0.72); blk(-1.3, 1.2, -1.33, -0.2, 0.72);
    // 中央大廳
    K.box(trim, 2.5, 1.3, 1.1, -0.05, 0.65, 0.35);
    for (const x of [-0.7, 0, 0.7]) K.box(glass, 0.4, 0.85, 0.03, x - 0.05, 0.6, 0.91);
    for (const x of [-1.1, -0.35, 0.35, 1.0]) K.box(trim, 0.12, 1.3, 0.08, x - 0.05, 0.65, 0.92);
    K.box(trim, 2.6, 0.1, 1.2, -0.05, 1.33, 0.35);
    K.box(c.stdMat(0.2, 0.22, 0.25, { roughness: 0.5 }, [0.7, 0.6, 0.4]), 1.2, 0.14, 0.03, -0.05, 1.12, 0.93);      // 站名牌
    K.box(roofM, 3.4, 0.06, 0.7, -0.05, 0.42, 1.25);                                                         // 雨庇
    // 中央大廳的細部：高窗上緣的半圓、頂上階梯狀女兒牆與時鐘、兩翼正面的壁柱
    for (const x of [-0.7, 0, 0.7]) { K.cyl(glass, 0.2, 0.2, 0.03, 16, x - 0.05, 1.02, 0.91, { rx: Math.PI / 2, thL: Math.PI, th0: -Math.PI / 2 }); K.cyl(trim, 0.24, 0.24, 0.02, 16, x - 0.05, 1.02, 0.9, { rx: Math.PI / 2, thL: Math.PI, th0: -Math.PI / 2 }); }
    K.box(trim, 1.4, 0.18, 0.12, -0.05, 1.46, 0.86); K.box(trim, 0.7, 0.16, 0.12, -0.05, 1.62, 0.86);
    K.cyl(trim, 0.15, 0.15, 0.04, 20, -0.05, 1.56, 0.93, { rx: Math.PI / 2 }); K.cyl(c.stdMat(0.95, 0.95, 0.9, { roughness: 0.4 }, [0.9, 0.85, 0.7]), 0.12, 0.12, 0.045, 20, -0.05, 1.56, 0.935, { rx: Math.PI / 2 });
    K.box(glass, 0.012, 0.09, 0.05, -0.05, 1.59, 0.96); K.box(glass, 0.07, 0.012, 0.05, -0.02, 1.56, 0.96);
    for (const [x0, x1, z] of [[-2.95, -1.3, 0], [1.2, 3.5, 0.68]]) for (let i = 0; i <= 5; i++) K.box(trim, 0.07, 0.72, 0.05, L(x0 + 0.05, x1 - 0.05, i / 5), 0.36, z + 0.02);
    K.box(trim, 0.04, 0.9, 0.04, 2.2, 1.17, 1.4); K.box(c.stdMat(0.8, 0.1, 0.1, { roughness: 0.6, side: T.DoubleSide }, [0.2, 0.03, 0.03]), 0.3, 0.2, 0.01, 2.37, 1.5, 1.4);   // 站前旗桿
    for (const x of [-1.6, 1.5]) K.box(trim, 0.08, 0.42, 0.08, x, 0.21, 1.55);
    K.done();
  };

  // ---------------------------------------------------------------- 澄清湖中興塔
  // 湖邊山頭上的八角七層塔（約 43 公尺），白牆紅柱、橘黃琉璃瓦。
  SITES.push({ region: 'south', key: 'zhongxing', name: '澄清湖中興塔', x: -1613.23, z: 2577.93, angle: 0, hu: 0.7, hv: 0.7, skip: [[-1613.07, 2577.28]], pad: 0.5 });
  LM.zhongxing = (c, S) => {
    const K = Kit(c);
    const wall = c.stdMat(0.95, 0.93, 0.88, { roughness: 0.6 }, [0.35, 0.33, 0.28]);
    const red = c.stdMat(0.72, 0.16, 0.1, { roughness: 0.55 }, [0.45, 0.1, 0.05]);
    const roofM = c.stdMat(0.92, 0.6, 0.18, { roughness: 0.5, side: T.DoubleSide }, [0.4, 0.22, 0.04]);
    const stone = c.stdMat(0.72, 0.7, 0.66, { roughness: 0.85 }, [0.2, 0.2, 0.18]);
    const gold = c.stdMat(0.9, 0.72, 0.3, { roughness: 0.35, metalness: 0.6 }, [0.5, 0.36, 0.1]);
    K.loft(stone, OCT, [[-1, 0.85], [0.22, 0.85], [0.25, 0.9]]);
    let y = 0.25, r = 0.55;
    for (let f = 0; f < 7; f++) {
      const h = f ? 0.4 : 0.52;
      K.loft(wall, OCT, [[y, r], [y + h, r]]);
      for (const [cx, cz] of OCT) K.cyl(red, 0.02, 0.02, h, 6, cx * r * 1.03, y + h / 2, cz * r * 1.03);
      for (const [cx, cz] of OCT) K.box(red, 0.12, h * 0.5, 0.02, cx * r * 1.0, y + h * 0.45, cz * r * 1.0, { ry: -Math.atan2(cz, cx) + Math.PI / 2 });
      y += h;
      K.loft(roofM, OCT, [[y + 0.03, r + 0.22], [y, r + 0.26], [y + 0.12, r * 0.92]]);
      y += 0.08; r -= 0.035;
    }
    K.loft(roofM, OCT, [[y, r + 0.26], [y + 0.35, 0.04]]);
    K.cyl(gold, 0.012, 0.05, 0.5, 8, 0, y + 0.55, 0);
    K.add(gold, new T.SphereGeometry(0.05, 10, 8), 0, y + 0.36, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 故宮南院
  // 像一筆水墨畫出來的彎曲量體：外牆是一片片鋁板拼出的菱形紋（取自宋錦的紋樣），底層一圈玻璃，屋頂微微隆起。
  SITES.push({ region: 'south', key: 'npmsouth', name: '故宮南院', x: -2129.5, z: -6345.2, angle: 0, hu: 8.2, hv: 12.4, skip: [[-2125.21, -6344.93]] });
  LM.npmsouth = (c, S) => {
    const K = Kit(c);
    const W = [-2125.2, -6344.9, -2126.3, -6345.5, -2127.2, -6346.4, -2128.0, -6347.6, -2128.5, -6349.0, -2127.9, -6349.4, -2128.2, -6350.8, -2128.6, -6350.4, -2128.8, -6350.3, -2128.9, -6350.5, -2128.9, -6351.8, -2130.2, -6351.6, -2130.2, -6351.0, -2130.2, -6350.0, -2130.6, -6351.3, -2130.8, -6351.9, -2131.0, -6352.3, -2131.0, -6352.5, -2131.4, -6353.3, -2132.6, -6354.9, -2134.2, -6356.2, -2135.7, -6357.0, -2137.1, -6357.6, -2137.5, -6356.6, -2136.0, -6356.0, -2134.7, -6355.1, -2133.9, -6354.1, -2133.3, -6353.0, -2133.0, -6352.4, -2132.9, -6351.5, -2132.8, -6351.4, -2132.8, -6351.2, -2132.7, -6350.0, -2132.7, -6348.5, -2132.9, -6348.0, -2133.1, -6347.0, -2133.9, -6346.4, -2136.4, -6344.7, -2137.3, -6343.4, -2137.4, -6342.1, -2137.2, -6340.6, -2136.5, -6339.3, -2135.4, -6338.3, -2133.5, -6337.4, -2131.5, -6336.8, -2130.9, -6336.6, -2129.4, -6336.0, -2127.5, -6334.9, -2128.3, -6333.6, -2126.7, -6334.0, -2126.6, -6334.1, -2126.2, -6333.6, -2125.9, -6332.9, -2125.0, -6333.6, -2124.7, -6333.9, -2125.0, -6334.9, -2125.3, -6335.7, -2125.1, -6335.9, -2124.6, -6336.3, -2124.1, -6336.8, -2122.8, -6338.2, -2122.2, -6339.2, -2122.0, -6339.8, -2121.9, -6340.5, -2121.7, -6340.5, -2121.6, -6340.9, -2121.7, -6341.1, -2121.7, -6341.4, -2121.8, -6341.8, -2122.1, -6341.8, -2122.4, -6342.6, -2123.0, -6343.3, -2123.9, -6344.1];
    const P = toLocalPts(S, W);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'); g.fillStyle = '#b9c0c4'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#eef2f4'; g.lineWidth = 5;
    for (const o of [-128, 0, 128]) { g.beginPath(); g.moveTo(o, 0); g.lineTo(o + 128, 128); g.moveTo(o + 128, 0); g.lineTo(o, 128); g.stroke(); }
    g.fillStyle = '#d6dcdf'; g.beginPath(); g.moveTo(64, 34); g.lineTo(94, 64); g.lineTo(64, 94); g.lineTo(34, 64); g.closePath(); g.fill();
    const skin = c.stdMat(1, 1, 1, { roughness: 0.35, metalness: 0.55, map: mkTex(cv) }, [0.12, 0.13, 0.14]);
    const glass = c.stdMat(0.3, 0.38, 0.42, { roughness: 0.15, metalness: 0.4 }, [0.8, 0.65, 0.4]);
    const roofM = c.stdMat(0.72, 0.75, 0.76, { roughness: 0.5, metalness: 0.3 }, [0.1, 0.1, 0.1]);
    K.loft(glass, P, [[-0.2, 1, 1], [0.45, 1, 1]], { cell: [1, 0.6] });
    K.loft(skin, P, [[0.45, 1, 1], [2.2, 1.0, 1.0]], { cell: [0.9, 0.9] });
    let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; }
    K.loft(roofM, P, [[2.2, 1, 1], [2.35, 0.97, 0.97]], { x: cx * 0.03, z: cz * 0.03 });
    K.add(roofM, capShape(P.map((q) => [cx + (q[0] - cx) * 0.97, cz + (q[1] - cz) * 0.97])), 0, 2.35, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 高雄車站「城市客廳」大屋頂
  // 2024 年啟用的新站：一片像雲的白色薄屋頂飄在站前，上面開了很多圓洞讓光灑下來，底下是細細的樹狀柱子。
  // 外框就是原資料裡那棟（原本被畫成一整塊 11 公尺高的房子），這裡把它換成懸浮的屋頂。
  SITES.push({ region: 'south', key: 'ksstation', name: '高雄車站', x: -2025.2, z: 2881.7, angle: 0, hu: 33, hv: 17, skip: [[-2026.63, 2883.6]], zone: [-2025.2, 2881.7, 2, 2] });
  LM.ksstation = (c, S) => {
    const K = Kit(c), g = c.g;
    const W = [-2026.6, 2883.6, -2026.6, 2884.2, -2026.6, 2884.7, -2026.7, 2885.3, -2026.8, 2885.8, -2027.4, 2886.9, -2027.5, 2887.1, -2027.7, 2887.2, -2027.9, 2887.3, -2028.0, 2888.1, -2028.1, 2889.4, -2027.6, 2889.6, -2027.6, 2889.9, -2027.6, 2890.4, -2027.7, 2890.9, -2028.0, 2891.5, -2028.3, 2892.0, -2028.7, 2892.6, -2029.2, 2893.0, -2029.7, 2893.5, -2030.2, 2893.8, -2030.7, 2894.2, -2031.1, 2894.5, -2031.4, 2894.9, -2031.5, 2895.4, -2031.4, 2895.9, -2031.2, 2896.3, -2030.8, 2896.7, -2030.4, 2896.9, -2030.1, 2896.9, -2029.9, 2896.9, -2029.4, 2896.8, -2029.0, 2896.5, -2028.7, 2896.1, -2028.5, 2895.6, -2028.6, 2895.1, -2028.6, 2894.5, -2028.5, 2893.9, -2028.3, 2893.3, -2028.0, 2892.8, -2027.7, 2892.3, -2027.2, 2891.9, -2026.7, 2891.6, -2026.1, 2891.3, -2025.5, 2891.2, -2024.8, 2891.2, -2024.2, 2891.3, -2023.5, 2891.6, -2023.0, 2892.0, -2022.5, 2892.5, -2022.2, 2893.0, -2021.8, 2893.7, -2021.6, 2894.3, -2021.5, 2895.0, -2021.5, 2895.1, -2021.4, 2895.7, -2021.5, 2896.3, -2021.5, 2896.8, -2021.3, 2897.2, -2021.0, 2897.5, -2020.5, 2897.7, -2020.1, 2897.6, -2019.7, 2897.4, -2019.4, 2897.0, -2019.4, 2896.5, -2019.5, 2896.1, -2019.8, 2895.7, -2020.2, 2895.4, -2020.4, 2895.0, -2020.6, 2894.6, -2020.8, 2894.1, -2020.8, 2893.6, -2020.8, 2893.1, -2020.7, 2892.7, -2020.5, 2892.2, -2020.1, 2891.4, -2019.7, 2891.1, -2019.4, 2891.0, -2019.0, 2891.0, -2018.7, 2891.0, -2018.3, 2891.1, -2018.0, 2891.3, -2017.6, 2891.4, -2017.3, 2891.4, -2017.2, 2891.3, -2017.0, 2891.0, -2017.0, 2890.7, -2017.1, 2890.4, -2017.3, 2890.2, -2017.5, 2890.0, -2017.9, 2890.1, -2018.1, 2890.2, -2018.4, 2890.3, -2018.7, 2890.3, -2019.2, 2890.4, -2019.6, 2890.3, -2021.3, 2888.8, -2021.8, 2888.4, -2022.2, 2887.9, -2022.6, 2887.2, -2022.8, 2886.4, -2022.8, 2885.5, -2022.8, 2885.4, -2022.7, 2884.6, -2022.5, 2883.9, -2022.2, 2883.4, -2021.5, 2882.5, -2020.9, 2882.1, -2020.5, 2881.7, -2020.0, 2881.4, -2019.4, 2881.3, -2017.9, 2881.2, -1991.4, 2881.5, -1991.7, 2880.8, -2015.2, 2876.9, -2015.9, 2876.8, -2016.6, 2876.7, -2017.3, 2876.4, -2018.0, 2876.1, -2018.6, 2875.6, -2019.2, 2875.1, -2019.5, 2874.8, -2019.7, 2874.6, -2020.1, 2874.0, -2020.4, 2873.4, -2020.7, 2872.7, -2020.9, 2872.1, -2021.0, 2871.4, -2021.0, 2870.7, -2020.9, 2870.0, -2020.8, 2869.3, -2020.6, 2868.6, -2020.3, 2868.1, -2020.3, 2868.0, -2019.9, 2867.4, -2019.4, 2866.8, -2019.2, 2866.5, -2019.1, 2866.1, -2019.1, 2865.7, -2019.2, 2865.3, -2019.4, 2865.0, -2019.7, 2864.7, -2020.0, 2864.5, -2020.4, 2864.4, -2020.8, 2864.5, -2021.2, 2864.6, -2021.5, 2864.8, -2021.8, 2865.1, -2021.9, 2865.5, -2022.0, 2865.9, -2021.9, 2866.3, -2021.8, 2866.6, -2021.7, 2866.8, -2021.6, 2867.2, -2021.5, 2867.7, -2021.5, 2868.3, -2021.6, 2868.9, -2021.8, 2869.5, -2022.0, 2870.0, -2022.3, 2870.5, -2022.7, 2870.9, -2023.2, 2871.3, -2023.7, 2871.6, -2024.3, 2871.8, -2025.0, 2871.9, -2025.7, 2871.9, -2026.4, 2871.9, -2027.1, 2871.7, -2027.8, 2871.5, -2028.4, 2871.2, -2029.0, 2870.8, -2029.5, 2870.3, -2029.9, 2869.7, -2030.2, 2869.6, -2030.4, 2869.5, -2030.7, 2869.5, -2031.0, 2869.6, -2031.2, 2869.8, -2031.4, 2870.1, -2031.4, 2870.4, -2031.3, 2870.7, -2031.2, 2870.9, -2030.9, 2871.1, -2030.6, 2871.2, -2030.3, 2871.2, -2029.8, 2871.2, -2029.3, 2871.3, -2028.8, 2871.6, -2028.3, 2871.9, -2028.0, 2872.3, -2027.7, 2872.7, -2027.4, 2873.2, -2027.3, 2873.7, -2027.3, 2873.8, -2027.2, 2874.2, -2027.2, 2874.7, -2027.3, 2875.2, -2027.5, 2875.7, -2027.8, 2876.1, -2028.1, 2876.5, -2028.5, 2876.8, -2028.9, 2877.1, -2029.3, 2877.3, -2029.8, 2877.4, -2030.3, 2877.5, -2030.8, 2877.4, -2031.3, 2877.3, -2031.8, 2877.1, -2032.2, 2876.8, -2032.6, 2876.5, -2033.2, 2876.2, -2033.8, 2875.9, -2034.4, 2875.7, -2035.1, 2875.5, -2035.7, 2875.4, -2036.4, 2875.4, -2043.6, 2875.4, -2057.7, 2875.9, -2057.8, 2876.4, -2045.9, 2877.8, -2045.0, 2877.9, -2043.6, 2878.2, -2038.8, 2879.3, -2035.8, 2879.8, -2035.0, 2879.8, -2034.1, 2879.8, -2033.2, 2879.7, -2032.4, 2879.6, -2031.7, 2879.5, -2031.0, 2879.5, -2030.3, 2879.6, -2029.7, 2879.8, -2029.0, 2880.1, -2028.4, 2880.5, -2027.9, 2881.0, -2027.5, 2881.5, -2027.2, 2882.0, -2026.9, 2882.5, -2026.8, 2883.0];
    const P = toLocalPts(S, W).map((q) => [Math.max(-17, Math.min(17, q[0])), q[1]]);   // 原外框兩側還連著很長的高架段，屋頂只取中間這一塊
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const x = cv.getContext('2d'); x.fillStyle = '#f4f5f4'; x.fillRect(0, 0, 256, 256);
    x.globalCompositeOperation = 'destination-out';
    const R = rng(77);
    for (let i = 0; i < 6; i++) { const px = R() * 256, py = R() * 256, r = 26 + R() * 24; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.beginPath(); x.arc(px + ox, py + oy, r, 0, Math.PI * 2); x.fill(); } }
    const tex = mkTex(cv); tex.repeat.set(1 / 6, 1 / 6); tex.minFilter = T.NearestMipmapLinearFilter;
    const roof = new T.MeshStandardMaterial({ color: 0xffffff, map: tex, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.55 });
    const Y = 1.45;
    const top = new T.Mesh(capShape(P), roof); top.position.y = Y; top.castShadow = true; top.receiveShadow = true; g.add(top);
    const white = c.stdMat(0.95, 0.96, 0.96, { roughness: 0.5 }, [0.4, 0.4, 0.42]);
    K.loft(white, P, [[Y - 0.12, 1, 1], [Y, 1, 1]]);
    // 樹狀柱：在外框內每隔約 5 單位一支，頂端分成四根斜撐
    const inP = (px, pz) => { let ins = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > pz) !== (b[1] > pz) && px < (b[0] - a[0]) * (pz - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } return ins; };
    for (let px = -32; px <= 32; px += 5) for (let pz = -16; pz <= 16; pz += 5) {
      const qx = px + ((pz / 5) % 2 ? 2.5 : 0);
      if (!inP(qx, pz) || !inP(qx + 1.2, pz) || !inP(qx - 1.2, pz) || !inP(qx, pz + 1.2) || !inP(qx, pz - 1.2)) continue;
      K.cyl(white, 0.07, 0.1, Y * 0.65, 8, qx, Y * 0.325, pz);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; K.rod(white, V3(qx, Y * 0.62, pz), V3(qx + Math.cos(a) * 0.9, Y - 0.1, pz + Math.sin(a) * 0.9), 0.035); }
    }
    K.done();
  };

  // ---------------------------------------------------------------- 蓮池潭春秋御閣
  // 湖上兩座四層八角樓閣（春閣、秋閣），中間是騎在龍背上的觀音像，九曲橋接回岸邊（橋是原本地圖就有的）。
  SITES.push({ region: 'south', key: 'chunqiu', name: '春秋御閣', x: -2124.47, z: 2407.75, angle: -0.214, hu: 1.0, hv: 2.2, skip: [[-2125.35, 2406.85], [-2124.02, 2406.48], [-2124.74, 2409.79]], pad: 0.2 });
  LM.chunqiu = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), y0 = gh(0, 0) + 0.02;
    const wall = c.stdMat(0.95, 0.88, 0.7, { roughness: 0.6 }, [0.4, 0.33, 0.2]);
    const red = c.stdMat(0.74, 0.16, 0.1, { roughness: 0.55 }, [0.5, 0.1, 0.05]);
    const roofM = c.stdMat(0.2, 0.52, 0.34, { roughness: 0.5, side: T.DoubleSide }, [0.05, 0.16, 0.08]);
    const gold = c.stdMat(0.9, 0.72, 0.3, { roughness: 0.35, metalness: 0.6 }, [0.5, 0.36, 0.1]);
    const stone = c.stdMat(0.78, 0.76, 0.7, { roughness: 0.85 }, [0.2, 0.2, 0.18]);
    const green = c.stdMat(0.25, 0.58, 0.32, { roughness: 0.5 }, [0.06, 0.2, 0.1]);
    const white = c.stdMat(0.96, 0.95, 0.92, { roughness: 0.5 }, [0.4, 0.4, 0.38]);
    K.at(0, y0, 0, 0);
    for (const z of [-1.68, 1.68]) {
      K.loft(stone, OCT, [[-0.6, 0.6], [0.1, 0.6]], { z });
      let y = 0.1, r = 0.38;
      for (let f = 0; f < 4; f++) {
        const h = f ? 0.24 : 0.3;
        K.loft(wall, OCT, [[y, r], [y + h, r]], { z });
        for (const [cx, cz] of OCT) K.cyl(red, 0.016, 0.016, h, 6, cx * r * 1.04, y + h / 2, z + cz * r * 1.04);
        y += h;
        K.loft(roofM, OCT, [[y + 0.02, r + 0.16], [y, r + 0.19], [y + 0.1, r * 0.9]], { z });
        y += 0.07; r -= 0.03;
      }
      K.loft(roofM, OCT, [[y, r + 0.2], [y + 0.26, 0.03]], { z });
      K.cyl(gold, 0.01, 0.035, 0.3, 8, 0, y + 0.4, z);
    }
    // 龍身：從湖面拱起來，觀音站在龍背上
    const n = 14;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), z = L(-1.0, 1.0, t), yy = 0.15 + Math.sin(t * Math.PI) * 0.45 + Math.sin(t * Math.PI * 3) * 0.08, rr = 0.13 + 0.05 * Math.sin(t * Math.PI); K.add(green, new T.SphereGeometry(rr, 10, 8), 0.75 + Math.sin(t * 5) * 0.12, yy, z); }
    K.box(green, 0.3, 0.26, 0.4, 0.8, 0.35, -1.18); K.box(gold, 0.2, 0.05, 0.05, 0.8, 0.48, -1.38);
    K.cyl(white, 0.08, 0.14, 0.55, 10, 0.75, 0.85, 0.05);
    K.add(white, new T.SphereGeometry(0.075, 10, 8), 0.75, 1.18, 0.05);
    K.cyl(gold, 0.12, 0.12, 0.01, 16, 0.75, 1.2, 0.0, { rx: Math.PI / 2 });
    K.done();
  };

  // ---------------------------------------------------------------- 七股鹽山
  // 曬鹽堆成的白色小山（約 20 公尺），一側有登頂的步道。
  SITES.push({ region: 'south', key: 'saltmt', name: '七股鹽山', x: -4100.5, z: -2810.2, angle: 0.3, hu: 4.4, hv: 4.2, skip: [] });
  LM.saltmt = (c, S) => {
    const K = Kit(c);
    const salt = c.stdMat(0.98, 0.98, 0.97, { roughness: 0.8, flatShading: true }, [0.35, 0.35, 0.36]);
    const wood = c.stdMat(0.55, 0.4, 0.28, { roughness: 0.8 }, [0.08, 0.05, 0.03]);
    const R = rng(4100), N = 40, M = 14;
    const hgt = (a, r) => 2.0 * Math.pow(Math.max(0, 1 - r), 1.4) * (1 + 0.12 * Math.sin(a * 5 + 1) + 0.08 * Math.sin(a * 9));
    K.grid(salt, (s, t) => { const a = t * Math.PI * 2, r = s; const rad = 4.0 * (1 + 0.08 * Math.sin(a * 3 + 0.5)); return [Math.cos(a) * r * rad, hgt(a, r) - 0.05, Math.sin(a) * r * rad * 0.95]; }, M, N, [0, 1, 0]);
    // 步道：從南側爬到山頂
    for (let i = 0; i < 12; i++) { const r = L(0.98, 0.08, i / 11), a = Math.PI * 0.5, rad = 4.0 * (1 + 0.08 * Math.sin(a * 3 + 0.5)), y = hgt(a, r); K.box(wood, 0.5, 0.06, 0.32, Math.cos(a) * r * rad, y + 0.02, Math.sin(a) * r * rad * 0.95); }
    for (let i = 0; i < 4; i++) { const a = R() * 6.28, d = 4.6 + R() * 1.2; K.add(salt, new T.ConeGeometry(0.4 + R() * 0.3, 0.4 + R() * 0.3, 9), Math.cos(a) * d, 0.2, Math.sin(a) * d); }
    K.done();
  };

  // ---------------------------------------------------------------- 小琉球花瓶岩
  // 海邊一塊下窄上寬的珊瑚礁岩（約 9 公尺），頂上長滿植物，像一個插了花的花瓶。
  SITES.push({ region: 'south', key: 'vaserock', name: '花瓶岩', x: -1223.01, z: 6018.99, angle: 0.4, hu: 0.6, hv: 0.6, skip: [] });
  LM.vaserock = (c, S) => {
    const K = Kit(c);
    const rock = c.stdMat(0.6, 0.55, 0.46, { roughness: 0.95, flatShading: true }, [0.08, 0.07, 0.06]);
    const leaf = c.stdMat(0.24, 0.48, 0.22, { roughness: 0.8, flatShading: true }, [0.03, 0.07, 0.03]);
    const g = new T.LatheGeometry([[0.01, -0.6], [0.32, -0.55], [0.26, -0.1], [0.2, 0.25], [0.24, 0.5], [0.42, 0.75], [0.55, 0.88], [0.5, 0.95], [0.01, 0.97]].map((p) => new T.Vector2(p[0], p[1])), 9);
    const P = g.attributes.position, R = rng(77);
    for (let i = 0; i < P.count; i++) { const k = 1 + (R() - 0.5) * 0.25; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * (k * 0.85)); }
    K.add(rock, g, 0, 0, 0, { flat: true });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; K.add(leaf, new T.IcosahedronGeometry(0.18 + R() * 0.08, 0), Math.cos(a) * 0.28, 1.0 + R() * 0.08, Math.sin(a) * 0.24); }
    K.add(leaf, new T.IcosahedronGeometry(0.24, 0), 0, 1.1, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 墾丁船帆石
  // 海中一塊約 18 公尺高的珊瑚礁岩，遠看像一艘揚帆的船（也有人說像尼克森的側臉）。
  SITES.push({ region: 'south', key: 'sailrock', name: '船帆石', x: 3319.99, z: 10712.43, angle: 0.5, hu: 0.9, hv: 0.6, skip: [] });
  LM.sailrock = (c, S) => {
    const K = Kit(c);
    const rock = c.stdMat(0.52, 0.48, 0.42, { roughness: 0.95, flatShading: true }, [0.06, 0.05, 0.05]);
    const leaf = c.stdMat(0.3, 0.46, 0.22, { roughness: 0.85, flatShading: true }, [0.03, 0.06, 0.03]);
    // 珊瑚礁岩：一整塊圓潤的岩體，底部被海浪蝕凹、往上變寬再收成斜斜的圓頂（像一片鼓起的帆），表面坑坑洞洞。
    // 用細分的二十面體變形：位移只看頂點座標，重複的頂點位移相同，所以不會有裂縫。
    const g = new T.IcosahedronGeometry(1, 4), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), h = (y + 1) / 2;
      const f = (0.45 + 0.6 * Math.sin(Math.PI * Math.pow(h, 0.62))) * (1 - 0.3 * h);
      const n = 1 + 0.07 * Math.sin(5.1 * x + 3.3 * y) * Math.cos(4.2 * z + 2.1 * y) + 0.045 * Math.sin(11.3 * x - 7.1 * y + 5.7 * z) + 0.025 * Math.sin(23 * y + 17 * x);
      P.setXYZ(i, (x * 0.85 * f + 0.35 * h * h) * n, (h * 2.5 - 0.35) * (1 + 0.02 * (n - 1)), z * 0.5 * f * (1 - 0.3 * h) * n);
    }
    K.add(rock, g, 0, -0.05, 0, { flat: true });
    K.add(rock, new T.IcosahedronGeometry(0.5, 1).scale(1.7, 0.35, 1.2), 0.1, -0.12, 0.05, { flat: true });
    // 頂上的一叢矮灌木
    for (const [x, z, r] of [[0.1, 0, 0.16], [0.32, 0.06, 0.12], [-0.1, -0.05, 0.11]]) K.add(leaf, new T.IcosahedronGeometry(r, 0).scale(1.4, 0.55, 1), x + 0.3, 2.08 - Math.abs(x) * 0.3, z);
    K.done();
  };

  // ---------------------------------------------------------------- 安平 德記洋行與樹屋
  // 德記洋行：白色兩層洋樓，四周拱廊（沿用英國領事館的造型，換成白牆紅瓦）。
  // 樹屋：後面的老倉庫只剩紅磚牆，整個被一棵老榕樹的根與枝幹包住，上面一大片樹冠。
  SITES.push({ region: 'south', key: 'britcon', white: true, name: '德記洋行', x: -3488.7, z: -1143.9, angle: 0.08, hu: 1.2, hv: 1.15, skip: [[-3489.85, -1142.58]] });
  SITES.push({ region: 'south', key: 'treehouse', name: '安平樹屋', x: -3486.2, z: -1144.6, angle: 0.08, hu: 1.3, hv: 1.6, skip: [[-3486.48, -1145.19], [-3484.78, -1143.56], [-3486.11, -1146.69]], pad: 0.4 });
  LM.treehouse = (c, S) => {
    const K = Kit(c), R = rng(1867);
    const brick = c.stdMat(0.6, 0.3, 0.22, { roughness: 0.9, map: lineTex('s_tree', 6, 14, '#ffffff', '#b89a8c', 2) }, [0.15, 0.06, 0.04]);
    const bark = c.stdMat(0.42, 0.36, 0.3, { roughness: 0.95 }, [0.05, 0.04, 0.03]);
    const leaf = c.stdMat(0.2, 0.4, 0.18, { roughness: 0.85, flatShading: true }, [0.02, 0.05, 0.02]);
    const wood = c.stdMat(0.5, 0.38, 0.26, { roughness: 0.8 }, [0.08, 0.05, 0.03]);
    // 殘牆：四面磚牆，有的倒了一半、開著大窗洞
    for (const [x, z, w, d, h] of [[0, -1.2, 2.2, 0.12, 0.55], [0, 1.2, 2.2, 0.12, 0.35], [-1.05, 0, 0.12, 2.4, 0.5], [1.05, -0.3, 0.12, 1.8, 0.45], [0, 0, 0.1, 1.2, 0.4]]) {
      K.box(brick, w, h, d, x, h / 2, z, { cell: [0.6, 0.6] });
      if (w > 1) for (const ox of [-0.5, 0.5]) K.box(c.stdMat(0.12, 0.08, 0.06, { roughness: 0.9 }, [0.02, 0.01, 0.01]), 0.3, 0.22, d + 0.02, x + ox, h * 0.55, z);
    }
    // 榕樹：幾根粗幹爬過牆頭，氣根垂下來，上面一片很寬的樹冠
    for (let i = 0; i < 5; i++) { const a = i * 1.3, x0 = Math.cos(a) * 0.9, z0 = Math.sin(a) * 1.0; K.rod(bark, V3(x0, 0, z0), V3(x0 * 0.3, 0.9, z0 * 0.3), 0.07); K.rod(bark, V3(x0 * 0.3, 0.9, z0 * 0.3), V3(x0 * 1.1, 1.1, z0 * 1.1), 0.05); }
    for (let i = 0; i < 30; i++) { const x = (R() - 0.5) * 2.2, z = (R() - 0.5) * 2.6; K.rod(bark, V3(x, 0.02, z), V3(x * 0.9, 0.7 + R() * 0.4, z * 0.9), 0.012 + R() * 0.012); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, d = 0.4 + R() * 0.9; K.add(leaf, new T.IcosahedronGeometry(0.55 + R() * 0.3, 1).scale(1.2, 0.55, 1.2), Math.cos(a) * d, 1.15 + R() * 0.2, Math.sin(a) * d * 1.2); }
    // 參觀用的木棧道與樓梯
    K.box(wood, 0.3, 0.04, 2.0, 0.55, 0.5, 0.1); for (const z of [-0.85, 1.05]) K.box(wood, 0.04, 0.5, 0.04, 0.55, 0.25, z);
    K.done();
  };

  // ---------------------------------------------------------------- 高雄市立圖書館總館
  // 方正的玻璃盒子，樓板從屋頂的大桁架吊下來（底層幾乎沒有柱子），每層邊緣種滿植物，屋頂是空中花園。
  SITES.push({ region: 'south', key: 'kslib', name: '高雄市立圖書館總館', x: -2031.85, z: 3205.9, angle: 0.344, hu: 3.55, hv: 3.5, skip: [[-2035.62, 3203.55]] });
  LM.kslib = (c, S) => {
    const K = Kit(c), hu = S.hu * 0.95, hv = S.hv * 0.95, R = rng(2014);
    const gw = winTex('s_lib', { nx: 10, ny: 1, frame: '#e9eef0', glass: ['#5a7a88', '#668896', '#4e6e7c'], gx: 0.06, gy: 0.12, lit: 0.8, litCols: ['#fff1c9', '#ffe7b0'], seed: 61 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.15, metalness: 0.25, map: gw.map, emissiveMap: gw.emis }, LIT);
    const white = c.stdMat(0.95, 0.96, 0.96, { roughness: 0.45 }, [0.4, 0.4, 0.42]);
    const leaf = c.stdMat(0.24, 0.5, 0.24, { roughness: 0.85, flatShading: true }, [0.03, 0.07, 0.03]);
    const NF = 8, FH = 0.36, y0 = 0.5;
    K.box(glass, hu * 1.4, y0, hv * 1.4, 0, y0 / 2, 0, { cell: [1.2, y0] });                               // 內縮的一樓大廳
    for (let f = 0; f < NF; f++) {
      const y = y0 + f * FH, inset = 0.25 + (f % 3 === 1 ? 0.35 : 0);
      K.box(glass, hu * 2 - inset * 2, FH - 0.06, hv * 2 - inset * 2, 0, y + FH / 2, 0, { cell: [1.4, FH] });
      K.box(white, hu * 2, 0.06, hv * 2, 0, y + FH - 0.03, 0);
      for (let i = 0; i < 10; i++) { const side = (R() * 4) | 0, t = (R() - 0.5) * 2, x = side < 2 ? (side ? 1 : -1) * (hu - 0.15) : t * (hu - 0.3), z = side < 2 ? t * (hv - 0.3) : (side === 2 ? 1 : -1) * (hv - 0.15); K.add(leaf, new T.IcosahedronGeometry(0.14 + R() * 0.08, 0), x, y + FH + 0.06, z); }
    }
    const top = y0 + NF * FH;
    // 屋頂桁架：四周一圈白色的格子梁
    K.box(white, hu * 2 + 0.1, 0.3, hv * 2 + 0.1, 0, top + 0.15, 0);
    for (let i = -3; i <= 3; i++) { K.box(white, 0.06, 0.32, hv * 2, i * hu / 3.5, top + 0.15, 0); K.box(white, hu * 2, 0.32, 0.06, 0, top + 0.15, i * hv / 3.5); }
    for (let i = 0; i < 14; i++) K.add(leaf, new T.IcosahedronGeometry(0.25 + R() * 0.15, 0), (R() - 0.5) * hu * 1.6, top + 0.45, (R() - 0.5) * hv * 1.6);
    K.done();
  };

  // ---------------------------------------------------------------- 美濃東門樓
  // 清代美濃庄的東門：白灰牆的城門座、中間一個拱門，上面一座紅柱兩層簷的門樓。
  SITES.push({ region: 'south', key: 'meinong', name: '美濃東門樓', x: 500.82, z: 48.37, angle: -0.67, hu: 0.55, hv: 0.5, skip: [[500.77, 47.94]], pad: 0.4 });
  LM.meinong = (c, S) => {
    const K = Kit(c), tt = tileTex();
    const m = {
      base: c.stdMat(0.86, 0.84, 0.78, { roughness: 0.85 }, [0.25, 0.24, 0.2]),
      wall: c.stdMat(0.92, 0.9, 0.84, { roughness: 0.8 }, [0.3, 0.28, 0.24]),
      col: c.stdMat(0.66, 0.14, 0.1, { roughness: 0.6 }, [0.45, 0.1, 0.05]),
      beam: c.stdMat(0.2, 0.38, 0.34, { roughness: 0.6 }, [0.07, 0.14, 0.13]),
      tile: c.stdMat(0.62, 0.3, 0.16, { roughness: 0.55, map: tt }, [0.18, 0.07, 0.03]),
      tileD: c.stdMat(0.5, 0.24, 0.12, { side: T.DoubleSide, roughness: 0.55 }, [0.15, 0.06, 0.02]),
      ridge: c.stdMat(0.62, 0.3, 0.16, { roughness: 0.5 }, [0.2, 0.08, 0.03]),
    };
    const dark = c.stdMat(0.1, 0.08, 0.07, { roughness: 0.9 }, [0.02, 0.02, 0.02]);
    K.box(m.wall, 1.0, 0.55, 0.75, 0, 0.27, 0);
    K.box(dark, 0.32, 0.34, 0.77, 0, 0.17, 0);
    K.cyl(dark, 0.16, 0.16, 0.77, 12, 0, 0.34, 0, { rx: Math.PI / 2, thL: Math.PI, th0: -Math.PI / 2 });
    K.box(m.base, 1.06, 0.06, 0.8, 0, 0.58, 0);
    K.at(0, 0.6, 0, 0);
    hall(K, m, { hu: 0.36, hv: 0.28, y0: 0, H: 0.24, nu: 3, nv: 2, r: 0.018, ov: 0.12, gh: 0.12, dbl: true, H2: 0.08, swallow: true });
    K.done();
  };

  // ---------------------------------------------------------------- 臺南市美術館一館（舊臺南警察署）
  // 1931 年的警察署：兩層樓、淺黃褐色面磚，西北角的轉角是入口，上面一座方塔；東側與南側是新增的白色展館。
  SITES.push({ region: 'south', key: 'tnam1', name: '臺南市美術館一館', x: -3021.5, z: -1009.5, angle: 0, hu: 3.8, hv: 3.8, skip: [[-3025.08, -1006.19]] });
  LM.tnam1 = (c, S) => {
    const K = Kit(c);
    const W = [-3025.1, -1006.2, -3024.5, -1005.7, -3023.4, -1006, -3020.1, -1006.8, -3019.6, -1006.9, -3019.9, -1008.1, -3020.3, -1008, -3020.6, -1009.2, -3022.3, -1010.6, -3023.4, -1010.7, -3024.6, -1010.9, -3024.7, -1009.8, -3024.5, -1009.8, -3024.7, -1008.3, -3024.8, -1008.3];
    const P = toLocalPts(S, W);
    const gw = winTex('s_tnam', { nx: 6, ny: 2, frame: '#d9c39a', glass: ['#3e4d55', '#4a5a62'], gx: 0.5, gy: 0.4, lit: 0.6, seed: 71, sill: '#c8b086' });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: gw.map, emissiveMap: gw.emis }, LIT);
    const trim = c.stdMat(0.9, 0.84, 0.72, { roughness: 0.6 }, [0.3, 0.27, 0.2]);
    const gn = winTex('s_tnam2', { nx: 12, ny: 4, frame: '#f2f2ef', glass: ['#c9cfd2', '#b9c2c6', '#d6dadb'], gx: 0.15, gy: 0.2, lit: 0.4, seed: 72 });
    const neo = c.stdMat(1, 1, 1, { roughness: 0.5, map: gn.map, emissiveMap: gn.emis }, LIT);
    const H = 1.05;
    K.loft(wall, P, [[-0.2, 1, 1], [H, 1, 1]], { cell: [2.4, H + 0.2] });
    K.loft(trim, P, [[H, 1.01, 1.01], [H + 0.12, 1.01, 1.01]], {});
    K.add(trim, capShape(P), 0, H + 0.1, 0);
    // 轉角入口與方塔
    const tx = -3024.75 - S.x, tz = -1006.05 - S.z;
    K.at(tx, 0, tz, Math.PI / 4 + Math.PI);
    K.box(trim, 1.0, H + 0.3, 0.7, 0, (H + 0.3) / 2 - 0.2, 0.1);
    K.box(wall, 0.62, 0.7, 0.62, 0, H + 0.45, 0.1, { cell: [1.2, 0.7] });
    K.box(trim, 0.72, 0.08, 0.72, 0, H + 0.84, 0.1);
    K.box(trim, 0.44, 0.22, 0.44, 0, H + 0.99, 0.1);
    for (const x of [-0.3, 0, 0.3]) K.box(c.stdMat(0.2, 0.22, 0.25, { roughness: 0.4 }, [0.7, 0.55, 0.3]), 0.16, 0.5, 0.03, x, 0.3, 0.46);
    // 新館：東側與南側的白色量體，外牆是細長的格柵
    K.at(0, 0, 0, 0);
    for (const [x0, x1, z0, z1] of [[-3020.4, -3017.95, -1012.6, -1007.3], [-3024.35, -3020.4, -1012.95, -1010.95]]) {
      const w = x1 - x0, d = z1 - z0;
      K.box(neo, w, 2.1, d, (x0 + x1) / 2 - S.x, 0.85, (z0 + z1) / 2 - S.z, { cell: [w / 2, 0.8] });
      K.box(c.stdMat(0.95, 0.95, 0.93, { roughness: 0.5 }, [0.3, 0.3, 0.3]), w + 0.08, 0.1, d + 0.08, (x0 + x1) / 2 - S.x, 1.95, (z0 + z1) / 2 - S.z);
    }
    K.done();
  };

})();
