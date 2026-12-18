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
      wall2: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.22, 0.05, 0.02]),
      gableWall: c.stdMat(0.62, 0.12, 0.08, { roughness: 0.65 }, [0.15, 0.04, 0.02]),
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
    const bronze = c.stdMat(0.27, 0.26, 0.24, { roughness: 0.45, metalness: 0.35 }, [0.12, 0.11, 0.09]);   // 晚上有投光燈照著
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
      wall2: c.stdMat(0.66, 0.1, 0.07, { roughness: 0.6 }, [0.2, 0.05, 0.02]),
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
    const tile = c.stdMat(0.93, 0.8, 0.45, { roughness: 0.35, map: tex, side: T.DoubleSide }, [0.12, 0.1, 0.04]);
    const glass = c.stdMat(0.25, 0.3, 0.32, { roughness: 0.2, metalness: 0.3, side: T.DoubleSide }, [0.6, 0.5, 0.3]);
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
    const white = c.stdMat(0.95, 0.94, 0.9, { roughness: 0.6 }, [0.3, 0.29, 0.25]);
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
    const red = c.stdMat(0.62, 0.12, 0.08, { roughness: 0.6 }, [0.18, 0.05, 0.02]);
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

  // 平面多邊形（poly：[[x, z]...]）往上長成實體，頂面高度可以各點不同（hf(x, z)），底部在 y0
  const slab = (K, mat, poly, hf, y0, topMat, o) => {
    o = o || {};
    const n = poly.length, P = [], U = [], cu = o.cell ? o.cell[0] : 1, cv = o.cell ? o.cell[1] : 1;
    let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    let per = 0;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n], ha = hf(a[0], a[1]), hb = hf(b[0], b[1]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const q = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], hb, b[1]], [a[0], ha, a[1]]], u0 = per / cu, u1 = (per + len) / cu;
      per += len;
      if (area < 0) { P.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); U.push(u0, y0 / cv, u1, y0 / cv, u1, hb / cv, u0, y0 / cv, u1, hb / cv, u0, ha / cv); }
      else { P.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]); U.push(u0, y0 / cv, u1, hb / cv, u1, y0 / cv, u0, y0 / cv, u0, ha / cv, u1, hb / cv); }
    }
    K.tris(mat, P, U);
    const T2 = [];
    for (const f of T.ShapeUtils.triangulateShape(poly.map((p) => new T.Vector2(p[0], p[1])), [])) {
      const t = f.map((i) => [poly[i][0], hf(poly[i][0], poly[i][1]), poly[i][1]]);
      const up = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) > 0;
      if (up) T2.push(...t[0], ...t[1], ...t[2]); else T2.push(...t[0], ...t[2], ...t[1]);
    }
    K.tris(topMat || mat, T2);
  };

  // ---------------------------------------------------------------- 苗栗龍騰斷橋
  // 1907 年的舊山線魚藤坪鐵橋，1935 年關刀山大地震震毀，只剩一排紅磚橋墩立在山谷裡；橋墩上端是拱圈，有一座斷了半邊。
  LM.longteng = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const brick = c.stdMat(0.6, 0.3, 0.22, { roughness: 0.9, map: lineTex('c_brick', 4, 16, '#ffffff', '#b99a8a', 2) }, [0.22, 0.1, 0.07]);
    const stone = c.stdMat(0.6, 0.58, 0.54, { roughness: 0.9 }, [0.2, 0.2, 0.18]);
    const moss = c.stdMat(0.36, 0.42, 0.24, { roughness: 1 }, [0.06, 0.08, 0.04]);
    const N = 6, X0 = -3.4, X1 = 3.4;
    const yd = Math.max(gh(X0, 0), gh(X1, 0), gh(0, 0) + 1.6);                                      // 橋面（舊鐵道）的高度
    const px = [];
    for (let i = 0; i < N; i++) px.push(L(X0 + 0.5, X1 - 0.5, i / (N - 1)));
    const span = px[1] - px[0], pw = 0.42, pd = 0.85;
    px.forEach((x, i) => {
      const g0 = Math.min(gh(x - 0.2, 0), gh(x + 0.2, 0), gh(x, -0.4), gh(x, 0.4)) - 0.2;
      const top = i === 4 ? yd - 0.7 : yd - 0.05;                                                       // 有一座比較矮（斷掉）
      K.box(stone, pw + 0.16, 0.4, pd + 0.16, x, g0 + 0.2, 0);
      K.loft(brick, SQ, [[g0 + 0.4, pw / 2 + 0.04, pd / 2 + 0.04], [top, pw / 2, pd / 2]], { x, cell: [0.5, 0.5] });
      K.box(moss, pw + 0.02, 0.05, pd + 0.02, x, top + 0.02, 0);
      // 橋墩中間鏤空的小拱窗
      for (const s of [-1, 1]) K.box(c.stdMat(0.12, 0.1, 0.09, { roughness: 1 }), 0.02, 0.5, 0.26, x + s * (pw / 2 + 0.005), top - 0.8, 0);
    });
    // 橋墩之間的拱圈（第 2–3、4–5 墩之間；第 3–4 之間只剩半邊）
    const arch = (xa, xb, half) => {
      const r = (xb - xa) / 2 - pw / 2, cx = (xa + xb) / 2, yc = yd - 0.05 - r * 0.25 - 0.18, segs = 10;
      for (let k = 0; k < segs; k++) {
        if (half && k >= segs / 2) break;
        const a0 = Math.PI - k / segs * Math.PI, a1 = Math.PI - (k + 1) / segs * Math.PI;
        const x0 = cx + Math.cos(a0) * r, y0 = yc + Math.sin(a0) * r * 0.55, x1 = cx + Math.cos(a1) * r, y1 = yc + Math.sin(a1) * r * 0.55;
        const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, len = Math.hypot(x1 - x0, y1 - y0);
        K.box(brick, len + 0.02, 0.22, pd * 0.9, xm, ym, 0, { rz: Math.atan2(y1 - y0, x1 - x0) });
      }
      K.box(brick, xb - xa - pw, 0.2, pd * 0.9, cx, yd - 0.15, 0, { cell: [0.5, 0.5] });
    };
    arch(px[1], px[2]); arch(px[3], px[4], true); arch(px[0], px[1]);
    K.done();
  };

  // ---------------------------------------------------------------- 集集車站
  // 1922 年的檜木車站：日式木造平房，黑瓦的入母屋頂，正面（南）中央突出一個山牆門廊，北側是月台與雨棚。
  LM.jiji = (c) => {
    const K = Kit(c), tt = tileTex();
    const wood = c.stdMat(0.42, 0.28, 0.18, { roughness: 0.75, map: lineTex('c_board', 24, 1, '#ffffff', '#b8a896', 2) }, [0.12, 0.08, 0.05]);
    const ww = winTex('c_jiji', { nx: 6, ny: 1, frame: '#6b4a32', glass: ['#dfe6e6', '#2e3236', '#cdd6d8'], gx: 0.3, gy: 0.35, lit: 0.6, seed: 101 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const white = c.stdMat(0.93, 0.92, 0.88, { roughness: 0.7 }, [0.4, 0.38, 0.32]);
    const tile = c.stdMat(0.24, 0.25, 0.27, { roughness: 0.55, map: tt }, [0.04, 0.04, 0.05]);
    const tileD = c.stdMat(0.18, 0.18, 0.2, { side: T.DoubleSide, roughness: 0.6 }, [0.03, 0.03, 0.03]);
    const stone = c.stdMat(0.7, 0.69, 0.65, { roughness: 0.85 }, [0.2, 0.2, 0.18]);
    K.box(stone, 2.2, 0.06, 1.5, 0, 0.03, 0);
    K.box(wall, 1.9, 0.36, 1.3, 0, 0.24, 0, { cell: [0.8, 0.36] });
    K.box(wood, 1.92, 0.1, 1.32, 0, 0.11, 0);
    K.box(white, 1.94, 0.04, 1.34, 0, 0.44, 0);
    K.skirt(tile, { hu: 1.12, hv: 0.82, iu: 0.62, iv: 0.3, h: 0.2, y: 0.44, lift: 0.02, cell: 0.08, fascia: tileD, fasciaH: 0.03 });
    K.gable(tile, wood, { hu: 0.62, hv: 0.3, h: 0.2, y: 0.64, over: 0.04, p: 1, ridge: tileD, ridgeH: 0.03, ridgeW: 0.04 });
    // 正面門廊
    K.box(wood, 0.5, 0.34, 0.3, 0, 0.23, 0.78);
    K.box(c.stdMat(0.15, 0.12, 0.1, { roughness: 0.6 }, [0.6, 0.45, 0.25]), 0.3, 0.28, 0.02, 0, 0.2, 0.935);
    K.at(0, 0, 0.8, Math.PI / 2);
    K.gable(tile, wood, { hu: 0.3, hv: 0.34, h: 0.2, y: 0.42, over: 0.06, p: 1, ridge: tileD, ridgeH: 0.03, ridgeW: 0.04 });
    K.at(0, 0, 0, 0);
    // 西側的小附屬棟
    K.box(wall, 0.5, 0.3, 0.32, -1.2, 0.18, 0.25, { cell: [0.8, 0.36] });
    K.loft(tile, SQ, [[0.33, 0.3, 0.2], [0.45, 0.2, 0.04]], { x: -1.2, z: 0.25 });
    // 北側月台與雨棚
    K.box(stone, 3.2, 0.1, 0.5, 0, 0.05, -1.35);
    K.box(tile, 2.6, 0.03, 0.55, 0, 0.5, -1.0, { rx: -0.12 });
    for (let i = 0; i <= 4; i++) K.box(wood, 0.04, 0.48, 0.04, L(-1.2, 1.2, i / 4), 0.24, -1.15);
    K.done();
  };

  // ---------------------------------------------------------------- 勝興車站
  // 舊山線海拔最高的車站（402 公尺），1912 年的日式木造站房：陡斜的黑瓦屋頂、木板牆，西側月台緊貼著鐵道。
  LM.shengxing = (c) => {
    const K = Kit(c), tt = tileTex();
    const wood = c.stdMat(0.4, 0.27, 0.17, { roughness: 0.8, map: lineTex('c_board2', 20, 1, '#ffffff', '#a99785', 2) }, [0.12, 0.08, 0.05]);
    const ww = winTex('c_shx', { nx: 4, ny: 1, frame: '#5f4330', glass: ['#dfe6e6', '#2e3236'], gx: 0.35, gy: 0.35, lit: 0.6, seed: 111 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const tile = c.stdMat(0.24, 0.25, 0.27, { roughness: 0.55, map: tt }, [0.04, 0.04, 0.05]);
    const tileD = c.stdMat(0.18, 0.18, 0.2, { side: T.DoubleSide, roughness: 0.6 }, [0.03, 0.03, 0.03]);
    const stone = c.stdMat(0.66, 0.64, 0.6, { roughness: 0.9 }, [0.2, 0.2, 0.18]);
    K.box(stone, 1.6, 0.06, 1.0, 0, 0.03, 0);
    K.box(wall, 1.3, 0.36, 0.7, 0, 0.24, 0, { cell: [0.6, 0.36] });
    K.box(wood, 1.32, 0.12, 0.72, 0, 0.12, 0);
    K.at(0, 0, 0, 0);
    K.gable(tile, wood, { hu: 0.65, hv: 0.5, h: 0.42, y: 0.42, over: 0.08, p: 1, ridge: tileD, ridgeH: 0.03, ridgeW: 0.04 });
    // 正面（東）入口的小山牆
    K.at(0, 0, 0.45, Math.PI / 2);
    K.gable(tile, wood, { hu: 0.16, hv: 0.22, h: 0.16, y: 0.4, over: 0.04, p: 1 });
    K.at(0, 0, 0, 0);
    K.box(wood, 0.36, 0.32, 0.12, 0, 0.22, 0.4);
    // 月台（西側）與木造雨棚
    K.box(stone, 2.6, 0.1, 0.45, 0, 0.05, -0.85);
    K.box(tile, 1.8, 0.03, 0.5, 0, 0.46, -0.7, { rx: -0.15 });
    for (let i = 0; i <= 3; i++) K.box(wood, 0.035, 0.44, 0.035, L(-0.8, 0.8, i / 3), 0.22, -0.85);
    K.box(c.stdMat(0.93, 0.92, 0.88, { roughness: 0.7 }, [0.4, 0.38, 0.32]), 0.3, 0.12, 0.02, 0.9, 0.3, -0.95);   // 站名牌
    K.done();
  };

  // ---------------------------------------------------------------- 日月潭玄奘寺
  // 1965 年供奉玄奘大師舍利的寺院，仿唐式建築：灰瓦、白牆、朱紅木柱，三層樓的正殿坐在高台上，面向湖面。
  LM.xuanzang = (c, S) => {
    const K = Kit(c), tt = tileTex(), gh = S.gh || (() => 0);
    const ww = winTex('c_xzs', { nx: 6, ny: 1, frame: '#f1ede2', glass: ['#7a2416', '#5e1a10', '#8a3a1c'], gx: 0.35, gy: 0.25, lit: 0.5, seed: 121 });
    const m = {
      base: c.stdMat(0.78, 0.77, 0.73, { roughness: 0.85 }, [0.25, 0.24, 0.21]),
      wall: c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.4],
      col: c.stdMat(0.58, 0.16, 0.1, { roughness: 0.65 }, [0.45, 0.12, 0.05]),
      beam: c.stdMat(0.5, 0.18, 0.12, { roughness: 0.6 }, [0.2, 0.06, 0.03]),
      tile: c.stdMat(0.32, 0.33, 0.35, { roughness: 0.55, map: tt }, [0.05, 0.05, 0.06]),
      tileD: c.stdMat(0.24, 0.25, 0.27, { side: T.DoubleSide, roughness: 0.6 }, [0.04, 0.04, 0.05]),
      ridge: c.stdMat(0.2, 0.2, 0.22, { roughness: 0.5 }, [0.03, 0.03, 0.04]),
      wall2: c.stdMat(0.95, 0.93, 0.88, { roughness: 0.7 }, [0.18, 0.17, 0.14]),
      gableWall: c.stdMat(0.95, 0.93, 0.88, { roughness: 0.7 }, [0.12, 0.11, 0.09]),
    };
    let lo = 0, hi = -1e9; for (const x of [-1.2, 0, 1.2]) for (const z of [-1.2, 0, 1.2]) { lo = Math.min(lo, gh(x, z)); hi = Math.max(hi, gh(x, z)); }
    const y0 = hi + 0.2;
    K.box(m.base, 2.4, y0 - lo + 0.3, 2.4, 0, (y0 + lo - 0.3) / 2, 0);
    K.ring(m.base, 1.18, 1.18, y0, 0.07, 0.04);
    K.stairs(m.base, 0.8, y0 - gh(0, 1.6), 6, 0.08, 0, gh(0, 1.6), 1.2);
    K.at(0, y0, -0.05, 0);
    let y = hall(K, m, { hu: 0.95, hv: 0.85, y0: 0.06, H: 0.45, nu: 7, nv: 5, r: 0.028, ov: 0.3, gh: 0.34, dbl: true, H2: 0.35 });
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 埔里紙教堂
  // 坂茂設計，原本是阪神地震後神戶鷹取教會的臨時教堂（1995），2008 年移築到埔里桃米村：
  // 外面是玻璃帷幕的長方盒子，裡面一圈 58 根紙管排成橢圓形的禮拜堂，上面是白色的膜屋頂。
  LM.paperdome = (c) => {
    const K = Kit(c);
    const glass = c.stdMat(0.55, 0.65, 0.68, { roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.45, side: T.DoubleSide }, [0.6, 0.5, 0.35]);
    const tube = c.stdMat(0.82, 0.72, 0.55, { roughness: 0.8 }, [0.5, 0.4, 0.25]);
    const white = c.stdMat(0.95, 0.95, 0.93, { roughness: 0.6, side: T.DoubleSide }, [0.5, 0.5, 0.48]);
    const frame = c.stdMat(0.35, 0.36, 0.38, { roughness: 0.5 }, [0.08, 0.08, 0.08]);
    const deck = c.stdMat(0.55, 0.45, 0.35, { roughness: 0.8 }, [0.15, 0.12, 0.08]);
    const hu = 0.74, hv = 0.48, H = 0.5;
    K.box(deck, hu * 2 + 0.2, 0.05, hv * 2 + 0.2, 0, 0.025, 0);
    // 玻璃外殼與鋼框
    K.box(glass, hu * 2, H, hv * 2, 0, 0.05 + H / 2, 0);
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) K.box(frame, 0.015, H, 0.015, L(-hu, hu, i / 8), 0.05 + H / 2, s * hv);
    for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) K.box(frame, 0.015, H, 0.015, s * hu, 0.05 + H / 2, L(-hv, hv, i / 5));
    K.box(frame, hu * 2 + 0.04, 0.03, hv * 2 + 0.04, 0, 0.05 + H, 0);
    // 紙管：橢圓排列，入口那一側留開口
    for (let i = 0; i < 58; i++) { const a = i / 58 * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) < 0.12) continue; K.cyl(tube, 0.026, 0.026, H * 0.98, 8, Math.sin(a) * hu * 0.72, 0.05 + H * 0.49, Math.cos(a) * hv * 0.68); }
    // 白色膜屋頂（中間微微拱起）
    K.grid(white, (s, t) => [L(-hu * 0.8, hu * 0.8, t), 0.05 + H + 0.02 + 0.12 * Math.sin(s * Math.PI) * Math.sin(t * Math.PI), L(-hv * 0.75, hv * 0.75, s)], 8, 10, [0, 1, 0]);
    K.box(c.stdMat(0.9, 0.9, 0.9, { roughness: 0.4 }, [0.4, 0.4, 0.4]), hu * 2 + 0.06, 0.02, hv * 2 + 0.06, 0, 0.05 + H + 0.02, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 臺中洲際棒球場
  // 2006 年啟用、兩萬席的棒球場：本壘在東側，主看台從一壘、本壘後方繞到三壘，上面有遮棚；外野是草坡座位。
  // 原點在本壘，外野在 -x、-z 那一個象限（跟樂天桃園球場同一套做法）。
  LM.icbp = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    let fy = 0; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) fy = Math.max(fy, gh(-i * 2.1, -j * 2.1));
    fy = Math.max(fy, 0.45);                                                                          // 地圖本身的球場色塊大約在這個高度，草皮要蓋過它
    const grass = c.stdMat(0.28, 0.56, 0.24, { roughness: 0.9 }, [0.1, 0.2, 0.08]);
    const grass2 = c.stdMat(0.24, 0.5, 0.21, { roughness: 0.9 }, [0.09, 0.18, 0.07]);
    const dirt = c.stdMat(0.66, 0.42, 0.26, { roughness: 0.95 }, [0.24, 0.15, 0.09]);
    const white = c.stdMat(0.95, 0.95, 0.93, { roughness: 0.7 }, [0.6, 0.6, 0.58]);
    const wallG = c.stdMat(0.1, 0.3, 0.2, { roughness: 0.8 }, [0.04, 0.12, 0.08]);
    const conc = c.stdMat(0.74, 0.73, 0.7, { roughness: 0.85 }, [0.24, 0.23, 0.2]);
    const seat = [c.stdMat(0.18, 0.4, 0.66, { roughness: 0.8 }, [0.06, 0.12, 0.22]), c.stdMat(0.85, 0.62, 0.15, { roughness: 0.8 }, [0.3, 0.2, 0.05])];
    const sw = winTex('c_icbp', { nx: 8, ny: 3, frame: '#c4c1b8', glass: ['#3a4650', '#44505a'], gx: 0.3, gy: 0.4, lit: 0.6, seed: 131 });
    const fac = c.stdMat(1, 1, 1, { roughness: 0.7, map: sw.map, emissiveMap: sw.emis }, LIT);
    const roofW = c.stdMat(0.93, 0.94, 0.95, { roughness: 0.5, side: T.DoubleSide }, [0.4, 0.4, 0.42]);
    const Q = { th0: Math.PI, thL: Math.PI / 2 };
    const fan = (mat, r, y) => K.cyl(mat, r, r, 0.04, 48, 0, y, 0, Q);
    // 地面：整個球場底下鋪一層
    K.box(conc, 22, fy + 0.5, 22, -6, (fy - 0.5) / 2 + 0.05, -6);
    K.at(0, fy + 0.02, 0, 0);                                                                              // 草皮墊高一點，蓋過地圖原本的球場色塊
    K.box(grass, 6, 0.04, 6, 0.6, 0.1, 0.6);                                                        // 本壘後方的界外區
    fan(dirt, 12.8, 0.1);
    fan(grass, 12.2, 0.115);
    for (let i = 0; i < 6; i++) fan(i % 2 ? grass : grass2, 11.2 - i * 1.5, 0.12 + i * 0.002);
    for (const [x, z, w, d] of [[-6.1, 0.9, 12.2, 1.8], [0.9, -6.1, 1.8, 12.2]]) K.box(grass, w, 0.04, d, x, 0.11, z);   // 界外的草地
    fan(dirt, 3.0, 0.14);
    K.box(grass, 2.2, 0.03, 2.2, -1.55, 0.155, -1.55);
    K.cyl(dirt, 0.28, 0.28, 0.05, 16, -1.3, 0.16, -1.3);
    K.cyl(dirt, 0.4, 0.4, 0.04, 16, 0, 0.15, 0);
    for (const [x, z] of [[-2.74, 0], [-2.74, -2.74], [0, -2.74]]) K.box(white, 0.12, 0.04, 0.12, x, 0.17, z);
    K.box(white, 12.2, 0.03, 0.05, -6.1, 0.165, 0); K.box(white, 0.05, 0.03, 12.2, 0, 0.165, -6.1);
    for (let i = 0; i < 24; i++) {
      const a0 = Math.PI + i / 24 * Math.PI / 2, a1 = Math.PI + (i + 1) / 24 * Math.PI / 2, r = 12.8;
      K.rod(wallG, V3(Math.sin(a0) * r, 0.3, Math.cos(a0) * r), V3(Math.sin(a1) * r, 0.3, Math.cos(a1) * r), 0.18);
    }
    for (const [x, z] of [[-12.8, 0], [0, -12.8]]) K.cyl(c.stdMat(0.95, 0.85, 0.2, {}, [0.8, 0.7, 0.1]), 0.03, 0.03, 1.6, 6, x, 0.9, z);
    K.at(0, 0, 0, 0);
    // 外野草坡座位
    K.grid(grass2, (s, t) => { const a = Math.PI + t * Math.PI / 2, r = L(13.0, 17.0, s); return [Math.sin(a) * r, fy + L(0.2, 1.3, s), Math.cos(a) * r]; }, 4, 24, [0, 1, 0]);
    K.grid(conc, (s, t) => { const a = Math.PI + t * Math.PI / 2, r = 17.0; return [Math.sin(a) * r, L(-0.5, fy + 1.3, s), Math.cos(a) * r]; }, 1, 24, [1, 0, 1]);
    // 中外野的計分板
    K.at(-12.6, 0, -12.6, Math.PI / 4);
    K.box(conc, 3.2, 2.2, 0.4, 0, 1.1, 0);
    K.box(c.stdMat(0.05, 0.06, 0.08, { roughness: 0.4 }, [0.2, 0.5, 0.3]), 2.9, 1.3, 0.02, 0, 1.4, 0.21);
    K.at(0, 0, 0, 0);
    // 內野主看台：沿著三壘線（+z 側）、一壘線（+x 側）與本壘後方
    const NR = 12, d0 = 0.9, dd = 0.4, len = 11.0;
    for (let k = 0; k < NR; k++) {
      const off = d0 + k * dd + dd / 2, h = fy + 0.3 + k * 0.26, mt = seat[k < 7 ? 0 : 1];
      K.box(mt, len + off, h, dd, -len / 2 + off / 2, h / 2, off);
      K.box(mt, dd, h, len + off - dd, off, h / 2, -len / 2 + off / 2 - dd / 2);
    }
    const back = d0 + NR * dd, top = fy + 0.3 + NR * 0.26;
    K.box(fac, len + back + 1.2, top + 0.8, 1.2, -len / 2 + back / 2 + 0.6, (top + 0.8) / 2, back + 0.6, { cell: [1.6, 1.0] });
    K.box(fac, 1.2, top + 0.8, len + back, back + 0.6, (top + 0.8) / 2, -len / 2 + back / 2, { cell: [1.6, 1.0] });
    K.box(roofW, len + back + 1.2, 0.1, 2.6, -len / 2 + back / 2 + 0.6, top + 1.3, back - 0.4, { rx: -0.12 });
    K.box(roofW, 2.6, 0.1, len + back, back - 0.4, top + 1.3, -len / 2 + back / 2, { rz: 0.12 });
    for (let i = 0; i <= 8; i++) { K.rod(conc, V3(L(-len, back, i / 8), top + 0.8, back + 0.6), V3(L(-len, back, i / 8), top + 1.3, back + 0.6), 0.05); K.rod(conc, V3(back + 0.6, top + 0.8, L(-len, back, i / 8)), V3(back + 0.6, top + 1.3, L(-len, back, i / 8)), 0.05); }
    K.box(c.stdMat(0.2, 0.22, 0.24, { roughness: 0.6 }), 1.6, 0.9, 0.05, 0.62, 0.55, 0.62, { ry: Math.PI / 4 });   // 本壘後方的擋網
    // 六座照明塔
    for (const [x, z] of [[-len, back + 1.5], [-len * 0.45, back + 1.5], [back + 1.5, -len], [back + 1.5, -len * 0.45], [-15.5, -6], [-6, -15.5]]) { K.cyl(conc, 0.06, 0.1, 5.2, 8, x, 2.6, z); K.box(roofW, 1.1, 0.7, 0.12, x, 5.3, z, { ry: Math.atan2(x + 6, z + 6) + Math.PI / 2 }); }
    K.done();
  };

  // ---------------------------------------------------------------- 臺中圓滿戶外劇場
  // 文心森林公園裡的露天劇場（2013）：舞台上方是三片層層疊起、像花瓣又像雲的白色曲面屋殼，前面是草坡觀眾席。
  LM.amph = (c) => {
    const K = Kit(c);
    const shell = c.stdMat(0.96, 0.96, 0.95, { roughness: 0.45, side: T.DoubleSide }, [0.28, 0.28, 0.32]);
    const under = c.stdMat(0.8, 0.82, 0.86, { roughness: 0.5, side: T.DoubleSide }, [0.4, 0.42, 0.5]);
    const stage = c.stdMat(0.42, 0.3, 0.22, { roughness: 0.7 }, [0.15, 0.1, 0.06]);
    const conc = c.stdMat(0.78, 0.77, 0.74, { roughness: 0.85 }, [0.25, 0.24, 0.22]);
    const grass = c.stdMat(0.3, 0.55, 0.25, { roughness: 0.9 }, [0.08, 0.15, 0.06]);
    K.cyl(conc, 2.4, 2.5, 0.2, 40, 0, 0.1, -0.2);
    K.box(stage, 3.2, 0.06, 2.4, 0, 0.23, -0.5);
    K.box(conc, 2.6, 0.9, 0.8, 0, 0.6, -2.9);              // 後台
    // 三片曲面屋殼：後面最高最大、往前一片比一片低、往觀眾那邊翹起
    // 三片四分之一球殼：一片比一片小、往前疊，開口朝向觀眾（+z）
    for (const [r, z, sx, sy] of [[2.7, -1.2, 1.15, 0.95], [2.15, -0.35, 1.2, 0.92], [1.6, 0.45, 1.25, 0.9]]) {
      K.add(shell, new T.SphereGeometry(r, 28, 10, Math.PI, Math.PI, 0, Math.PI / 2), 0, 0.2, z, { sx, sy, rx: -0.12 });
      K.add(under, new T.SphereGeometry(r - 0.04, 28, 10, Math.PI, Math.PI, 0, Math.PI / 2), 0, 0.2, z, { sx, sy, rx: -0.12 });
    }
    // 前面的草坡觀眾席（扇形，一階一階往外升高）
    for (let k = 0; k < 6; k++) {
      const r0 = 2.7 + k * 0.85, r1 = r0 + 0.85, poly = [];
      for (let i = 0; i <= 12; i++) { const a = L(-0.95, 0.95, i / 12); poly.push([Math.sin(a) * r1, -0.2 + Math.cos(a) * r1]); }
      for (let i = 12; i >= 0; i--) { const a = L(-0.95, 0.95, i / 12); poly.push([Math.sin(a) * r0, -0.2 + Math.cos(a) * r0]); }
      slab(K, conc, poly, () => 0.1 + k * 0.12, -0.2, k % 2 ? grass : c.stdMat(0.36, 0.6, 0.3, { roughness: 0.9 }, [0.08, 0.15, 0.06]));
    }
    K.cyl(stage, 2.6, 2.6, 0.04, 32, 0, 0.21, -0.2);
    K.done();
  };

  // ---------------------------------------------------------------- 日月潭向山遊客中心
  // 日本建築師團紀彥設計（2011）：兩道清水混凝土的長翼像手臂一樣環抱中間的水池，其中一翼的屋頂是一路斜下到地面的步道。
  LM.xiangshan = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const cw = winTex('c_xsvc2', { nx: 4, ny: 2, frame: '#bcb9b1', glass: ['#3c464c', '#435059'], gx: 0.04, gy: 0.62, lit: 0.45, seed: 141 });
    const conc = c.stdMat(1, 1, 1, { roughness: 0.85, map: cw.map, emissiveMap: cw.emis }, LIT);
    const roof = c.stdMat(0.7, 0.69, 0.66, { roughness: 0.9 }, [0.2, 0.2, 0.19]);
    const water = c.stdMat(0.25, 0.42, 0.5, { roughness: 0.1, metalness: 0.3 }, [0.05, 0.1, 0.14]);
    const A = [[-0.4, -4.3], [-1.3, -4.2], [-1.8, -2.7], [-1.7, -2.4], [-1.3, -2.2], [0.4, -2.3], [2.0, -2.2], [2.5, -2.1], [2.7, -1.7], [2.7, 2.5], [2.7, 3.6], [2.8, 8.7], [3.0, 8.8], [4.5, 4.1], [6.4, -4.6], [6.4, -4.9], [6.1, -5.0], [0.8, -4.5]];
    const B = [[3.2, -5.4], [3.5, -6.7], [1.5, -7.1], [0.3, -7.4], [-3.3, -8.2], [-3.8, -8.1], [-4.2, -7.8], [-4.4, -7.3], [-6.8, 0.0], [-6.9, 0.9], [-6.8, 1.7], [-6.5, 2.2], [-6.2, 2.6], [-5.8, 2.8], [-4.2, -1.2], [-3.1, -3.9], [-2.4, -4.9], [-1.6, -5.4], [-0.2, -5.4], [1.1, -5.4]];
    let lo = 1e9; for (const p of A.concat(B)) lo = Math.min(lo, gh(p[0], p[1]));
    const y0 = lo - 0.3;
    // A 翼：北段是兩層樓，往南的那一臂屋頂一路斜到地面
    const HA = 1.0;
    slab(K, conc, A, (x, z) => z < -1.5 ? HA : Math.max(gh(x, z) + 0.05, L(HA, 0, (z + 1.5) / 10.3)), y0, roof, { cell: [2.0, 1.0] });
    // B 翼：一層半，屋頂往西南的尾端微微降低
    slab(K, conc, B, (x, z) => L(0.8, 0.6, Math.max(0, (z + 5) / 8)), y0, roof, { cell: [2.0, 1.0] });
    // 中間的水池
    slab(K, water, [[-3.4, -4.6], [1.4, -4.6], [2.4, -3.0], [2.4, 2.0], [-2.0, 2.0], [-3.8, -1.0]], () => 0.06, y0, water);
    K.done();
  };

  // ---------------------------------------------------------------- 臺中孔廟
  // 1976 年落成的宋式孔廟，坐北朝南：前面是泮池與櫺星門，大成門、東西兩廡圍出中庭，
  // 最北的大成殿坐在高台上，重簷廡殿頂、黃色琉璃瓦、朱紅柱與牆。
  LM.tcconf = (c) => {
    const K = Kit(c), tt = tileTex();
    const ww = winTex('c_tcc', { nx: 6, ny: 1, frame: '#8e231a', glass: ['#5a1b12', '#b0802c', '#6a2216'], gx: 0.3, gy: 0.25, lit: 0.5, seed: 151 });
    const m = {
      base: c.stdMat(0.82, 0.81, 0.77, { roughness: 0.85 }, [0.27, 0.26, 0.23]),
      wall: c.stdMat(1, 1, 1, { roughness: 0.7, map: ww.map, emissiveMap: ww.emis }, LIT), cell: [0.9, 0.4],
      col: c.stdMat(0.66, 0.12, 0.08, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
      beam: c.stdMat(0.15, 0.36, 0.38, { roughness: 0.6 }, [0.05, 0.14, 0.15]),
      tile: c.stdMat(0.94, 0.7, 0.18, { roughness: 0.4, map: tt }, [0.35, 0.24, 0.04]),
      tileD: c.stdMat(0.74, 0.52, 0.12, { side: T.DoubleSide, roughness: 0.5 }, [0.25, 0.16, 0.03]),
      ridge: c.stdMat(0.86, 0.6, 0.12, { roughness: 0.45 }, [0.32, 0.2, 0.03]),
      wall2: c.stdMat(0.66, 0.12, 0.08, { roughness: 0.6 }, [0.5, 0.12, 0.05]),
    };
    const water = c.stdMat(0.25, 0.42, 0.48, { roughness: 0.1, metalness: 0.3 }, [0.05, 0.1, 0.14]);
    K.box(m.base, 6.6, 0.05, 7.6, -0.1, 0.025, 0.2);
    // 大成殿：高台、欄杆、重簷廡殿
    K.box(m.base, 3.6, 0.32, 2.9, -0.15, 0.16, -2.2);
    K.ring(m.base, 1.78, 1.43, 0.32, 0.07, 0.03);
    K.stairs(m.base, 1.0, 0.32, 5, 0.08, -0.15, 0, -0.75);
    K.at(-0.15, 0.32, -2.25, 0);
    hall(K, m, { hu: 1.55, hv: 1.15, y0: 0.04, H: 0.55, nu: 9, nv: 6, r: 0.035, ov: 0.34, gh: 0.5, dbl: true, H2: 0.18, hip: true });
    // 大成門
    K.at(-0.05, 0, 2.95, 0);
    hall(K, m, { hu: 2.4, hv: 0.6, y0: 0.12, H: 0.45, nu: 9, r: 0.028, ov: 0.26, gh: 0.34, hip: true });
    // 東西廡
    for (const sx of [-1, 1]) { K.at(sx * 2.72, 0, 0.25, Math.PI / 2); hall(K, m, { hu: 2.0, hv: 0.5, y0: 0.08, H: 0.38, nu: 9, nv: 2, r: 0.024, ov: 0.2, gh: 0.24 }); }
    K.at(0, 0, 0, 0);
    // 櫺星門與泮池
    for (const x of [-1.5, -0.5, 0.5, 1.5]) K.box(m.col, 0.12, 0.85, 0.12, x, 0.425, 5.2);
    for (const x of [-1, 0, 1]) { K.box(m.beam, 0.95, 0.1, 0.1, x, 0.72, 5.2); K.at(x, 0.8, 5.2, 0); K.skirt(m.tile, { hu: 0.55, hv: 0.16, iu: 0.35, iv: 0.02, h: 0.14, lift: 0.03, cell: 0.12 }); K.at(0, 0, 0, 0); }
    const pond = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; pond.push([Math.cos(a) * 1.2, 6.2 + Math.sin(a) * 0.9]); }
    K.lathe(m.base, [[1.3, 0], [1.3, 0.08], [1.2, 0.08]], 24, 0, 0, 6.2, { thL: Math.PI, sz: 0.75 });
    const P = []; for (let i = 0; i < 16; i++) P.push(0, 0.06, 6.2, pond[i + 1][0], 0.06, pond[i + 1][1], pond[i][0], 0.06, pond[i][1]);
    K.tris(water, P);
    K.done();
  };

  // ---------------------------------------------------------------- 新竹州廳（今新竹市政府）
  // 1926 年的紅磚官廳：兩層樓圍成口字形，紅磚配白色水平飾帶、灰黑四坡屋頂，正面（西南）中央是突出的入口塔樓。
  LM.hcgov = (c) => {
    const K = Kit(c), m = brickMats(c), H = 0.85, cell = [1.6, H * 0.5];
    const slate = c.stdMat(0.28, 0.3, 0.32, { roughness: 0.55 }, [0.05, 0.05, 0.06]);
    const wing = (x0, x1, z0, z1, h) => {
      const sx = x1 - x0, sz = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = Math.min(sx, sz) / 2;
      K.box(m.brick, sx, h, sz, x, h / 2, z, { cell });
      K.box(m.white, sx + 0.04, 0.1, sz + 0.04, x, 0.05, z);
      K.box(m.white, sx + 0.05, 0.05, sz + 0.05, x, h * 0.5, z);
      K.box(m.white, sx + 0.08, 0.06, sz + 0.08, x, h + 0.03, z);
      K.loft(slate, SQ, [[h + 0.06, sx / 2 + 0.06, sz / 2 + 0.06], [h + 0.06 + r * 0.45, Math.max(0.02, sx / 2 - r * 0.7), Math.max(0.02, sz / 2 - r * 0.7)]], { x, z });
    };
    wing(-5.4, 5.9, 2.57, 4.24, H);
    wing(-5.4, -4.0, -5.3, 2.57, H);
    wing(-5.35, 1.39, -5.28, -2.54, H);
    wing(4.6, 6.0, -2.1, 2.57, H);
    // 入口塔樓：高一截、陡峭的四坡頂、前面的車寄
    K.box(m.brick, 1.5, H + 0.4, 1.9, 0.2, (H + 0.4) / 2, 3.6, { cell });
    for (const y of [0.05, H * 0.5, H + 0.4]) K.box(m.white, 1.55, y < 0.1 ? 0.1 : 0.06, 1.95, 0.2, y, 3.6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(m.white, 0.09, H + 0.4, 0.09, 0.2 + sx * 0.75, (H + 0.4) / 2, 3.6 + sz * 0.95);
    K.loft(slate, SQ, [[H + 0.43, 0.82, 1.02], [H + 0.95, 0.12, 0.3]], { x: 0.2, z: 3.6 });
    K.cyl(m.white, 0.008, 0.015, 0.25, 6, 0.2, H + 1.08, 3.6);
    K.box(m.brick, 1.0, 0.45, 0.55, 0.2, 0.225, 4.75, { cell });
    for (const x of [-0.15, 0.2, 0.55]) { K.box(m.dark, 0.2, 0.26, 0.02, x, 0.15, 5.03); K.cyl(m.dark, 0.1, 0.1, 0.02, 12, x, 0.28, 5.03, { rx: Math.PI / 2, th0: -Math.PI / 2, thL: Math.PI }); }
    K.box(m.white, 1.06, 0.05, 0.6, 0.2, 0.47, 4.75);
    K.ring(m.white, 0.5, 0.27, 0.495, 0.06, 0.025);
    K.done();
  };

  // ---------------------------------------------------------------- 演武場（日治時期的武道館）
  // 木造的武德殿式道場：石基座、白壁與深色木柱、四周的緣側，黑瓦入母屋頂，正面中央一個山牆入口。
  // 臺中刑務所演武場（1937）與新竹少年刑務所演武場共用；大小跟著 S.hu / S.hv。
  LM.dojo = (c, S) => {
    const K = Kit(c), tt = tileTex(), hu = S.hu * 0.92, hv = S.hv * 0.88;
    const wood = c.stdMat(0.36, 0.24, 0.16, { roughness: 0.75 }, [0.1, 0.07, 0.04]);
    const ww = winTex('c_dojo', { nx: 8, ny: 1, frame: '#efe9dc', glass: ['#efe9dc', '#4a3426', '#efe9dc'], gx: 0.15, gy: 0.2, lit: 0.6, seed: 161 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const tile = c.stdMat(0.24, 0.25, 0.27, { roughness: 0.55, map: tt }, [0.04, 0.04, 0.05]);
    const tileD = c.stdMat(0.18, 0.18, 0.2, { side: T.DoubleSide, roughness: 0.6 }, [0.03, 0.03, 0.03]);
    const stone = c.stdMat(0.68, 0.67, 0.63, { roughness: 0.85 }, [0.2, 0.2, 0.18]);
    const H = 0.34, y0 = 0.1;
    K.box(stone, hu * 2 + 0.1, y0, hv * 2 + 0.1, 0, y0 / 2, 0);
    K.box(wood, hu * 2 - 0.02, 0.03, hv * 2 - 0.02, 0, y0 + 0.015, 0);
    K.box(wall, hu * 2 - 0.3, H, hv * 2 - 0.3, 0, y0 + H / 2, 0, { cell: [0.8, H] });
    K.colonnade(wood, hu - 0.05, hv - 0.05, y0, y0 + H, Math.max(3, Math.round(hu * 4)), Math.max(2, Math.round(hv * 4)), 0.018);
    K.ring(wood, hu - 0.05, hv - 0.05, y0 + H - 0.03, 0.04, 0.025);
    K.at(0, y0 + H, 0, 0);
    K.skirt(tile, { hu: hu + 0.18, hv: hv + 0.18, iu: hu * 0.55, iv: hv * 0.32, h: 0.22, lift: 0.05, cell: 0.08, fascia: tileD, fasciaH: 0.03, ridge: tileD, ridgeR: 0.018 });
    K.gable(tile, wood, { hu: hu * 0.55, hv: hv * 0.32, h: 0.26, y: 0.22, over: 0.05, p: 1.2, ridge: tileD, ridgeH: 0.04, ridgeW: 0.05 });
    K.at(0, 0, hv + 0.1, Math.PI / 2);
    K.gable(tile, wood, { hu: 0.22, hv: 0.3, h: 0.18, y: y0 + H - 0.02, over: 0.05, p: 1.3, ridge: tileD, ridgeH: 0.025, ridgeW: 0.03 });
    K.at(0, 0, 0, 0);
    for (const sx of [-1, 1]) K.box(wood, 0.04, H, 0.04, sx * 0.27, y0 + H / 2, hv + 0.25);
    K.stairs(stone, 0.5, y0, 2, 0.06, 0, 0, hv + 0.05);
    K.done();
  };

  // ---------------------------------------------------------------- 勤美誠品綠園道
  // 草悟道旁的商場：整棟大樓的外牆包著一格一格的植栽框，遠看像一面綠色的垂直花園。
  LM.cmp = (c) => {
    const K = Kit(c);
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const g = cv.getContext('2d'), r = rng(171);
    g.fillStyle = '#2f4a2a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { const v = r(); g.fillStyle = v < 0.3 ? '#4f7d3a' : v < 0.6 ? '#3d6a30' : v < 0.85 ? '#6a9a48' : '#86b05a'; g.beginPath(); g.arc(r() * 256, r() * 256, 3 + r() * 6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#c9c6bd'; for (let i = 0; i < 8; i++) { g.fillRect(i * 32, 0, 3, 256); g.fillRect(0, i * 32, 256, 3); }
    const tex = mkTex(cv);
    const green = c.stdMat(1, 1, 1, { roughness: 0.95, map: tex }, [0.03, 0.06, 0.03]);
    const gw = winTex('c_cmpg', { nx: 10, ny: 1, frame: '#d8d6cf', glass: ['#3b4a52', '#465560'], gx: 0.1, gy: 0.15, lit: 0.8, seed: 172 });
    const glass = c.stdMat(1, 1, 1, { roughness: 0.3, map: gw.map, emissiveMap: gw.emis }, LIT);
    const white = c.stdMat(0.86, 0.85, 0.82, { roughness: 0.7 }, [0.25, 0.25, 0.24]);
    const H = 4.2, hu = 3.35, hv = 3.35;
    K.box(glass, hu * 2 - 0.1, 0.5, hv * 2 - 0.1, 0, 0.25, 0, { cell: [3, 0.5] });
    K.box(green, hu * 2, H - 0.5, hv * 2, 0, 0.5 + (H - 0.5) / 2, 0, { cell: [1.6, 1.6] });
    K.box(white, hu * 2 + 0.1, 0.12, hv * 2 + 0.1, 0, H + 0.06, 0);
    K.box(white, hu * 2 - 1.2, 0.4, hv * 2 - 1.2, 0, H + 0.32, 0);
    K.box(white, hu * 2 + 0.3, 0.06, 1.0, 0, 0.55, hv + 0.45);                                       // 入口雨遮
    K.done();
  };

  // ---------------------------------------------------------------- 合歡山武嶺
  // 台灣公路的最高點（海拔 3,275 公尺）：鞍部上的停車場與那塊寫著「武嶺」的大石碑。
  LM.wuling = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#8b8a84'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#b3201b'; g.font = 'bold 74px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('武嶺', 128, 52);
    g.fillStyle = '#ffffff'; g.font = 'bold 22px sans-serif'; g.fillText('海拔 3275 公尺', 128, 108);
    const signTex = mkTex(cv); signTex.wrapS = signTex.wrapT = T.ClampToEdgeWrapping;
    const rock = c.stdMat(0.72, 0.7, 0.64, { roughness: 0.9 }, [0.2, 0.2, 0.18]);
    const face = c.stdMat(1, 1, 1, { roughness: 0.8, map: signTex }, [0.25, 0.25, 0.25]);
    const asph = c.stdMat(0.3, 0.3, 0.32, { roughness: 0.9 }, [0.04, 0.04, 0.05]);
    let lo = 0; for (const x of [-1.5, 0, 1.5]) for (const z of [-1, 0, 1]) lo = Math.min(lo, gh(x, z));
    const y0 = gh(0, -0.6);
    K.add(rock, new T.DodecahedronGeometry(0.42, 1), 0, y0 + 0.4, -0.65, { sx: 1.5, sy: 1.15, sz: 0.55, flat: true });
    const pg = new T.PlaneGeometry(0.85, 0.42);
    K.add(face, pg, 0, y0 + 0.5, -0.41);
    K.done();
  };

  // ---------------------------------------------------------------- 日月潭拉魯島
  // 日月潭中央的小島，邵族的聖地：草坡、幾棵樹，四周一圈石塊與浮動的水草圈。
  LM.lalu = (c) => {
    const K = Kit(c);
    const grass = c.stdMat(0.33, 0.55, 0.26, { roughness: 0.9 }, [0.08, 0.14, 0.06]);
    const rock = c.stdMat(0.55, 0.52, 0.46, { roughness: 0.9 }, [0.12, 0.11, 0.1]);
    const leaf = [c.stdMat(0.2, 0.42, 0.18, { roughness: 0.9 }, [0.04, 0.08, 0.03]), c.stdMat(0.28, 0.5, 0.22, { roughness: 0.9 }, [0.05, 0.1, 0.04])];
    const trunk = c.stdMat(0.35, 0.25, 0.18, { roughness: 0.9 }, [0.06, 0.04, 0.03]);
    const reed = c.stdMat(0.55, 0.62, 0.3, { roughness: 0.9 }, [0.1, 0.12, 0.05]);
    K.lathe(rock, [[1.55, -0.3], [1.5, 0.02], [1.35, 0.08], [0, 0.08]], 32, 0, 0, 0);
    K.lathe(grass, [[1.3, 0.07], [1.0, 0.18], [0.5, 0.26], [0, 0.28]], 32, 0, 0, 0);
    const r = rng(181);
    for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = r() * 0.8, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 0.35 + r() * 0.35; K.cyl(trunk, 0.03, 0.04, h, 6, x, 0.2 + h / 2, z); K.add(leaf[i % 2], new T.IcosahedronGeometry(0.22 + r() * 0.12, 0), x, 0.2 + h + 0.1, z, { flat: true }); }
    K.cyl(reed, 1.95, 1.95, 0.03, 40, 0, 0.0, 0, { open: true });
    K.add(reed, new T.TorusGeometry(1.95, 0.06, 4, 40), 0, 0.01, 0, { rx: Math.PI / 2 });
    K.done();
  };

  // ---------------------------------------------------------------- 新竹市玻璃工藝博物館
  // 1936 年的新竹州自治會館，戰後當過美軍招待所，現在是玻璃工藝博物館：兩層樓的 L 形紅磚建築、
  // 灰黑色的四坡瓦頂，正面中央是有三個拱門的玄關。
  LM.glassmus = (c) => {
    const K = Kit(c), m = brickMats(c), H = 0.78, cell = [1.6, H * 0.5];
    const tile = c.stdMat(0.3, 0.31, 0.33, { roughness: 0.55, map: tileTex() }, [0.05, 0.05, 0.06]);
    const wing = (x0, x1, z0, z1) => {
      const sx = x1 - x0, sz = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = Math.min(sx, sz) / 2;
      K.box(m.brick, sx, H, sz, x, H / 2, z, { cell });
      K.box(m.white, sx + 0.04, 0.1, sz + 0.04, x, 0.05, z);
      K.box(m.white, sx + 0.05, 0.05, sz + 0.05, x, H * 0.5, z);
      K.at(x, H, z, 0);
      K.skirt(tile, { hu: sx / 2 + 0.14, hv: sz / 2 + 0.14, iu: Math.max(0.02, sx / 2 - r * 0.9), iv: Math.max(0.02, sz / 2 - r * 0.9), h: r * 0.55, p: 1.1, lift: 0.02, cell: 0.1, fascia: m.white, fasciaH: 0.03 });
      K.at(0, 0, 0, 0);
    };
    wing(-2.5, 1.45, -0.25, 1.86);
    wing(-2.45, 0.15, -2.7, -0.2);
    // 正面玄關：三個拱門
    K.box(m.brick, 1.1, H + 0.2, 0.45, -0.5, (H + 0.2) / 2, 2.05, { cell });
    for (const x of [-0.82, -0.5, -0.18]) { K.box(m.dark, 0.18, 0.28, 0.02, x, 0.16, 2.285); K.cyl(m.dark, 0.09, 0.09, 0.02, 12, x, 0.3, 2.285, { rx: Math.PI / 2, th0: -Math.PI / 2, thL: Math.PI }); }
    K.box(m.white, 1.16, 0.06, 0.5, -0.5, H + 0.23, 2.05);
    K.at(-0.5, 0, 2.05, Math.PI / 2);
    K.gable(tile, m.brick, { hu: 0.25, hv: 0.58, h: 0.25, y: H + 0.26, over: 0.04, p: 1 });
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 彰化南瑤宮
  // 彰化市最大的媽祖廟，坐西朝東：三川殿、正殿（重簷），最後面是三層樓、融合日式與西式風格的觀音殿。
  LM.nanyao = (c) => {
    const K = Kit(c), m = templeMats(c);
    const at = (x, z, ry) => K.at(x, 0, z, ry || 0);
    K.box(m.base, 4.6, 0.05, 8.6, 0, 0.025, -0.3);
    at(0, 3.25); hall(K, m, { hu: 1.6, hv: 0.55, y0: 0.08, H: 0.45, nu: 6, r: 0.026, ov: 0.24, gh: 0.3, swallow: true, dbl: true, H2: 0.08 });
    for (const sx of [-1, 1]) { at(sx * 1.45, 1.55, Math.PI / 2); hall(K, m, { hu: 1.0, hv: 0.22, H: 0.34, nu: 5, nv: 1, r: 0.018, ov: 0.1, gh: 0.12 }); }
    at(0, 0.6); hall(K, m, { hu: 0.9, hv: 0.45, y0: 0.12, H: 0.42, nu: 4, r: 0.026, ov: 0.22, gh: 0.26, swallow: true });
    at(0, -0.9); hall(K, m, { hu: 1.25, hv: 0.95, y0: 0.18, H: 0.52, nu: 6, nv: 5, r: 0.032, ov: 0.3, gh: 0.38, swallow: true, dbl: true, H2: 0.14 });
    for (const sx of [-1, 1]) { at(sx * 1.6, -1.2, Math.PI / 2); hall(K, m, { hu: 1.1, hv: 0.22, H: 0.34, nu: 5, nv: 1, r: 0.018, ov: 0.1, gh: 0.12 }); }
    // 觀音殿：三層樓、正面有洋式的柱列與山牆，上面是燕尾的歇山頂
    at(0, -3.55);
    const wh = c.stdMat(0.92, 0.88, 0.8, { roughness: 0.7 }, [0.4, 0.36, 0.28]);
    K.box(m.wall, 3.8, 1.1, 1.3, 0, 0.55, 0, { cell: [0.9, 0.36] });
    for (const y of [0.37, 0.74, 1.1]) K.box(wh, 3.9, 0.05, 1.4, 0, y, 0);
    K.colonnade(m.col, 1.9, 0.62, 0, 1.1, 10, 2, 0.03);
    K.at(0, 1.1, -3.55, 0); hall(K, m, { hu: 2.0, hv: 0.7, y0: 0, H: 0.36, nu: 8, r: 0.026, ov: 0.26, gh: 0.34, swallow: true, dbl: true, H2: 0.12 });
    at(0, 0);
    censer(K, c.stdMat(0.35, 0.3, 0.22, { roughness: 0.5, metalness: 0.4 }, [0.2, 0.1, 0.05]), 0, 2.0, 1.2);
    K.done();
  };

  // ---------------------------------------------------------------- 大甲鎮瀾宮
  // 大甲媽祖的祖廟，每年三月繞境進香的起點。坐東朝西，正面對著順天路與廟埕：
  // 三川殿（兩側龍虎門）、拜亭、重簷的正殿、兩側廊道，最後面是三層樓的後殿（凌霄寶殿）。
  // 金黃與橘色的琉璃瓦，屋脊上滿是彩色剪黏（雙龍搶珠、寶塔），簷下掛著一排排紅燈籠，晚上會亮。
  LM.zhenlan = (c) => {
    const K = Kit(c), m = templeMats(c, { tile: [0.96, 0.6, 0.14], ridge: [0.16, 0.5, 0.42] });
    const at = (x, z, ry, y) => K.at(x, y || 0, z, ry || 0);
    const lant = c.stdMat(0.85, 0.12, 0.08, { roughness: 0.5 }, [1.0, 0.32, 0.12]);
    const lantY = c.stdMat(0.95, 0.75, 0.2, { roughness: 0.5 }, [0.9, 0.6, 0.15]);
    const gold = c.stdMat(0.95, 0.75, 0.25, { roughness: 0.35, metalness: 0.5 }, [0.45, 0.32, 0.06]);
    const fig = [c.stdMat(0.15, 0.6, 0.35, { roughness: 0.5 }, [0.05, 0.2, 0.1]), c.stdMat(0.95, 0.8, 0.2, { roughness: 0.5 }, [0.3, 0.24, 0.05]),
      c.stdMat(0.2, 0.4, 0.85, { roughness: 0.5 }, [0.06, 0.12, 0.28]), c.stdMat(0.9, 0.25, 0.15, { roughness: 0.5 }, [0.3, 0.08, 0.04]), c.stdMat(0.95, 0.95, 0.9, { roughness: 0.5 }, [0.3, 0.3, 0.28])];
    const bronze = c.stdMat(0.35, 0.3, 0.22, { roughness: 0.5, metalness: 0.4 }, [0.2, 0.1, 0.05]);
    // 屋脊上的剪黏：中間寶塔、兩條龍往中間的寶珠，脊上一排彩色小人物
    const orn = (w, y, k) => {
      K.cyl(gold, 0.0, 0.05 * k, 0.16 * k, 6, 0, y + 0.13 * k, 0);
      K.add(gold, new T.SphereGeometry(0.05 * k, 8, 6), 0, y + 0.06 * k, 0);
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 7; i++) { const t = i / 6, x = sx * L(0.12, w * 0.55, t); K.add(fig[i % 2 ? 0 : 1], new T.SphereGeometry(0.035 * k, 6, 4), x, y + 0.04 * k + Math.sin(t * Math.PI * 2) * 0.04 * k + 0.03 * k, 0, { sx: 1.6 }); }
        K.box(fig[0], 0.05 * k, 0.12 * k, 0.04 * k, sx * w * 0.6, y + 0.1 * k, 0, { rz: -sx * 0.5 });
        for (let i = 0; i < 4; i++) { const x = sx * L(w * 0.66, w * 0.95, i / 3); K.box(fig[(i + 2) % 5], 0.035 * k, 0.07 * k, 0.03 * k, x, y + 0.045 * k, 0); }
      }
    };
    // 紅燈籠：一排掛在簷下
    const lanterns = (x0, x1, n, y, z, mat) => { for (let i = 0; i < n; i++) { const x = L(x0, x1, n > 1 ? i / (n - 1) : 0.5); K.add(mat || lant, new T.SphereGeometry(0.045, 10, 8), x, y, z, { sy: 1.25 }); K.box(m.ridge, 0.035, 0.012, 0.035, x, y + 0.06, z); } };
    K.box(m.base, 3.7, 0.06, 4.2, -0.05, 0.03, 0);
    K.box(m.base, 4.0, 0.03, 2.4, -0.05, 0.015, 3.2);                                                // 廟埕
    // 三川殿與龍虎門
    at(-0.05, 1.4); let y = hall(K, m, { hu: 1.05, hv: 0.5, y0: 0.1, H: 0.46, nu: 6, r: 0.028, ov: 0.26, gh: 0.3, swallow: true, dbl: true, H2: 0.1 });
    orn(1.05 * 0.66 + 0.06, y, 1.1);
    for (const sx of [-1, 1]) { at(-0.05 + sx * 1.42, 1.4); const y2 = hall(K, m, { hu: 0.36, hv: 0.44, y0: 0.08, H: 0.4, nu: 2, r: 0.022, ov: 0.18, gh: 0.22, swallow: true }); orn(0.3, y2, 0.7); }
    at(0, 0);
    lanterns(-1.7, 1.6, 12, 0.5, 2.05);
    // 拜亭
    at(-0.05, 0.3); y = hall(K, m, { hu: 0.5, hv: 0.36, y0: 0.12, H: 0.42, nu: 3, nv: 2, r: 0.024, ov: 0.2, gh: 0.24, swallow: true }); orn(0.38, y, 0.8);
    // 正殿（重簷）
    at(-0.05, -0.62); y = hall(K, m, { hu: 0.8, hv: 0.62, y0: 0.2, H: 0.5, nu: 5, nv: 4, r: 0.03, ov: 0.3, gh: 0.36, swallow: true, dbl: true, H2: 0.14 }); orn(0.6, y, 1.1);
    at(0, 0);
    lanterns(-0.75, 0.65, 6, 0.6, -0.0, lantY);
    // 兩側廊道
    for (const sx of [-1, 1]) { at(-0.05 + sx * 1.42, -0.2, Math.PI / 2); hall(K, m, { hu: 0.95, hv: 0.22, H: 0.36, nu: 5, nv: 1, r: 0.018, ov: 0.1, gh: 0.12 }); at(0, 0); lanterns(-0.75, 0.55, 5, 0.42, 0, lant); }
    // 後殿：三層樓，每層一圈欄杆、簷下燈籠，頂層燕尾歇山
    at(-0.05, -1.55);
    K.box(m.wall, 3.3, 0.95, 0.85, 0, 0.475, 0, { cell: [0.9, 0.32] });
    for (const yy of [0.32, 0.64]) { K.box(m.tileD, 3.6, 0.03, 1.1, 0, yy, 0); K.ring(m.col, 1.75, 0.53, yy, 0.06, 0.02); }
    K.colonnade(m.col, 1.68, 0.45, 0, 0.95, 10, 2, 0.022);
    at(-0.05, -1.55, 0, 0.95); y = hall(K, m, { hu: 1.6, hv: 0.5, y0: 0, H: 0.3, nu: 8, r: 0.024, ov: 0.24, gh: 0.3, swallow: true }); orn(1.0, y, 1.0);
    at(0, 0);
    for (const yy of [0.28, 0.6, 0.92]) lanterns(-1.6, 1.5, 9, yy, -1.0);
    // 廟埕：大香爐、兩串橫過廟埕的燈籠
    censer(K, bronze, -0.05, 2.9, 1.8);
    for (const sx of [-1, 1]) K.box(m.col, 0.05, 0.75, 0.05, -0.05 + sx * 1.6, 0.375, 3.9);
    for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7, x = -0.05 + sx * 1.6 * (1 - t) + sx * 0.2 * t, z = L(3.9, 2.1, t); K.add(lant, new T.SphereGeometry(0.04, 8, 6), x, 0.68 - Math.sin(t * Math.PI) * 0.08, z, { sy: 1.25 }); }
    K.done();
  };

  // ---------------------------------------------------------------- 日月潭涵碧樓
  // 澳洲建築師 Kerry Hill 設計的湖畔旅館（2002）：沿著湖岸拉長、低矮的灰褐色量體，外牆是木格柵與大片玻璃，屋頂平而深色。
  LM.hanbi = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0);
    const ww = winTex('c_hanbi', { nx: 10, ny: 3, frame: '#5b4b3c', glass: ['#2b2f33', '#3a3f44', '#2f3438'], gx: 0.12, gy: 0.3, lit: 0.4, litCols: ['#ffd9a0', '#ffe8c0'], seed: 191 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.75, map: ww.map, emissiveMap: ww.emis }, LIT);
    const roof = c.stdMat(0.3, 0.29, 0.27, { roughness: 0.8 }, [0.05, 0.05, 0.05]);
    const A = [[11.75, -1.45], [9.85, -5.65], [-0.25, -1.15], [-0.55, -1.65], [-1.75, -1.15], [-1.45, -0.55], [-2.15, -0.25], [-3.25, -2.65], [-8.35, -0.35], [-9.15, -2.35], [-11.75, -1.15], [-9.55, 3.95], [-4.85, 1.85], [-4.55, 2.55], [-7.05, 3.65], [-6.35, 5.15], [-5.55, 4.75], [-5.15, 5.65], [-2.45, 4.45], [-2.75, 3.85], [3.75, 0.95], [3.45, 0.15], [5.25, -0.75], [6.15, 1.05]];
    let lo = 1e9, hi = -1e9; for (const p of A) { const y = gh(p[0], p[1]); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    slab(K, wall, A, (x, z) => Math.max(gh(x, z) + 0.9, hi + 0.6), lo - 0.3, roof, { cell: [2.4, 0.9] });
    K.done();
  };

  // ---------------------------------------------------------------- 通霄神社
  // 1937 年的神社，台灣保存最完整的神社遺構之一：石鳥居、參道兩側的石燈籠與狛犬、木造的拜殿，後面是本殿的石基座。
  LM.tongxiao = (c, S) => {
    const K = Kit(c), gh = S.gh || (() => 0), tt = tileTex();
    const stone = c.stdMat(0.7, 0.69, 0.65, { roughness: 0.9 }, [0.2, 0.2, 0.18]);
    const wood = c.stdMat(0.48, 0.33, 0.22, { roughness: 0.75 }, [0.12, 0.08, 0.05]);
    const roof = c.stdMat(0.3, 0.42, 0.38, { roughness: 0.55, map: tt }, [0.05, 0.08, 0.07]);
    const roofD = c.stdMat(0.24, 0.33, 0.3, { side: T.DoubleSide, roughness: 0.6 }, [0.04, 0.06, 0.05]);
    const white = c.stdMat(0.92, 0.9, 0.85, { roughness: 0.7 }, [0.35, 0.33, 0.28]);
    const y0 = gh(0, 0);
    // 拜殿
    K.box(stone, 1.1, 0.14, 0.95, 0, y0 + 0.07, 0);
    K.box(white, 0.86, 0.3, 0.7, 0, y0 + 0.29, 0);
    K.colonnade(wood, 0.47, 0.4, y0 + 0.14, y0 + 0.46, 3, 2, 0.02);
    K.at(0, y0 + 0.46, 0, 0);
    K.skirt(roof, { hu: 0.62, hv: 0.55, iu: 0.34, iv: 0.16, h: 0.16, lift: 0.03, cell: 0.08, fascia: roofD, fasciaH: 0.025 });
    K.gable(roof, wood, { hu: 0.34, hv: 0.16, h: 0.2, y: 0.16, over: 0.05, p: 1.2, ridge: roofD, ridgeH: 0.03, ridgeW: 0.04 });
    K.at(0, 0, 0, 0);
    K.stairs(stone, 0.4, 0.14, 2, 0.06, 0, y0, 0.48);
    // 本殿基座：石砌的台座與石階，上面已經沒有殿
    const yb = gh(0, -1.84);
    K.box(stone, 0.75, 0.3 + yb - Math.min(yb, y0) + 0.1, 0.75, 0, (yb + 0.3 + Math.min(yb, y0) - 0.1) / 2, -1.84);
    K.ring(stone, 0.33, 0.33, yb + 0.3, 0.06, 0.03);
    K.stairs(stone, 0.3, 0.3, 4, 0.06, 0, yb, -1.47);
    // 參道、石燈籠、狛犬、鳥居
    for (let i = 0; i < 6; i++) { const z = L(0.7, 2.6, i / 5); K.box(stone, 0.32, 0.03, 0.3, 0, gh(0, z) + 0.015, z); }
    for (const sx of [-1, 1]) {
      const zl = 1.3, yl = gh(sx * 0.4, zl);
      K.box(stone, 0.1, 0.05, 0.1, sx * 0.4, yl + 0.025, zl); K.cyl(stone, 0.025, 0.03, 0.22, 6, sx * 0.4, yl + 0.16, zl); K.box(stone, 0.12, 0.08, 0.12, sx * 0.4, yl + 0.31, zl); K.cyl(stone, 0.0, 0.1, 0.06, 6, sx * 0.4, yl + 0.38, zl);
      const yd = gh(sx * 0.35, 2.0); K.box(stone, 0.12, 0.1, 0.16, sx * 0.35, yd + 0.05, 2.0); K.add(stone, new T.SphereGeometry(0.06, 8, 6), sx * 0.35, yd + 0.16, 2.02, { sz: 1.3 });
    }
    const yt = gh(0, 2.8);
    for (const sx of [-1, 1]) K.cyl(stone, 0.035, 0.045, 0.6, 10, sx * 0.3, yt + 0.3, 2.8);
    K.box(stone, 0.86, 0.05, 0.08, 0, yt + 0.62, 2.8, { rz: 0 });
    K.box(stone, 0.72, 0.04, 0.05, 0, yt + 0.5, 2.8);
    K.done();
  };

  // ---------------------------------------------------------------- 集集武昌宮（921 地震遺址）
  // 1999 年 921 大地震時，這座三層樓的廟宇一、二樓整個被壓垮，華麗的屋頂完整地「坐」在瓦礫上，從此保留下來當地震遺跡。
  LM.wuchang = (c) => {
    const K = Kit(c), m = templeMats(c), r = rng(201);
    const conc = c.stdMat(0.62, 0.6, 0.56, { roughness: 0.95 }, [0.12, 0.12, 0.11]);
    const conc2 = c.stdMat(0.5, 0.48, 0.45, { roughness: 0.95 }, [0.1, 0.1, 0.09]);
    // 被壓扁的樓板與瓦礫
    for (let i = 0; i < 40; i++) {
      const x = (r() - 0.5) * 3.2, z = (r() - 0.5) * 3.4, w = 0.2 + r() * 0.5, d = 0.2 + r() * 0.5, h = 0.06 + r() * 0.12;
      K.box(i % 3 ? conc : conc2, w, h, d, x, 0.05 + r() * 0.12, z, { ry: r() * 3, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5 });
    }
    K.box(conc, 3.0, 0.14, 3.2, 0, 0.07, 0);
    K.box(conc2, 2.8, 0.08, 3.0, 0.05, 0.2, -0.05, { rz: 0.03, rx: -0.02 });                         // 壓下來的樓板
    // 斷掉、歪倒的柱子
    for (let i = 0; i < 10; i++) { const x = L(-1.3, 1.3, (i % 5) / 4), z = i < 5 ? 1.45 : -1.4, t = (r() - 0.5) * 1.2; K.box(m.col, 0.07, 0.3, 0.07, x, 0.22, z, { rz: t, rx: (r() - 0.5) * 0.6 }); }
    // 完整坐在瓦礫上的三樓屋頂（重簷、燕尾）
    K.at(0, 0.18, 0.05, 0);
    hall(K, m, { hu: 1.4, hv: 1.2, y0: 0.06, H: 0.16, nu: 6, nv: 5, r: 0.03, ov: 0.32, gh: 0.42, dbl: true, H2: 0.14, swallow: true });
    K.at(0, 0, 0, 0);
    // 前方歪斜的小屋頂（原本二樓的簷）
    for (const sx of [-1, 1]) { K.at(sx * 1.0, 0.12, 1.55, sx * 0.12); hall(K, m, { hu: 0.45, hv: 0.25, y0: 0, H: 0.08, nu: 2, r: 0.02, ov: 0.14, gh: 0.14, swallow: true }); }
    K.at(0, 0, 0, 0);
    K.done();
  };

  // ---------------------------------------------------------------- 新竹都城隍廟
  // 1748 年創建、全台位階最高的城隍廟，坐北朝南：三川殿、正殿（重簷）、後殿，廟前是熱鬧的城隍廟口小吃。
  LM.hccity = (c) => {
    const K = Kit(c), m = templeMats(c);
    const at = (x, z, ry) => K.at(x, 0, z, ry || 0);
    K.box(m.base, 4.2, 0.05, 3.5, 0, 0.025, 0);
    at(0, 1.25); hall(K, m, { hu: 1.3, hv: 0.45, y0: 0.08, H: 0.42, nu: 6, r: 0.025, ov: 0.22, gh: 0.28, swallow: true, dbl: true, H2: 0.08 });
    for (const sx of [-1, 1]) { at(sx * 1.7, 1.25); hall(K, m, { hu: 0.36, hv: 0.4, y0: 0.06, H: 0.36, nu: 2, r: 0.02, ov: 0.16, gh: 0.2, swallow: true }); }
    at(0, -0.1); hall(K, m, { hu: 1.0, hv: 0.72, y0: 0.15, H: 0.48, nu: 5, nv: 4, r: 0.03, ov: 0.28, gh: 0.34, swallow: true, dbl: true, H2: 0.12 });
    for (const sx of [-1, 1]) { at(sx * 1.75, -0.2, Math.PI / 2); hall(K, m, { hu: 0.75, hv: 0.22, H: 0.34, nu: 4, nv: 1, r: 0.018, ov: 0.1, gh: 0.12 }); }
    at(0, -1.35); hall(K, m, { hu: 1.7, hv: 0.36, y0: 0.06, H: 0.5, nu: 8, r: 0.024, ov: 0.2, gh: 0.26, swallow: true });
    at(0, 0);
    censer(K, c.stdMat(0.35, 0.3, 0.22, { roughness: 0.5, metalness: 0.4 }, [0.2, 0.1, 0.05]), 0, 0.85, 1.0);
    K.done();
  };

  // ---------------------------------------------------------------- 科博館熱帶雨林溫室
  // 國立自然科學博物館植物園裡的大玻璃溫室（1999）：鋼構加玻璃，從星形的平面往上收成一座晶體般的尖塔，裡面種滿熱帶雨林植物。
  LM.nmnsgh = (c) => {
    const K = Kit(c);
    const glass = c.stdMat(0.62, 0.78, 0.82, { roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.5, side: T.DoubleSide }, [0.2, 0.3, 0.28]);
    const steel = c.stdMat(0.85, 0.86, 0.88, { roughness: 0.4, metalness: 0.5 }, [0.3, 0.3, 0.32]);
    const leaf = [c.stdMat(0.2, 0.45, 0.2, { roughness: 0.9 }, [0.04, 0.1, 0.04]), c.stdMat(0.3, 0.55, 0.22, { roughness: 0.9 }, [0.05, 0.12, 0.04])];
    const P = [[-0.33, -2.78], [-1.13, -3.18], [-1.33, -2.48], [-1.73, -1.98], [-2.23, -1.28], [-2.33, -0.98], [-3.03, -0.48], [-2.43, 0.22], [-2.33, 0.62], [-2.13, 1.32], [-1.83, 1.82], [-1.73, 2.52], [-0.93, 2.32], [-0.23, 2.62], [0.37, 2.62], [0.87, 2.52], [1.57, 2.92], [1.97, 2.02], [2.37, 1.62], [2.87, 0.82], [3.47, 0.22], [2.97, -0.38], [2.87, -1.08], [2.47, -1.98], [2.27, -2.78], [1.27, -2.58], [0.17, -2.88]];
    const lv = [[0, 1], [0.6, 1], [1.8, 0.62], [2.8, 0.26], [3.3, 0.04]];
    K.loft(glass, P, lv);
    K.box(c.stdMat(0.6, 0.58, 0.54, { roughness: 0.9 }, [0.15, 0.15, 0.14]), 6.6, 0.08, 6.2, 0.2, 0.04, -0.1);
    for (const p of P) for (let k = 0; k + 1 < lv.length; k++) K.rod(steel, V3(p[0] * lv[k][1], lv[k][0], p[1] * lv[k][1]), V3(p[0] * lv[k + 1][1], lv[k + 1][0], p[1] * lv[k + 1][1]), 0.03);
    for (const k of [1, 2, 3]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], f = lv[k][1]; K.rod(steel, V3(a[0] * f, lv[k][0], a[1] * f), V3(b[0] * f, lv[k][0], b[1] * f), 0.025); }
    const r = rng(211);
    for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.9, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 0.5 + r() * (1.6 - d * 0.4); K.cyl(leaf[1], 0.04, 0.06, h, 6, x, h / 2, z); K.add(leaf[i % 2], new T.IcosahedronGeometry(0.3 + r() * 0.25, 0), x, h + 0.1, z, { flat: true }); }
    K.done();
  };

  // ---------------------------------------------------------------- 921 地震教育園區：倒塌的光復國中教室
  // 921 大地震時車籠埔斷層從校園穿過，教室一樓被壓垮、樓板歪斜，整棟原地保留下來。大小跟著 S.hu / S.hv。
  LM.quakeclass = (c, S) => {
    const K = Kit(c), r = rng(Math.abs(Math.round(S.x * 7)) + 3), hu = S.hu, hv = S.hv;
    const ww = winTex('c_qc', { nx: 8, ny: 1, frame: '#d8d1c0', glass: ['#2f3336', '#3b3f42'], gx: 0.35, gy: 0.35, lit: 0.0, seed: 221 });
    const wall = c.stdMat(1, 1, 1, { roughness: 0.9, map: ww.map }, [0.12, 0.12, 0.11]);
    const slabM = c.stdMat(0.72, 0.7, 0.66, { roughness: 0.95 }, [0.12, 0.12, 0.11]);
    const rail = c.stdMat(0.3, 0.5, 0.42, { roughness: 0.7 }, [0.05, 0.08, 0.07]);
    const rub = c.stdMat(0.55, 0.53, 0.5, { roughness: 1 }, [0.08, 0.08, 0.08]);
    // 二、三樓還算完整，但整棟往一邊塌：一樓幾乎不見了，樓板一片一片疊著、往外傾
    const floors = [[0.05, 0.06], [0.33, 0.1], [0.66, 0.06]];
    K.box(rub, hu * 2 + 0.2, 0.1, hv * 2 + 0.3, 0, 0.05, 0);
    floors.forEach(([y, tilt], i) => {
      K.box(slabM, hu * 2 + 0.06, 0.06, hv * 2 + 0.25, 0, y + 0.18, 0, { rx: tilt * (i % 2 ? -1 : 1), rz: 0.02 * i });
      K.box(wall, hu * 2, 0.26, hv * 1.6, 0, y + 0.03 + 0.13 + 0.1, -0.03, { rx: tilt * (i % 2 ? -1 : 1), cell: [1.2, 0.26] });
      K.box(rail, hu * 2, 0.08, 0.02, 0, y + 0.3, hv + 0.12, { rx: tilt * (i % 2 ? -1 : 1) });
    });
    K.box(slabM, hu * 2 + 0.08, 0.06, hv * 2 + 0.3, 0, 1.12, 0, { rx: 0.05 });
    for (let i = 0; i < 9; i++) { const x = L(-hu, hu, i / 8); K.box(slabM, 0.08, 0.3, 0.08, x, 0.18, hv + 0.08, { rz: (r() - 0.5) * 0.9, rx: 0.3 + r() * 0.3 }); }
    for (let i = 0; i < 18; i++) K.box(rub, 0.1 + r() * 0.25, 0.05 + r() * 0.1, 0.1 + r() * 0.2, (r() - 0.5) * hu * 2, 0.08, hv + 0.2 + r() * 0.35, { ry: r() * 3, rx: (r() - 0.5) * 0.6 });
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
    { region: 'central', key: 'longteng', name: '龍騰斷橋', x: -266.47, z: -1750.75, angle: -2.373, hu: 3.6, hv: 0.6 },
    { region: 'central', key: 'jiji', name: '集集車站', x: -153.5, z: 4130.3, angle: 0, hu: 1.5, hv: 1.6, skip: [[-154.17, 4130.96]] },
    { region: 'central', key: 'shengxing', name: '勝興車站', x: -180.9, z: -2079.6, angle: 1.32, hu: 1.3, hv: 1.1, skip: [[-181.11, -2080.35]] },
    { region: 'central', key: 'xuanzang', name: '玄奘寺', x: 1188.95, z: 3899.9, angle: -0.785, hu: 1.25, hv: 1.6, skip: [[1190.48, 3899.72]] },
    { region: 'central', key: 'paperdome', name: '紙教堂', x: 1290.1, z: 2859.35, angle: 0.785, hu: 0.9, hv: 0.65, skip: [[1290.3, 2858.4]] },
    { region: 'central', key: 'icbp', far: true, name: '臺中洲際棒球場', x: -1162, z: 3, angle: 0.7854, hu: 17, hv: 17, skip: [[-1167.01, -6.1], [-1164.76, 18.73]] },
    { region: 'central', key: 'amph', name: '圓滿戶外劇場', x: -1565.0, z: 595.65, angle: -0.7854, hu: 3.0, hv: 5.0, skip: [[-1566.57, 593.51]] },
    { region: 'central', key: 'xiangshan', name: '向山遊客中心', x: 1037.5, z: 3853.5, angle: 0, hu: 7.0, hv: 8.5, skip: [[1037.08, 3849.16], [1040.7, 3848.08]] },
    { region: 'central', key: 'tcconf', name: '臺中孔廟', x: -1117.3, z: 506.9, angle: -0.343, hu: 3.5, hv: 4.0, skip: [[-1114.71, 504.1], [-1120.24, 508.33], [-1119.49, 506.35], [-1115.44, 507.76], [-1119.85, 504.12], [-1114.73, 505.9]] },
    { region: 'central', key: 'hcgov', name: '新竹州廳', x: 1718.1, z: -6711.65, angle: -0.949, hu: 6.0, hv: 5.4, skip: [[1715.12, -6716.11], [1718.19, -6718.33]] },
    { region: 'central', key: 'dojo', name: '臺中刑務所演武場', x: -1279.89, z: 724.81, angle: 0, hu: 0.95, hv: 0.65, skip: [[-1280.81, 725.46]] },
    { region: 'central', key: 'dojo', name: '新竹少年刑務所演武場', x: 1630.75, z: -6684.5, angle: -0.325, hu: 1.15, hv: 0.75, skip: [[1629.7, -6684.6]] },
    { region: 'central', key: 'cmp', name: '勤美誠品綠園道', x: -1382.1, z: 538.6, angle: 0, hu: 3.4, hv: 3.4, skip: [[-1378.7, 535.21]] },
    { region: 'central', key: 'wuling', name: '武嶺', x: 4834.55, z: 695.4, angle: 0, hu: 1.6, hv: 1.0, skip: [[4836.05, 697.38]] },
    { region: 'central', key: 'lalu', name: '拉魯島', x: 1130.2, z: 3807.3, angle: 0, hu: 2.0, hv: 2.0 },
    { region: 'central', key: 'glassmus', name: '新竹市玻璃工藝博物館', x: 1809.4, z: -6649.2, angle: 0.571, hu: 2.6, hv: 2.9, skip: [[1805.86, -6650.16]] },
    { region: 'central', key: 'nanyao', name: '南瑤宮', x: -2658.3, z: 1462.3, angle: 1.306, hu: 2.3, hv: 4.5, skip: [[-2661.52, 1463.49], [-2656.33, 1462.25], [-2658, 1461.84], [-2654.19, 1462.22], [-2657.95, 1461.69], [-2658.45, 1463.57], [-2655.15, 1462.39], [-2655.67, 1464.22], [-2660.99, 1462.81]] },
    { region: 'central', key: 'zhenlan', name: '大甲鎮瀾宮', x: -1790.67, z: -1605.59, angle: -2.006, hu: 2.1, hv: 4.1, skip: [[-1792.88, -1604.73], [-1791.28, -1607.58], [-1789.88, -1603.66], [-1788.99, -1606.55], [-1790.06, -1605.85], [-1790.78, -1605.29], [-1791.38, -1606.33], [-1789.9, -1606.26], [-1789.56, -1604.53], [-1791.03, -1604.66], [-1791.76, -1605.3], [-1790.63, -1605.74], [-1792.62, -1607.25], [-1793.37, -1605.25], [-1794.38, -1607.55]] },
    { region: 'central', key: 'hanbi', name: '涵碧樓', x: 1099.35, z: 3728.65, angle: 0, hu: 11.8, hv: 5.7, skip: [[1111.12, 3727.2]] },
    { region: 'central', key: 'tongxiao', name: '通霄神社', x: -1188.95, z: -3233.4, angle: -0.75, hu: 0.8, hv: 3.0, skip: [[-1189.2, -3234.21]] },
    { region: 'central', key: 'wuchang', name: '武昌宮921地震遺跡', x: -79.3, z: 4075.75, angle: 0, hu: 1.7, hv: 1.85, skip: [[-77.92, 4073.86]] },
    { region: 'central', key: 'hccity', name: '新竹都城隍廟', x: 1686.18, z: -6682.61, angle: -0.21, hu: 2.15, hv: 1.8, skip: [[1687.39, -6683.95], [1685.93, -6681.6], [1684.02, -6681.97], [1686.94, -6682.64], [1684.94, -6682.13], [1685.34, -6684.42], [1688.36, -6683.73], [1684.61, -6683.14], [1685.13, -6683.55], [1685.96, -6684.27], [1684.46, -6682.47], [1685.14, -6683.03], [1687.2, -6683.07], [1687.79, -6683.86]] },
    { region: 'central', key: 'nmnsgh', name: '科博館熱帶雨林溫室', x: -1336.97, z: 458.18, angle: 0, hu: 3.4, hv: 3.1, skip: [[-1337.3, 455.4]] },
    // 921 地震教育園區的倒塌教室（quakeclass）先不放：周圍資料太密，畫出來看不出是遺址
    { region: 'central', key: 'hcstation', name: '新竹車站', x: 1742.8, z: -6652.0, angle: 3.691, hu: 7.2, hv: 1.0, skip: [[1736.95, -6647.84]] },
    { region: 'central', key: 'tzhall', name: '臺中州廳', x: -1235.5, z: 679.4, angle: 0, hu: 2.6, hv: 4.6, skip: [[-1238.02, 676.18]] },
    { region: 'central', key: 'bagua', name: '八卦山大佛', x: -2549.96, z: 1342.7, angle: -Math.PI / 2, hu: 1.2, hv: 1.4 },
    { region: 'central', key: 'wenwu', name: '日月潭文武廟', x: 1296.3, z: 3649.5, angle: -1.005, hu: 2.6, hv: 4.4, skip: [[1296.68, 3646.25], [1294.63, 3653.32], [1294.83, 3648.88]] },
  );
})();
