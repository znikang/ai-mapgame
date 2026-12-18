// 地標的細緻造型（central 區）。用法同 landmarks.js：在 LM 加造型函式、在 SITES 加位置（region 一定要是 'central'）。
// 工具都從 landmarks.js 的 window.TT_LMKIT 拿；這個檔出錯只會影響這一區的新地標。
(() => {
  const T = window.THREE, X = window.TT_LMKIT, LM = window.TT_LM, SITES = window.TT_LM_SITES;
  if (!T || !X || !LM || !SITES) return;
  const { Kit, winTex, tileTex, lineTex, mkTex, rng, chamfer, notch, SQ, face, bbox, LIT, L, V3, hall, temple, brickMats, cupola, block } = X;

  // 閩南廟宇的材質：橘紅瓦、紅柱、綠色屋脊。scheme 可以換瓦色
  const templeMats = (c, o) => {
    o = o || {};
    const tt = tileTex();
    const ww = winTex('c_temple', { nx: 6, ny: 1, frame: '#7c1d14', glass: ['#3a1d12', '#b98b2a', '#4a2415'], gx: 0.3, gy: 0.2, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 31 });
    const tc = o.tile || [0.86, 0.4, 0.17];
    return {
      base: c.stdMat(0.72, 0.7, 0.65, { roughness: 0.85 }, [0.25, 0.22, 0.17]),
      wall: c.stdMat(1, 0.95, 0.9, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.36],
      col: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.5, 0.14, 0.05]),
      beam: c.stdMat(0.16, 0.38, 0.36, { roughness: 0.6 }, [0.06, 0.16, 0.14]),
      tile: c.stdMat(tc[0], tc[1], tc[2], { roughness: 0.5, map: tt }, [tc[0] * 0.28, tc[1] * 0.25, tc[2] * 0.2]),
      tileD: c.stdMat(tc[0] * 0.76, tc[1] * 0.7, tc[2] * 0.6, { side: T.DoubleSide, roughness: 0.55 }, [0.2, 0.08, 0.02]),
      ridge: o.ridge ? c.stdMat(o.ridge[0], o.ridge[1], o.ridge[2], { roughness: 0.5 }, [o.ridge[0] * 0.4, o.ridge[1] * 0.4, o.ridge[2] * 0.4]) : c.stdMat(0.2, 0.52, 0.42, { roughness: 0.5 }, [0.08, 0.24, 0.18]),
    };
  };
  // 一座香爐（廟埕上的大香爐）
  const censer = (K, mat, x, z, s) => {
    K.cyl(mat, 0.09 * s, 0.07 * s, 0.1 * s, 10, x, 0.05 * s, z);
    K.cyl(mat, 0.11 * s, 0.09 * s, 0.05 * s, 10, x, 0.125 * s, z);
    K.cyl(mat, 0.02 * s, 0.07 * s, 0.12 * s, 6, x, 0.21 * s, z);
  };

  // ---------------------------------------------------------------- 彰化扇形車庫
  // 1922 年的扇形機關車庫：十二股車房圍著前面的轉車台排成扇形，是台灣僅存還在使用的扇形車庫。
  // 屋頂中段有一道高起的採光通風天窗，每股屋頂各有一支排煙筒。原點在轉車台中心。
  LM.roundhouse = (c) => {
    const K = Kit(c);
    const fw = winTex('c_fan', { nx: 5, ny: 1, frame: '#d8ccb0', glass: ['#3b4046', '#454a50', '#353a40'], gx: 0.45, gy: 0.35, lit: 0.5, seed: 41 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.8, map: fw.map, emissiveMap: fw.emis }, LIT);
    const cream = c.stdMat(0.86, 0.81, 0.69, { roughness: 0.8 }, [0.35, 0.32, 0.25]);
    const roof = c.stdMat(0.36, 0.38, 0.38, { roughness: 0.7 }, [0.06, 0.06, 0.06]);
    const cw = winTex('c_fanclr', { nx: 6, ny: 1, frame: '#555b5e', glass: ['#9fb4bf', '#8ea5b1'], gx: 0.2, gy: 0.3, lit: 0.7, seed: 42 });
    const clr = c.stdMat(1, 1, 1, { roughness: 0.4, map: cw.map, emissiveMap: cw.emis }, LIT);
    const door = c.stdMat(0.16, 0.17, 0.18, { roughness: 0.7 }, [0.55, 0.42, 0.22]);
    const conc = c.stdMat(0.62, 0.61, 0.58, { roughness: 0.9 }, [0.18, 0.18, 0.17]);
    const gravel = c.stdMat(0.47, 0.43, 0.38, { roughness: 1 }, [0.1, 0.09, 0.08]);
    const steel = c.stdMat(0.5, 0.5, 0.52, { roughness: 0.4, metalness: 0.6 }, [0.2, 0.2, 0.2]);
    const tie = c.stdMat(0.33, 0.27, 0.22, { roughness: 0.95 }, [0.08, 0.06, 0.05]);
    const P = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];
    const quad = (r0, r1, a0, a1) => [P(r0, a0), P(r0, a1), P(r1, a1), P(r1, a0)];
    const D = Math.PI / 180, A0 = -73 * D, A1 = 51 * D, N = 12, dA = (A1 - A0) / N, R0 = 2.8, R1 = 5.35, H = 0.85;
    // 地面：碎石道床
    K.cyl(gravel, 2.9, 2.9, 0.03, 48, 0, 0.015, 0);
    for (let i = 0; i < N; i++) {
      const a0 = A0 + i * dA, a1 = a0 + dA, am = a0 + dA / 2;
      K.loft(wall, quad(R0 + 0.06, R1, a0, a1), [[0, 1], [H, 1]], { cell: [1.7, H], capMat: roof });
      // 屋頂：前緣出挑的屋簷、中段高起的天窗、每股一支排煙筒
      K.loft(roof, quad(R0 - 0.12, R1 + 0.04, a0 + 0.002, a1 - 0.002), [[H, 1], [H + 0.05, 1]]);
      K.loft(clr, quad(3.35, 4.75, a0 + dA * 0.18, a1 - dA * 0.18), [[H + 0.05, 1], [H + 0.24, 1]], { cell: [0.9, 0.19], capMat: roof });
      K.loft(roof, quad(3.28, 4.82, a0 + dA * 0.14, a1 - dA * 0.14), [[H + 0.24, 1], [H + 0.29, 1]]);
      const [vx, vz] = P(3.0, am);
      K.box(cream, 0.14, 0.26, 0.14, vx, H + 0.13, vz, { ry: -am });
      K.box(roof, 0.2, 0.04, 0.2, vx, H + 0.28, vz, { ry: -am });
      // 正面：深色的大門（上面一排氣窗）、門柱
      const [dx, dz] = P(R0 + 0.04, am), w = 2 * (R0 + 0.04) * Math.sin(dA / 2);
      K.box(door, w * 0.82, H * 0.82, 0.04, dx, H * 0.41, dz, { ry: -am });
      K.box(cream, w, H * 0.12, 0.07, dx, H * 0.89, dz, { ry: -am });
      const [px, pz] = P(R0 + 0.02, a0);
      K.box(cream, 0.13, H, 0.12, px, H / 2, pz, { ry: -a0 });
      // 軌道：從轉車台通到每一股車房
      for (const s of [-1, 1]) {
        const off = 0.072 * s, len = R1 - 0.3 - 1.12, rm = 1.12 + len / 2, [rx, rz] = P(rm, am);
        K.box(steel, 0.022, 0.025, len, rx + Math.cos(am) * off, 0.045, rz + Math.sin(am) * off, { ry: -am });
      }
      { const len = R1 - 0.3 - 1.12, [rx, rz] = P(1.12 + len / 2, am); K.box(tie, 0.26, 0.012, len, rx, 0.034, rz, { ry: -am }); }
    }
    { const [px, pz] = P(R0 + 0.02, A1); K.box(cream, 0.13, H, 0.12, px, H / 2, pz, { ry: -A1 }); }
    // 兩端的山牆
    for (const a of [A0, A1]) { const [ex, ez] = P((R0 + R1) / 2, a); K.box(cream, 0.06, H + 0.06, R1 - R0 + 0.1, ex, (H + 0.06) / 2, ez, { ry: -a }); }
    // 轉車台：圓形的坑、可以轉的橋、一端的操作亭
    K.cyl(conc, 1.12, 1.12, 0.06, 40, 0, 0.03, 0, { open: true });
    K.cyl(c.stdMat(0.3, 0.28, 0.26, { roughness: 1 }), 1.1, 1.1, 0.01, 40, 0, 0.005, 0);
    K.cyl(steel, 1.0, 1.0, 0.012, 48, 0, 0.012, 0, { open: true });
    const br = 0.35;
    K.at(0, 0, 0, br);
    K.box(c.stdMat(0.18, 0.18, 0.19, { roughness: 0.6 }, [0.05, 0.05, 0.05]), 0.32, 0.08, 2.2, 0, 0.05, 0);
    for (const s of [-1, 1]) K.box(steel, 0.022, 0.025, 2.2, s * 0.072, 0.1, 0);
    for (const s of [-1, 1]) K.box(c.stdMat(0.85, 0.7, 0.15, { roughness: 0.6 }, [0.4, 0.3, 0.05]), 0.02, 0.08, 2.1, s * 0.17, 0.14, 0);
    K.box(c.stdMat(0.2, 0.36, 0.55, { roughness: 0.6 }, [0.3, 0.4, 0.5]), 0.22, 0.22, 0.24, 0.3, 0.12, 1.02);
    K.box(roof, 0.28, 0.03, 0.3, 0.3, 0.245, 1.02);
    K.at(0, 0, 0, 0);
    // 往南出去的進出線
    for (const a of [Math.PI, Math.PI - 0.32]) {
      const len = 3.0, [rx, rz] = P(1.12 + len / 2, a);
      K.box(tie, 0.26, 0.012, len, rx, 0.034, rz, { ry: -a });
      for (const s of [-1, 1]) K.box(steel, 0.022, 0.025, len, rx + Math.cos(a) * 0.072 * s, 0.045, rz + Math.sin(a) * 0.072 * s, { ry: -a });
    }
    // 機車頭：一部黑色蒸汽機車停在轉車台上，幾部柴電機車停在車房門口
    const black = c.stdMat(0.08, 0.08, 0.09, { roughness: 0.45, metalness: 0.3 }, [0.02, 0.02, 0.02]);
    const redW = c.stdMat(0.6, 0.1, 0.08, { roughness: 0.6 }, [0.2, 0.03, 0.02]);
    const steam = (ry) => {
      K.at(0, 0, 0, ry);
      K.cyl(black, 0.1, 0.1, 0.95, 14, 0, 0.27, -0.1, { rx: Math.PI / 2 });
      K.box(black, 0.26, 0.3, 0.38, 0, 0.32, 0.5);
      K.box(black, 0.3, 0.03, 0.42, 0, 0.485, 0.5);
      K.box(black, 0.24, 0.2, 0.5, 0, 0.26, 0.95);
      K.cyl(black, 0.04, 0.045, 0.14, 8, 0, 0.42, -0.45);
      K.cyl(black, 0.05, 0.05, 0.08, 8, 0, 0.39, 0.05);
      for (const s of [-1, 1]) for (const zz of [-0.15, 0.08, 0.3]) K.cyl(redW, 0.08, 0.08, 0.03, 12, s * 0.1, 0.11, zz, { rz: Math.PI / 2 });
      K.box(redW, 0.24, 0.05, 0.03, 0, 0.12, -0.6);
    };
    steam(br);
    const diesel = (bearing, r, col) => {
      const [x, z] = P(r, bearing), m = c.stdMat(col[0], col[1], col[2], { roughness: 0.5 }, [col[0] * 0.3, col[1] * 0.3, col[2] * 0.3]);
      K.at(x, 0, z, -bearing);
      K.box(m, 0.27, 0.3, 1.5, 0, 0.27, 0);
      K.box(c.stdMat(0.92, 0.9, 0.85, { roughness: 0.6 }, [0.3, 0.3, 0.28]), 0.275, 0.05, 1.5, 0, 0.2, 0);
      K.box(black, 0.24, 0.1, 1.3, 0, 0.07, 0);
      K.box(door, 0.2, 0.08, 0.02, 0, 0.34, 0.75);
    };
    diesel(A0 + dA * 2.5, R0 + 0.35, [0.18, 0.28, 0.6]);
    diesel(A0 + dA * 5.5, R0 + 0.55, [0.9, 0.5, 0.12]);
    diesel(A0 + dA * 8.5, R0 + 0.3, [0.18, 0.28, 0.6]);
    diesel(A0 + dA * 10.5, R0 + 0.9, [0.75, 0.15, 0.12]);
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 臺中驛（1917 年的舊臺中車站）
  // 紅磚配白色橫帶的辰野式建築：中央是突出的車寄與方形鐘塔（四面時鐘、上面是曲線的馬薩式尖頂），
  // 兩翼是灰黑色的高斜屋頂與老虎窗。正面朝西北（臺灣大道那一側），後面是鐵道。
  LM.tcstation = (c) => {
    const K = Kit(c), m = brickMats(c), cell = [1.6, 0.6];
    const slate = c.stdMat(0.27, 0.29, 0.31, { roughness: 0.55 }, [0.05, 0.05, 0.06]);
    const clock = c.stdMat(0.95, 0.94, 0.9, { roughness: 0.5 }, [0.9, 0.85, 0.65]);
    const wing = (x0, x1, z0, z1, h, rh) => {
      const sx = x1 - x0, sz = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      K.box(m.brick, sx, h, sz, x, h / 2, z, { cell });
      K.box(m.white, sx + 0.04, 0.12, sz + 0.04, x, 0.06, z);
      K.box(m.white, sx + 0.06, 0.05, sz + 0.06, x, h * 0.55, z);
      K.box(m.white, sx + 0.1, 0.06, sz + 0.1, x, h + 0.03, z);
      // 高斜的四坡屋頂（下陡上緩，像馬薩式）
      K.loft(slate, SQ, [[h + 0.06, sx / 2 + 0.06, sz / 2 + 0.06], [h + rh * 0.65, sx / 2 - rh * 0.22, sz / 2 - rh * 0.22], [h + rh, sx / 2 - rh * 0.55, Math.max(0.03, sz / 2 - rh * 0.55)]], { x, z });
      // 老虎窗
      const nd = Math.max(1, Math.round(sx / 0.55));
      for (let i = 0; i < nd; i++) for (const s of [-1, 1]) {
        const dx = x0 + (i + 0.5) * sx / nd, dz = z + s * (sz / 2 - rh * 0.12);
        K.box(m.white, 0.12, 0.16, 0.14, dx, h + rh * 0.28, dz);
        K.box(m.dark, 0.07, 0.1, 0.01, dx, h + rh * 0.27, dz + s * 0.07);
        K.at(dx, h + rh * 0.36, dz, Math.PI / 2);
        K.gable(slate, m.white, { hu: 0.08, hv: 0.08, h: 0.07, y: 0, over: 0.02, p: 1 });
        K.at(0, 0, 0, 0);
      }
    };
    // 兩翼：西側（+x）是挑高的候車大廳，東側（-x）較低
    wing(0.5, 2.88, -0.72, 0.72, 0.72, 0.55);
    wing(-2.88, -0.5, -0.72, 0.72, 0.62, 0.45);
    // 兩翼外端的山牆突出
    for (const s of [-1, 1]) { K.box(m.brick, 0.5, 0.8, 1.62, s * 2.6, 0.4, 0); K.box(m.white, 0.55, 0.06, 1.66, s * 2.6, 0.83, 0); }
    // 西側延伸的低矮附屬棟
    K.box(m.brick, 1.4, 0.45, 1.42, 3.6, 0.225, -0.05, { cell });
    K.box(m.white, 1.44, 0.05, 1.46, 3.6, 0.47, -0.05);
    K.loft(slate, SQ, [[0.49, 0.72, 0.73], [0.75, 0.4, 0.3]], { x: 3.6, z: -0.05 });
    // 中央大廳：高一截、正面突出
    K.box(m.brick, 1.0, 1.05, 1.6, 0, 0.525, 0.04, { cell });
    for (const y of [0.06, 0.55, 1.06]) K.box(m.white, 1.05, y < 0.1 ? 0.12 : 0.06, 1.65, 0, y, 0.04);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(m.white, 0.08, 1.05, 0.08, sx * 0.5, 0.525, 0.04 + sz * 0.8);
    // 車寄：正面三個拱門、上面是陽台
    K.box(m.brick, 0.86, 0.5, 0.4, 0, 0.25, 1.02, { cell });
    for (const x of [-0.26, 0, 0.26]) { K.box(m.dark, 0.16, 0.26, 0.02, x, 0.15, 1.225); K.cyl(m.dark, 0.08, 0.08, 0.02, 12, x, 0.28, 1.225, { rx: Math.PI / 2, thL: Math.PI, th0: -Math.PI / 2 }); }
    K.box(m.white, 0.92, 0.05, 0.46, 0, 0.52, 1.02);
    K.ring(m.white, 0.44, 0.21, 0.545, 0.06, 0.025);
    // 中央大廳的山牆頂
    K.at(0, 0, 0.04, Math.PI / 2);
    K.gable(slate, m.brick, { hu: 0.82, hv: 0.5, h: 0.32, y: 1.09, over: 0.03, p: 1, ridge: m.roof, ridgeH: 0.03, ridgeW: 0.04 });
    K.at(0, 0, 0, 0);
    // 鐘塔：方形磚塔、四面時鐘、曲線的尖頂、頂上的避雷針
    const tz = 0.45, tw = 0.29;
    K.box(m.brick, tw * 2, 0.6, tw * 2, 0, 1.25 + 0.3, tz, { cell: [0.6, 0.6] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(m.white, 0.06, 0.6, 0.06, sx * tw, 1.55, tz + sz * tw);
    K.box(m.white, tw * 2 + 0.06, 0.05, tw * 2 + 0.06, 0, 1.86, tz);
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a);
      K.cyl(clock, 0.17, 0.17, 0.03, 20, nx * (tw + 0.005), 1.62, tz + nz * (tw + 0.005), { rx: Math.PI / 2, ry: a });
      K.box(m.dark, 0.02, 0.12, 0.01, nx * (tw + 0.025), 1.66, tz + nz * (tw + 0.025), { ry: a });
      K.box(m.dark, 0.08, 0.018, 0.01, nx * (tw + 0.025) + Math.cos(a) * 0.03, 1.62, tz + nz * (tw + 0.025) - Math.sin(a) * 0.03, { ry: a });
    }
    K.lathe(slate, [[0.43, 1.86], [0.41, 1.95], [0.34, 2.12], [0.2, 2.28], [0.12, 2.32], [0.0, 2.33]], 4, 0, 0, tz, { ry: Math.PI / 4, flat: true });
    K.box(m.white, 0.18, 0.14, 0.18, 0, 2.38, tz);
    K.lathe(slate, [[0.14, 2.45], [0.08, 2.55], [0.0, 2.62]], 4, 0, 0, tz, { ry: Math.PI / 4, flat: true });
    K.cyl(m.white, 0.008, 0.015, 0.3, 6, 0, 2.77, tz);
    // 鐘塔四角的小尖塔
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.cyl(m.white, 0.03, 0.03, 0.1, 6, sx * (tw + 0.02), 1.93, tz + sz * (tw + 0.02)); K.cyl(slate, 0.0, 0.035, 0.1, 6, sx * (tw + 0.02), 2.03, tz + sz * (tw + 0.02)); }
    // 後面月台的雨棚
    const wood = c.stdMat(0.42, 0.3, 0.2, { roughness: 0.8 }, [0.1, 0.07, 0.04]);
    K.box(slate, 5.6, 0.04, 0.5, -0.2, 0.42, -1.02, { rx: 0.08 });
    for (let i = 0; i <= 8; i++) K.box(wood, 0.04, 0.4, 0.04, L(-2.9, 2.5, i / 8), 0.2, -1.18);
    K.done();
  };

  // ---------------------------------------------------------------- 竹塹城迎曦門（新竹東門）
  // 1829 年的竹塹城東門：花崗岩的城台，中間一道東西向的拱門，上面是重簷歇山頂的城樓，四周有女兒牆。
  LM.yingxi = (c) => {
    const K = Kit(c), tt = tileTex();
    const stone = c.stdMat(0.62, 0.6, 0.55, { roughness: 0.9, map: lineTex('c_granite', 6, 8, '#ffffff', '#b9b4aa', 2) }, [0.22, 0.2, 0.17]);
    const m = {
      base: stone,
      wall: c.stdMat(0.86, 0.8, 0.7, { roughness: 0.75 }, [0.45, 0.38, 0.26]),
      col: c.stdMat(0.55, 0.12, 0.08, { roughness: 0.65 }, [0.45, 0.12, 0.05]),
      beam: c.stdMat(0.3, 0.12, 0.08, { roughness: 0.6 }, [0.12, 0.05, 0.03]),
      tile: c.stdMat(0.42, 0.42, 0.42, { roughness: 0.55, map: tt }, [0.08, 0.08, 0.08]),
      tileD: c.stdMat(0.3, 0.3, 0.3, { side: T.DoubleSide, roughness: 0.6 }, [0.06, 0.06, 0.06]),
      ridge: c.stdMat(0.62, 0.2, 0.14, { roughness: 0.6 }, [0.25, 0.08, 0.05]),
    };
    const hb = 0.56, pw = 0.2, spring = 0.24;
    // 城台：用帶拱洞的剖面往東西擠出
    const sh = new T.Shape();
    sh.moveTo(-0.62, 0); sh.lineTo(-pw, 0); sh.lineTo(-pw, spring); sh.absarc(0, spring, pw, Math.PI, 0, true); sh.lineTo(pw, 0); sh.lineTo(0.62, 0); sh.lineTo(0.58, hb); sh.lineTo(-0.58, hb); sh.lineTo(-0.62, 0);
    const ex = new T.ExtrudeGeometry(sh, { depth: 0.92, bevelEnabled: false, curveSegments: 12 });
    const uv = ex.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 1.5);
    K.add(stone, ex, -0.46, 0, 0, { ry: Math.PI / 2 });
    K.box(c.stdMat(0.2, 0.18, 0.16, { roughness: 0.9 }), 0.92, 0.01, pw * 2, 0, 0.005, 0);
    // 城台上的女兒牆
    K.ring(m.wall, 0.44, 0.56, hb, 0.1, 0.05);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) K.box(m.ridge, 0.04, 0.02, 0.06, L(-0.4, 0.4, i / 8), hb + 0.11, s * 0.56);
    K.box(m.base, 0.84, 0.02, 1.08, 0, hb + 0.01, 0);
    // 城樓：重簷歇山，屋脊南北向，正面朝東
    K.at(0, hb, 0, Math.PI / 2);
    hall(K, m, { hu: 0.4, hv: 0.27, y0: 0.04, H: 0.3, nu: 4, nv: 2, r: 0.018, ov: 0.13, gh: 0.16, dbl: true, H2: 0.1 });
    K.at(0, 0, 0, 0);
    // 門額
    K.box(c.stdMat(0.15, 0.2, 0.35, { roughness: 0.5 }, [0.05, 0.07, 0.12]), 0.02, 0.06, 0.18, 0.47, 0.48, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 鹿港龍山寺
  // 坐東朝西：山門、五門殿（後面接著有八卦藻井的戲台）、拜殿與正殿、後殿，四周圍牆與兩側廊道。
  LM.lklongshan = (c) => {
    const K = Kit(c), m = templeMats(c);
    const at = (x, z, ry, y) => K.at(x, y || 0, z, ry || 0);
    K.box(m.base, 3.3, 0.05, 8.9, -0.05, 0.025, 0);
    // 圍牆（紅磚、上面壓瓦）
    const brick = c.stdMat(0.62, 0.27, 0.19, { roughness: 0.85 }, [0.25, 0.1, 0.07]);
    at(-0.05, 0);
    K.ring(brick, 1.62, 4.42, 0, 0.3, 0.08);
    K.ring(m.tileD, 1.62, 4.42, 0.3, 0.04, 0.14);
    // 山門
    at(-0.05, 4.1); hall(K, m, { hu: 0.85, hv: 0.34, H: 0.36, nu: 4, r: 0.022, ov: 0.18, gh: 0.2, swallow: true });
    // 五門殿與戲台
    at(-0.05, 2.55); hall(K, m, { hu: 1.45, hv: 0.5, H: 0.42, nu: 6, r: 0.026, ov: 0.22, gh: 0.28, swallow: true });
    at(-0.05, 1.75); hall(K, m, { hu: 0.42, hv: 0.36, y0: 0.18, H: 0.3, nu: 2, nv: 2, r: 0.022, ov: 0.18, gh: 0.22, swallow: true });
    // 拜殿、正殿（重簷）
    at(-0.05, 0.35); hall(K, m, { hu: 0.75, hv: 0.36, y0: 0.12, H: 0.4, nu: 4, r: 0.024, ov: 0.2, gh: 0.22, swallow: true });
    at(-0.05, -0.95); hall(K, m, { hu: 1.2, hv: 0.78, y0: 0.18, H: 0.48, nu: 6, nv: 4, r: 0.03, ov: 0.3, gh: 0.36, dbl: true, H2: 0.14, swallow: true });
    at(-0.05, 0); K.stairs(m.base, 0.7, 0.18, 3, 0.06, 0, 0, -0.17);
    // 後殿
    at(-0.05, -3.75); hall(K, m, { hu: 1.45, hv: 0.55, y0: 0.1, H: 0.44, nu: 7, r: 0.026, ov: 0.24, gh: 0.3, swallow: true });
    // 兩側廊道
    for (const sx of [-1, 1]) { at(-0.05 + sx * 1.38, 0.1, Math.PI / 2); hall(K, m, { hu: 2.9, hv: 0.18, H: 0.3, nu: 12, nv: 1, r: 0.016, ov: 0.1, gh: 0.1 }); }
    at(0, 0);
    censer(K, c.stdMat(0.35, 0.3, 0.22, { roughness: 0.5, metalness: 0.4 }, [0.2, 0.1, 0.05]), -0.05, 1.05, 1.2);
    K.done();
  };

  // ---------------------------------------------------------------- 鹿港天后宮
  // 中山路北端的媽祖廟，坐東朝西（面向中山路）：三川殿、正殿（重簷）、後殿（兩層的凌霄寶殿），中間以廊道相連。
  LM.lktianhou = (c) => {
    const K = Kit(c), m = templeMats(c, { ridge: [0.92, 0.62, 0.16] });
    const at = (x, z, ry, y) => K.at(x, y || 0, z, ry || 0);
    K.box(m.base, 2.0, 0.05, 6.2, 0, 0.025, 0);
    K.box(m.base, 2.2, 0.03, 1.2, 0, 0.015, 3.6);                                                     // 廟埕
    at(0, 2.5); hall(K, m, { hu: 0.9, hv: 0.5, y0: 0.08, H: 0.42, nu: 4, r: 0.024, ov: 0.2, gh: 0.26, swallow: true, dbl: true, H2: 0.08 });
    for (const sx of [-1, 1]) { at(sx * 0.78, 1.4, Math.PI / 2); hall(K, m, { hu: 0.55, hv: 0.16, H: 0.3, nu: 3, nv: 1, r: 0.016, ov: 0.08, gh: 0.09 }); }
    at(0, -0.15); hall(K, m, { hu: 0.88, hv: 0.88, y0: 0.15, H: 0.46, nu: 5, nv: 5, r: 0.028, ov: 0.26, gh: 0.32, dbl: true, H2: 0.12, swallow: true });
    at(0, 0); K.stairs(m.base, 0.5, 0.15, 3, 0.06, 0, 0, 0.88);
    for (const sx of [-1, 1]) { at(sx * 0.82, -1.85, Math.PI / 2); hall(K, m, { hu: 0.5, hv: 0.14, H: 0.3, nu: 3, nv: 1, r: 0.016, ov: 0.08, gh: 0.09 }); }
    at(0, -2.62); hall(K, m, { hu: 0.92, hv: 0.42, y0: 0.08, H: 0.62, nu: 5, r: 0.024, ov: 0.2, gh: 0.24, swallow: true, dbl: true, H2: 0.3 });
    at(0, 0);
    censer(K, c.stdMat(0.35, 0.3, 0.22, { roughness: 0.5, metalness: 0.4 }, [0.2, 0.1, 0.05]), 0, 1.35, 1.2);
    K.done();
  };

  // ---------------------------------------------------------------- 新竹車站
  // 1913 年的巴洛克式車站：灰白洗石子的外牆，中央是高起的大廳與鐘塔（四面時鐘、陡峭的四坡尖頂），
  // 兩翼是較低的四坡屋頂。正面朝西北（中正路、東門那一側），後面是月台；兩側接著低矮的月台建築。
  LM.hcstation = (c) => {
    const K = Kit(c);
    const sw = winTex('c_hcs', { nx: 6, ny: 2, frame: '#d9d6cc', glass: ['#2f353b', '#3a4046', '#2a3036'], gx: 0.5, gy: 0.45, lit: 0.45, sill: '#eeebe2', seed: 51 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.8, map: sw.map, emissiveMap: sw.emis }, LIT);
    const stone = c.stdMat(0.85, 0.83, 0.77, { roughness: 0.8 }, [0.35, 0.33, 0.28]);
    const slate = c.stdMat(0.26, 0.3, 0.32, { roughness: 0.55 }, [0.05, 0.05, 0.06]);
    const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
    const clock = c.stdMat(0.95, 0.94, 0.9, { roughness: 0.5 }, [0.9, 0.85, 0.65]);
    const grey = c.stdMat(0.6, 0.6, 0.6, { roughness: 0.7 }, [0.15, 0.15, 0.15]);
    const cell = [1.5, 0.75];
    // 兩翼
    for (const s of [-1, 1]) {
      const x = s * 1.75;
      K.box(wall, 2.0, 0.62, 1.4, x, 0.31, 0, { cell });
      K.box(stone, 2.04, 0.1, 1.44, x, 0.05, 0);
      K.box(stone, 2.08, 0.06, 1.48, x, 0.65, 0);
      K.loft(slate, SQ, [[0.68, 1.06, 0.76], [1.0, 0.7, 0.32]], { x });
      K.box(wall, 0.5, 0.7, 1.48, s * 2.6, 0.35, 0, { cell });                                        // 兩端稍高的端部
      K.box(stone, 0.54, 0.06, 1.52, s * 2.6, 0.73, 0);
      K.loft(slate, SQ, [[0.76, 0.28, 0.76], [1.02, 0.1, 0.5]], { x: s * 2.6 });
    }
    // 中央大廳：高兩層，正面是大山牆，山牆上一個大圓拱窗
    K.box(wall, 1.5, 1.02, 1.5, 0, 0.51, 0, { cell });
    K.box(stone, 1.54, 0.1, 1.54, 0, 0.05, 0);
    K.box(stone, 1.56, 0.06, 1.56, 0, 1.05, 0);
    for (const sx of [-1, 1]) K.box(stone, 0.1, 1.08, 0.1, sx * 0.75, 0.54, -0.76);
    K.box(dark, 0.6, 0.5, 0.02, 0, 0.6, -0.76);
    K.cyl(dark, 0.3, 0.3, 0.02, 16, 0, 0.85, -0.76, { rx: Math.PI / 2, th0: -Math.PI / 2, thL: Math.PI });
    K.cyl(stone, 0.34, 0.34, 0.03, 16, 0, 0.85, -0.765, { rx: Math.PI / 2, th0: -Math.PI / 2, thL: Math.PI, open: true });
    K.at(0, 0, 0, Math.PI / 2);
    K.gable(slate, wall, { hu: 0.78, hv: 0.76, h: 0.42, y: 1.08, over: 0.04, p: 1, ridge: grey, ridgeH: 0.03, ridgeW: 0.04 });
    K.at(0, 0, 0, 0);
    // 入口的門廊
    K.box(stone, 1.2, 0.08, 0.35, 0, 0.42, -0.92);
    for (const x of [-0.5, -0.17, 0.17, 0.5]) K.box(stone, 0.06, 0.38, 0.06, x, 0.19, -1.06);
    for (const x of [-0.3, 0, 0.3]) K.box(dark, 0.2, 0.32, 0.02, x, 0.16, -0.755);
    // 鐘塔：在大廳正中央往上，方塔、四面時鐘、陡峭的四坡尖頂、頂上的尖飾
    const tz = -0.2, tw = 0.27;
    K.box(stone, tw * 2, 0.55, tw * 2, 0, 1.25 + 0.275, tz);
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a);
      K.cyl(clock, 0.16, 0.16, 0.03, 20, nx * (tw + 0.005), 1.56, tz + nz * (tw + 0.005), { rx: Math.PI / 2, ry: a });
      K.box(dark, 0.018, 0.11, 0.01, nx * (tw + 0.025), 1.6, tz + nz * (tw + 0.025), { ry: a });
      K.box(dark, 0.07, 0.016, 0.01, nx * (tw + 0.025) + Math.cos(a) * 0.028, 1.56, tz + nz * (tw + 0.025) - Math.sin(a) * 0.028, { ry: a });
    }
    K.box(stone, tw * 2 + 0.08, 0.05, tw * 2 + 0.08, 0, 1.82, tz);
    K.lathe(slate, [[0.44, 1.84], [0.3, 2.05], [0.16, 2.3], [0.06, 2.48], [0, 2.52]], 4, 0, 0, tz, { ry: Math.PI / 4, flat: true });
    for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; K.box(stone, 0.1, 0.12, 0.08, Math.sin(a) * 0.24, 1.98, tz + Math.cos(a) * 0.24, { ry: a }); }
    K.cyl(grey, 0.008, 0.02, 0.25, 6, 0, 2.62, tz);
    // 兩側接著的低矮月台建築與雨棚
    for (const s of [-1, 1]) {
      K.box(c.stdMat(0.78, 0.77, 0.74, { roughness: 0.8 }, [0.3, 0.3, 0.28]), 4.3, 0.36, 1.2, s * 5.0, 0.18, 0.05);
      K.box(grey, 4.4, 0.05, 1.45, s * 5.0, 0.385, 0.05);
    }
    K.box(grey, 14.2, 0.04, 0.6, 0, 0.42, 1.05);
    for (let i = 0; i <= 14; i++) K.box(grey, 0.04, 0.42, 0.04, L(-7, 7, i / 14), 0.21, 1.3);
    K.done();
  };

  // ---------------------------------------------------------------- 臺中州廳
  // 1913 年森山松之助設計：白色的兩層樓，平面是開口朝西的 V 字形，主入口在東邊的轉角，
  // 轉角有成對的科林斯柱門廊，上面是高聳的馬薩式屋頂；其他部分是灰黑色的馬薩式屋頂加老虎窗。
  LM.tzhall = (c) => {
    const K = Kit(c);
    const ww = winTex('c_tzh', { nx: 6, ny: 2, frame: '#ece6d6', glass: ['#3b3f44', '#43474c', '#33373c'], gx: 0.55, gy: 0.42, lit: 0.4, sill: '#f6f2e8', seed: 61 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const white = c.stdMat(0.95, 0.93, 0.87, { roughness: 0.7 }, [0.5, 0.46, 0.38]);
    const slate = c.stdMat(0.28, 0.3, 0.33, { roughness: 0.55 }, [0.05, 0.05, 0.06]);
    const dark = c.stdMat(0.1, 0.1, 0.12, { roughness: 0.5 }, [0.7, 0.55, 0.3]);
    const H = 0.9, cell = [1.6, H / 2];
    const ax = 2.3;                                                                                   // 轉角（東側）的 x
    const wing = (dx, dz, len, w) => {
      const n = Math.hypot(dx, dz), ux = dx / n, uz = dz / n, ry = Math.atan2(-uz, ux);
      const cx = ax + ux * (len / 2 + 0.2) - 0.55, cz = uz * (len / 2 + 0.2);
      K.box(wall, len, H, w, cx, H / 2, cz, { ry, cell });
      K.box(white, len + 0.04, 0.1, w + 0.04, cx, 0.05, cz, { ry });
      K.box(white, len + 0.06, 0.05, w + 0.06, cx, H * 0.5, cz, { ry });
      K.box(white, len + 0.08, 0.07, w + 0.08, cx, H + 0.035, cz, { ry });
      K.at(cx, 0, cz, ry);
      K.loft(slate, SQ, [[H + 0.07, len / 2 + 0.02, w / 2 + 0.02], [H + 0.32, len / 2 - 0.1, w / 2 - 0.12], [H + 0.42, len / 2 - 0.3, w / 2 - 0.4]]);
      const nd = Math.round(len / 0.5);
      for (let i = 0; i < nd; i++) for (const s of [-1, 1]) {
        const x = -len / 2 + (i + 0.5) * len / nd, z = s * (w / 2 - 0.06);
        K.box(white, 0.1, 0.13, 0.1, x, H + 0.2, z);
        K.box(dark, 0.06, 0.08, 0.01, x, H + 0.2, z + s * 0.05);
        K.cyl(slate, 0.06, 0.06, 0.1, 8, x, H + 0.265, z, { rx: Math.PI / 2, thL: Math.PI, th0: -Math.PI / 2 });
      }
      K.at(0, 0, 0, 0);
      // 兩端的山牆突出
      const ex = cx + ux * len / 2, ez = cz + uz * len / 2;
      K.box(wall, 0.4, H + 0.1, w + 0.12, ex - ux * 0.2, (H + 0.1) / 2, ez - uz * 0.2, { ry, cell });
    };
    wing(-4.3, -3.8, 5.1, 1.35);
    wing(-4.1, 4.5, 5.3, 1.35);
    // 轉角的入口棟：較高、馬薩式高屋頂、頂上小塔
    const ex = ax - 0.8;
    K.box(wall, 1.6, H + 0.15, 1.7, ex, (H + 0.15) / 2, 0, { cell });
    K.box(white, 1.64, 0.1, 1.74, ex, 0.05, 0);
    K.box(white, 1.66, 0.07, 1.76, ex, H + 0.185, 0);
    K.loft(slate, SQ, [[H + 0.22, 0.82, 0.86], [H + 0.62, 0.62, 0.66], [H + 0.72, 0.3, 0.34]], { x: ex });
    K.box(white, 0.3, 0.06, 0.34, ex, H + 0.75, 0);
    K.lathe(slate, [[0.17, H + 0.78], [0.12, H + 0.95], [0.0, H + 1.05]], 4, ex, 0, 0, { ry: Math.PI / 4, flat: true });
    K.cyl(white, 0.008, 0.015, 0.2, 6, ex, H + 1.14, 0);
    for (const s of [-1, 1]) { K.box(white, 0.12, 0.18, 0.12, ex + 0.62, H + 0.4, s * 0.45); K.cyl(slate, 0.07, 0.07, 0.12, 8, ex + 0.62, H + 0.49, s * 0.45, { rz: Math.PI / 2, thL: Math.PI, th0: 0 }); }
    // 門廊：成對的白色柱子、上面是二樓陽台
    K.box(white, 0.45, 0.08, 1.2, ax + 0.2, H * 0.5, 0);
    K.box(white, 0.45, 0.08, 1.2, ax + 0.2, H + 0.04, 0);
    for (const z of [-0.5, -0.4, -0.12, 0.12, 0.4, 0.5]) { K.cyl(white, 0.03, 0.035, H * 0.48, 10, ax + 0.38, H * 0.24, z); K.cyl(white, 0.026, 0.03, H * 0.46, 10, ax + 0.38, H * 0.77, z); }
    K.ring(white, 0.2, 0.58, H * 0.54, 0.05, 0.02);
    K.box(dark, 0.02, 0.3, 0.3, ax + 0.005, 0.2, 0);
    K.stairs(white, 0.7, 0.1, 3, 0.06, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 八卦山大佛
  // 1961 年落成的黑色釋迦牟尼佛坐像，高 22 公尺（連蓮座），坐在八卦山頂的平台上，面向西邊的彰化市區。
  LM.bagua = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const bronze = c.stdMat(0.27, 0.26, 0.24, { roughness: 0.45, metalness: 0.35 }, [0.04, 0.04, 0.04]);
    const stone = c.stdMat(0.78, 0.76, 0.7, { roughness: 0.85 }, [0.25, 0.24, 0.2]);
    const sph = (r, sx, sy, sz, x, y, z, o) => K.add(bronze, new T.SphereGeometry(r, 20, 14).scale(sx, sy, sz), x, y, z, o);
    let lo = 0; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) lo = Math.min(lo, gh(x, z));
    // 八角平台與台階
    K.cyl(stone, 1.15, 1.2, 0.25 - lo, 8, 0, (0.25 + lo) / 2, 0, { ry: Math.PI / 8 });
    K.ring(stone, 1.0, 1.0, 0.25, 0.06, 0.03);
    K.stairs(stone, 0.5, 0.25, 4, 0.08, 0, 0, 1.12);
    // 蓮座
    const y0 = 0.25;
    K.cyl(stone, 0.62, 0.7, 0.12, 24, 0, y0 + 0.06, 0);
    K.cyl(bronze, 0.72, 0.58, 0.22, 24, 0, y0 + 0.23, 0);
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; sph(0.075, 1, 1.7, 0.4, Math.sin(a) * 0.7, y0 + 0.24, Math.cos(a) * 0.7, { ry: a, rx: -0.35 }); }
    for (let i = 0; i < 28; i++) { const a = (i + 0.5) / 28 * Math.PI * 2; sph(0.065, 1, 1.6, 0.4, Math.sin(a) * 0.6, y0 + 0.36, Math.cos(a) * 0.6, { ry: a, rx: -0.5 }); }
    const yb = y0 + 0.34;
    // 盤坐的腿、身體、肩、雙手、頭
    sph(1, 0.62, 0.2, 0.42, 0, yb + 0.12, 0.05);
    sph(1, 0.38, 0.55, 0.28, 0, yb + 0.6, -0.05);
    sph(1, 0.42, 0.18, 0.26, 0, yb + 0.92, -0.06);
    for (const s of [-1, 1]) { sph(1, 0.12, 0.34, 0.12, s * 0.36, yb + 0.6, 0.02, { rz: s * 0.18 }); sph(1, 0.11, 0.1, 0.22, s * 0.2, yb + 0.33, 0.2, { ry: s * 0.5 }); }
    sph(1, 0.14, 0.08, 0.12, 0, yb + 0.33, 0.28);
    K.cyl(bronze, 0.08, 0.09, 0.12, 12, 0, yb + 1.1, -0.04);
    sph(1, 0.19, 0.24, 0.2, 0, yb + 1.33, -0.02);
    for (const s of [-1, 1]) sph(1, 0.04, 0.13, 0.05, s * 0.19, yb + 1.28, -0.02);
    sph(1, 0.13, 0.12, 0.13, 0, yb + 1.53, -0.04);
    sph(1, 0.06, 0.07, 0.06, 0, yb + 1.65, -0.04);
    K.add(c.stdMat(0.85, 0.65, 0.2, { roughness: 0.4 }, [0.4, 0.3, 0.05]), new T.SphereGeometry(0.02, 8, 6), 0, yb + 1.36, 0.18);
    // 前面兩隻石獅
    for (const s of [-1, 1]) { K.box(stone, 0.12, 0.08, 0.16, s * 0.45, y0 + 0.04, 1.3); K.box(stone, 0.08, 0.1, 0.12, s * 0.45, y0 + 0.13, 1.29); K.add(stone, new T.SphereGeometry(0.045, 10, 8), s * 0.45, y0 + 0.22, 1.33); }
    K.done();
  };

  // ---------------------------------------------------------------- 日月潭文武廟
  // 依山而建、面向湖面的北方宮殿式廟宇：前殿、武聖殿、大成殿一殿比一殿高，金黃琉璃瓦、紅牆紅柱；
  // 前面是紅色的牌樓與一對大石獅。每一殿各自貼著山坡的地面。
  LM.wenwu = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), tt = tileTex();
    const ww = winTex('c_wenwu', { nx: 6, ny: 1, frame: '#8c1e16', glass: ['#3a1d12', '#c49a3a', '#4a2415'], gx: 0.3, gy: 0.25, lit: 0.6, litCols: ['#ffcf7a', '#ffb95a'], seed: 71 });
    const m = {
      base: c.stdMat(0.85, 0.84, 0.8, { roughness: 0.85 }, [0.28, 0.27, 0.24]),
      wall: c.stdMat(1, 0.95, 0.9, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.4],
      col: c.stdMat(0.66, 0.1, 0.07, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.14, 0.36, 0.4, { roughness: 0.6 }, [0.05, 0.14, 0.16]),
      tile: c.stdMat(0.95, 0.68, 0.14, { roughness: 0.4, map: tt }, [0.35, 0.22, 0.03]),
      tileD: c.stdMat(0.75, 0.5, 0.1, { side: T.DoubleSide, roughness: 0.5 }, [0.25, 0.15, 0.02]),
      ridge: c.stdMat(0.9, 0.55, 0.1, { roughness: 0.45 }, [0.35, 0.2, 0.03]),
      wall2: c.stdMat(0.66, 0.1, 0.07, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
    };
    const lvl = (z0, z1) => { let y = -1e9; for (const x of [-2.4, 0, 2.4]) for (const z of [z0, z1]) y = Math.max(y, gh(x, z)); return y; };
    const pad = (z0, z1, y, hu) => { let lo = 1e9; for (const x of [-hu, 0, hu]) for (const z of [z0, z1]) lo = Math.min(lo, gh(x, z)); K.box(m.base, hu * 2, y - lo + 0.4, z1 - z0, 0, (y + lo - 0.4) / 2, (z0 + z1) / 2); K.ring(m.base, hu - 0.02, (z1 - z0) / 2 - 0.02, y, 0.06, 0.02); };
    // 前殿（兩層）
    let y = lvl(2.1, 3.6); pad(2.05, 3.6, y + 0.08, 2.5);
    K.at(0, y + 0.08, 2.83, 0); hall(K, m, { hu: 2.3, hv: 0.58, y0: 0.05, H: 0.45, nu: 9, r: 0.03, ov: 0.24, gh: 0.3, dbl: true, H2: 0.3 });
    K.at(0, 0, 0, 0);
    // 武聖殿
    y = lvl(-1.0, 1.0); pad(-1.05, 1.05, y + 0.18, 1.7);
    K.at(0.18, y + 0.18, 0, 0); hall(K, m, { hu: 1.4, hv: 0.88, y0: 0.08, H: 0.55, nu: 7, nv: 4, r: 0.034, ov: 0.3, gh: 0.42, dbl: true, H2: 0.2, hip: true });
    K.at(0, 0, 0, 0);
    // 大成殿
    y = lvl(-3.45, -2.05); pad(-3.45, -2.0, y + 0.3, 2.5);
    K.at(0, y + 0.3, -2.72, 0); hall(K, m, { hu: 2.35, hv: 0.6, y0: 0.08, H: 0.55, nu: 9, r: 0.032, ov: 0.28, gh: 0.36, dbl: true, H2: 0.25, hip: true });
    K.at(0, 0, 0, 0);
    // 中間的階梯
    for (const [z0, z1] of [[1.05, 2.05], [-2.0, -1.05]]) { const y0 = gh(0, z1), y1 = gh(0, z0) + 0.3; const n = 6; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; K.box(m.base, 0.7, 0.06, (z1 - z0) / n, 0, L(y0, y1, t), L(z1, z0, t)); } }
    // 牌樓與石獅
    const yf = gh(0, 4.3);
    for (const x of [-0.9, -0.3, 0.3, 0.9]) K.box(m.col, 0.1, 0.8, 0.1, x, yf + 0.4, 4.3);
    K.box(m.beam, 2.0, 0.1, 0.12, 0, yf + 0.7, 4.3);
    K.at(0, yf + 0.78, 4.3, 0); K.skirt(m.tile, { hu: 0.75, hv: 0.18, iu: 0.5, iv: 0.02, h: 0.14, lift: 0.04, cell: 0.12 });
    for (const s of [-1, 1]) { K.at(s * 0.92, yf + 0.68, 4.3, 0); K.skirt(m.tile, { hu: 0.32, hv: 0.15, iu: 0.2, iv: 0.02, h: 0.1, lift: 0.03, cell: 0.12 }); }
    K.at(0, 0, 0, 0);
    for (const s of [-1, 1]) { const yl = gh(s * 1.4, 3.9); K.box(m.base, 0.3, 0.25, 0.3, s * 1.4, yl + 0.12, 3.9); K.box(m.base, 0.18, 0.3, 0.28, s * 1.4, yl + 0.4, 3.9); K.add(m.base, new T.SphereGeometry(0.12, 10, 8), s * 1.4, yl + 0.6, 4.0); }
    K.done();
  };

  // ---------------------------------------------------------------- 東海大學路思義教堂
  // 貝聿銘與陳其寬設計（1963）：四片彎曲的雙曲面「葉片」兩兩相靠，像一頂帳篷；屋脊中間留一道天窗，
  // 兩端是細長的玻璃縫。外面貼黃色菱形琉璃瓦。高 19.2 公尺，平面是不規則的六角形。
  LM.luce = (c) => {
    const K = Kit(c);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#b89a52'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
    const tex = mkTex(cv);
    const tile = c.stdMat(0.93, 0.8, 0.45, { roughness: 0.35, map: tex, side: T.DoubleSide }, [0.3, 0.24, 0.1]);
    const glass = c.stdMat(0.25, 0.3, 0.32, { roughness: 0.2, metalness: 0.3, side: T.DoubleSide }, [0.9, 0.75, 0.45]);
    const conc = c.stdMat(0.72, 0.71, 0.68, { roughness: 0.85 }, [0.2, 0.2, 0.19]);
    const XE = 1.25, ZW = 0.98, ZE = 0.12, HT = 1.55, HE = 1.92, gap = 0.04;
    K.box(conc, 2.7, 0.04, 2.0, 0, 0.02, 0);
    // 四片葉片：直紋的雙曲面。底邊從兩端的窄處斜到中段的寬處，頂邊是屋脊（兩端翹高、中段低）
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
      const B0 = [sx * gap, 0, sz * ZW], B1 = [sx * XE, 0, sz * ZE], T0 = [sx * gap, HT, sz * gap], T1 = [sx * XE, HE, sz * gap];
      K.grid(tile, (s, t) => { const u = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return [L(L(B0[0], B1[0], t), L(T0[0], T1[0], t), s), L(0, L(T0[1], T1[1], u), s), L(L(B0[2], B1[2], u), L(T0[2], T1[2], t), s)]; }, 10, 10, [0, 0.5, sz], (s, t) => [t * 10, s * 8]);
    }
    // 兩端的玻璃縫與屋脊的天窗
    for (const sx of [-1, 1]) K.tris(glass, [sx * XE, 0, -ZE, sx * XE, HE, -gap, sx * XE, HE, gap, sx * XE, 0, -ZE, sx * XE, HE, gap, sx * XE, 0, ZE]);
    for (const sz of [-1, 1]) K.tris(glass, [0, 0, sz * ZW, 0, HT, sz * gap, 0, HT, -sz * gap].map((v, i) => v));
    K.grid(glass, (s, t) => [L(-XE, XE, t), L(HT, HE, Math.pow(Math.abs(2 * t - 1), 2)) + 0.01, L(-gap, gap, s)], 1, 16, [0, 1, 0]);
    K.done();
  };

  // ---------------------------------------------------------------- 臺中公園湖心亭
  // 1908 年為縱貫線通車典禮蓋的雙亭：兩座相連的木造涼亭立在日月湖上，陡峭的四坡屋頂、白色的欄杆與柱子。
  LM.lakepav = (c) => {
    const K = Kit(c);
    const white = c.stdMat(0.95, 0.94, 0.9, { roughness: 0.6 }, [0.6, 0.58, 0.5]);
    const wood = c.stdMat(0.55, 0.3, 0.2, { roughness: 0.7 }, [0.35, 0.18, 0.08]);
    const roof = c.stdMat(0.42, 0.22, 0.16, { roughness: 0.6 }, [0.1, 0.05, 0.03]);
    const deck = c.stdMat(0.62, 0.6, 0.56, { roughness: 0.85 }, [0.2, 0.2, 0.18]);
    const pav = (x, z, w, d) => {
      K.at(x, 0, z, 0);
      K.box(deck, w + 0.1, 0.2, d + 0.1, 0, 0.0, 0);
      K.colonnade(white, w / 2, d / 2, 0.1, 0.75, 3, 3, 0.025);
      K.ring(white, w / 2, d / 2, 0.1, 0.12, 0.02);
      K.box(wood, w + 0.06, 0.05, d + 0.06, 0, 0.45, 0);
      K.ring(white, w / 2 + 0.02, d / 2 + 0.02, 0.5, 0.08, 0.02);
      K.box(white, w * 0.6, 0.2, d * 0.6, 0, 0.85, 0);
      K.skirt(roof, { hu: w / 2 + 0.14, hv: d / 2 + 0.14, iu: 0.06, iv: 0.06, h: 0.58, y: 0.75, p: 1.25, lift: 0.04, cell: 0.2, fascia: white, fasciaH: 0.03 });
      K.box(white, 0.08, 0.08, 0.08, 0, 1.35, 0);
      K.cyl(white, 0.005, 0.02, 0.25, 6, 0, 1.51, 0);
      // 屋頂四面的老虎窗
      for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2, r = (f % 2 ? w : d) / 2 * 0.45; K.box(white, 0.12, 0.14, 0.06, Math.sin(a) * r, 0.98, Math.cos(a) * r, { ry: a }); K.box(roof, 0.16, 0.03, 0.12, Math.sin(a) * r, 1.07, Math.cos(a) * r, { ry: a, rx: 0.4 }); }
    };
    pav(0.27, -0.3, 0.92, 0.84);
    pav(-0.5, 0.5, 0.88, 0.84);
    K.at(0, 0, 0, 0);
    K.box(deck, 0.5, 0.18, 0.4, -0.1, 0.0, 0.1, { ry: 0.78 });
    // 通往岸邊的小橋
    K.box(deck, 0.3, 0.06, 1.6, 0.27, 0.08, -1.5);
    K.box(white, 0.02, 0.1, 1.6, 0.13, 0.16, -1.5); K.box(white, 0.02, 0.1, 1.6, 0.41, 0.16, -1.5);
    K.done();
  };

  // ---------------------------------------------------------------- 日月潭慈恩塔
  // 蔣中正為紀念母親在沙巴蘭山頂蓋的八角九層寶塔（1971），塔高 46 公尺，塔頂海拔正好一千公尺。
  LM.cien = (c, S) => {
    const K = Kit(c), tt = tileTex(), gh = S.gh || (() => 0);
    const ww = winTex('c_cien', { nx: 4, ny: 1, frame: '#efe9dc', glass: ['#7c1d14', '#5a1510'], gx: 0.55, gy: 0.35, lit: 0.5, seed: 81 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT);
    const tile = c.stdMat(0.92, 0.6, 0.15, { roughness: 0.45, map: tt }, [0.3, 0.18, 0.03]);
    const red = c.stdMat(0.62, 0.12, 0.08, { roughness: 0.6 }, [0.5, 0.14, 0.05]);
    const white = c.stdMat(0.92, 0.9, 0.85, { roughness: 0.75 }, [0.3, 0.29, 0.26]);
    const gold = c.stdMat(0.9, 0.7, 0.2, { roughness: 0.35, metalness: 0.5 }, [0.5, 0.35, 0.05]);
    let lo = 0; for (let i = 0; i < 8; i++) lo = Math.min(lo, gh(Math.cos(i) * 0.9, Math.sin(i) * 0.9));
    K.cyl(white, 0.85, 0.9, 0.2 - lo, 8, 0, (0.2 + lo) / 2, 0, { ry: Math.PI / 8 });
    K.ring(white, 0.8, 0.8, 0.2, 0.06, 0.02);
    const N = 9, H0 = 0.45, dh = 0.33;
    let y = 0.2;
    for (let i = 0; i < N; i++) {
      const r = L(0.5, 0.3, i / (N - 1)), h = i === 0 ? H0 : dh;
      K.cyl(wall, r * 0.92, r * 0.95, h, 8, 0, y + h / 2, 0, { ry: Math.PI / 8, cell: [r * 2.2, h] });
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; K.rod(red, V3(Math.sin(a) * r * 0.97, y, Math.cos(a) * r * 0.97), V3(Math.sin(a) * r * 0.97, y + h * 0.9, Math.cos(a) * r * 0.97), 0.018); }
      y += h;
      // 八角飛簷
      K.lathe(tile, [[r * 1.42, y - 0.04], [r * 1.3, y - 0.02], [r * 1.0, y + 0.08], [r * 0.85, y + 0.13]], 8, 0, 0, 0, { ry: Math.PI / 8, flat: true, cell: [16, 1] });
      K.cyl(red, r * 1.42, r * 1.42, 0.03, 8, 0, y - 0.055, 0, { ry: Math.PI / 8, open: true });
      y += 0.08;
    }
    K.lathe(tile, [[0.3, y], [0.2, y + 0.18], [0.05, y + 0.3], [0, y + 0.32]], 8, 0, 0, 0, { ry: Math.PI / 8, flat: true });
    y += 0.3;
    for (let i = 0; i < 4; i++) K.add(gold, new T.SphereGeometry(0.05 - i * 0.006, 10, 8), 0, y + 0.06 + i * 0.1, 0);
    K.cyl(gold, 0.006, 0.02, 0.6, 6, 0, y + 0.3, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 埔里中台禪寺
  // 李祖原設計（2001）：灰白花崗石的大寺，前面是天王殿，兩側是多層的寮房，中央的大殿往上疊成高塔，
  // 塔頂是金色的摩尼寶珠，總高 136 公尺。屋瓦是深灰藍色。正面朝北北東（停車場、中台路那一側）。
  LM.chungtai = (c, S) => {
    const K = Kit(c), tt = tileTex(), gh = S.gh || (() => 0);
    const ww = winTex('c_ctcm', { nx: 8, ny: 3, frame: '#d6d3cb', glass: ['#3b4248', '#454c52', '#363c42'], gx: 0.55, gy: 0.5, lit: 0.5, seed: 91 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const stone = c.stdMat(0.8, 0.79, 0.75, { roughness: 0.8 }, [0.25, 0.25, 0.23]);
    const m = {
      base: stone, wall, cell: [2.4, 1.2],
      col: c.stdMat(0.78, 0.76, 0.7, { roughness: 0.7 }, [0.3, 0.28, 0.22]),
      beam: c.stdMat(0.55, 0.42, 0.25, { roughness: 0.6 }, [0.25, 0.18, 0.08]),
      tile: c.stdMat(0.3, 0.34, 0.4, { roughness: 0.5, map: tt }, [0.05, 0.06, 0.08]),
      tileD: c.stdMat(0.22, 0.25, 0.3, { side: T.DoubleSide, roughness: 0.55 }, [0.04, 0.05, 0.06]),
      ridge: c.stdMat(0.2, 0.22, 0.26, { roughness: 0.5 }, [0.04, 0.05, 0.06]),
    };
    const gold = c.stdMat(0.95, 0.72, 0.22, { roughness: 0.3, metalness: 0.6 }, [0.6, 0.42, 0.08]);
    let lo = 0, hi = -1e9; for (const x of [-6, 0, 6]) for (const z of [-10, -5, 0, 5, 10]) { const y = gh(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const y0 = hi + 0.3;
    K.box(stone, 12.6, y0 - lo + 0.3, 20, 0, (y0 + lo - 0.3) / 2, -0.4);
    K.ring(stone, 6.25, 9.95, y0, 0.12, 0.08);
    K.stairs(stone, 4.0, y0 - gh(0, 10.2), 8, 0.12, 0, gh(0, 10.2), 9.6);
    // 天王殿（正面）
    K.at(0, y0, 7.6, 0); hall(K, m, { hu: 3.6, hv: 1.2, y0: 0.05, H: 0.9, nu: 10, nv: 3, r: 0.08, ov: 0.55, gh: 0.6, hip: true });
    // 兩側的多層寮房
    for (const sx of [-1, 1]) {
      K.at(sx * 4.9, y0, -1.5, 0);
      K.box(wall, 2.6, 2.4, 13.5, 0, 1.2, 0, { cell: [2.4, 1.2] });
      for (const y of [0.8, 1.6, 2.4]) K.box(stone, 2.7, 0.07, 13.6, 0, y, 0);
      K.skirt(m.tile, { hu: 1.6, hv: 7.0, iu: 0.6, iv: 6.0, h: 0.7, y: 2.4, lift: 0.15, cell: 0.4, fascia: m.tileD, fasciaH: 0.06, ridge: m.ridge, ridgeR: 0.05 });
    }
    // 大殿：中央的大方塊，往上收成塔
    K.at(0, y0, -1.5, 0);
    K.box(wall, 7.0, 3.0, 11.0, 0, 1.5, 0, { cell: [2.4, 1.2] });
    K.skirt(m.tile, { hu: 3.9, hv: 5.9, iu: 3.0, iv: 4.4, h: 0.5, y: 3.0, lift: 0.2, cell: 0.4, fascia: m.tileD, fasciaH: 0.06, ridge: m.ridge, ridgeR: 0.05 });
    K.box(wall, 5.4, 1.6, 7.0, 0, 3.8, -0.5, { cell: [2.4, 1.2] });
    K.skirt(m.tile, { hu: 3.1, hv: 4.1, iu: 2.3, iv: 3.1, h: 0.45, y: 4.6, lift: 0.18, cell: 0.4, fascia: m.tileD, fasciaH: 0.06, ridge: m.ridge, ridgeR: 0.05 });
    // 塔身：四層，各有一道屋簷
    let y = 5.05, w = 2.3;
    for (let i = 0; i < 4; i++) {
      const h = i === 0 ? 1.6 : 1.05;
      K.box(wall, w * 2, h, w * 2, 0, y + h / 2, -0.5, { cell: [2.4, 1.2] });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(stone, 0.25, h, 0.25, sx * (w - 0.1), y + h / 2, -0.5 + sz * (w - 0.1));
      y += h;
      K.at(0, y0, -0.5, 0);
      K.skirt(m.tile, { hu: w + 0.6, hv: w + 0.6, iu: w - 0.25, iv: w - 0.25, h: 0.38, y, lift: 0.22, cell: 0.4, fascia: m.tileD, fasciaH: 0.06, ridge: m.ridge, ridgeR: 0.05 });
      K.at(0, y0, -1.5, 0);
      y += 0.38; w -= 0.35;
    }
    // 塔頂的攢尖頂與金色寶珠
    K.at(0, y0, -0.5, 0);
    K.skirt(m.tile, { hu: w + 0.5, hv: w + 0.5, iu: 0.15, iv: 0.15, h: 1.2, y, p: 1.4, lift: 0.25, cell: 0.4, fascia: m.tileD, fasciaH: 0.06, ridge: m.ridge, ridgeR: 0.05 });
    y += 1.2;
    K.lathe(gold, [[0.0, y - 0.05], [0.35, y], [0.42, y + 0.15], [0.3, y + 0.3], [0.48, y + 0.6], [0.55, y + 0.9], [0.45, y + 1.2], [0.22, y + 1.45], [0.08, y + 1.6], [0.1, y + 1.75], [0.04, y + 2.0], [0, y + 2.3]], 16, 0, 0, 0);
    K.at(0, 0, 0, 0);
    K.done();
  };

  SITES.push(
    { region: 'central', key: 'roundhouse', name: '彰化扇形車庫', x: -2638.29, z: 1265.22, angle: 0, hu: 5.6, hv: 5.6, skip: [[-2642.64, 1262.65]] },
    { region: 'central', key: 'tcstation', name: '臺中驛', x: -1164.95, z: 697.55, angle: 3.552, hu: 4.4, hv: 1.2, skip: [[-1165.69, 697.06], [-1166.89, 698.38], [-1165.01, 697.9], [-1164.54, 696.57], [-1163.04, 696.73], [-1163.97, 697.91], [-1164.5, 697.4], [-1164.7, 697.77], [-1167.34, 699.37]] },
    { region: 'central', key: 'yingxi', name: '竹塹城迎曦門', x: 1728.75, z: -6681.0, angle: 0, hu: 0.5, hv: 0.65, skip: [[1729.22, -6681.61]] },
    { region: 'central', key: 'lklongshan', name: '鹿港龍山寺', x: -3700.3, z: 1653.5, angle: -1.382, hu: 1.75, hv: 4.5, skip: [[-3704.97, 1652.73], [-3700.06, 1654.76], [-3700.25, 1652.7], [-3700.49, 1652.75], [-3697.18, 1651.93], [-3704.3, 1653.03], [-3704.11, 1653.83]] },
    { region: 'central', key: 'lktianhou', name: '鹿港天后宮', x: -3741.71, z: 1555.76, angle: -1.977, hu: 1.0, hv: 3.1, skip: [[-3743.18, 1554.16], [-3742.06, 1554.68], [-3743.73, 1555.28], [-3740.43, 1555.45], [-3739.32, 1555.95], [-3741, 1556.65], [-3738.59, 1556.29]] },
    { region: 'central', key: 'luce', name: '路思義教堂', x: -2025.25, z: 233.4, angle: 0, hu: 1.35, hv: 1.0, skip: [[-2026.32, 232.88]] },
    { region: 'central', key: 'lakepav', name: '臺中公園湖心亭', x: -1175.57, z: 622.95, angle: 0, hu: 1.1, hv: 1.1, skip: [[-1174.83, 622.71]] },
    { region: 'central', key: 'cien', name: '慈恩塔', x: 1226.6, z: 3958.85, angle: 0, hu: 0.95, hv: 0.95, skip: [[1227.05, 3958.81]] },
    { region: 'central', key: 'chungtai', far: true, name: '中台禪寺', x: 1467.4, z: 2109.8, angle: 2.556, hu: 6.4, hv: 11.0, skip: [[1462.81, 2116.43]] },
    { region: 'central', key: 'hcstation', name: '新竹車站', x: 1742.8, z: -6652.0, angle: 3.691, hu: 7.2, hv: 1.0, skip: [[1736.95, -6647.84]] },
    { region: 'central', key: 'tzhall', name: '臺中州廳', x: -1235.5, z: 679.4, angle: 0, hu: 2.6, hv: 4.6, skip: [[-1238.02, 676.18]] },
    { region: 'central', key: 'bagua', name: '八卦山大佛', x: -2549.96, z: 1342.7, angle: -Math.PI / 2, hu: 1.2, hv: 1.4 },
    { region: 'central', key: 'wenwu', name: '日月潭文武廟', x: 1296.3, z: 3649.5, angle: -1.005, hu: 2.6, hv: 4.4, skip: [[1296.68, 3646.25], [1294.63, 3653.32], [1294.83, 3648.88]] },
  );
})();
