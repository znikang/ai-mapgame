#!/usr/bin/env node
/* 把 build_tiles.py 產生的區塊與遠景資料改寫成比較省空間的格式（v2），檢視器會自動解開。
   用法：node tools/pack_tiles.js docs/north
   做法：
   1. 座標改存「跟前一個點的差」：原本每個數字 4~5 位，差值通常只有 1~3 位。
   2. 同一類資料攤平成一條數字串（建築的高度、編號、點數、座標各一條），省掉大量括號。
   3. 數字串用可變長度編碼寫成文字（每個字元 6 位元），比十進位加逗號短得多。
   已經是 v2 的檔案會略過，所以可以重複執行。 */
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'docs/north';
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// 整數陣列 → 文字：先把正負數交錯成非負整數，再每 5 位元一組，第 6 位元表示後面還有
function enc(arr) {
  let s = '';
  for (let v of arr) {
    v = Math.round(v);
    let u = v < 0 ? -v * 2 - 1 : v * 2;
    do { const c = u % 32; u = Math.floor(u / 32); s += A[c + (u ? 32 : 0)]; } while (u);
  }
  return s;
}
// 一組折線／多邊形 → [各自的點數, 差值座標]
function polys(list, scale) {
  const cnt = [], xy = [];
  let px = 0, pz = 0;
  for (const p of list) {
    cnt.push(p.length / 2);
    for (let i = 0; i < p.length; i += 2) { const x = Math.round(p[i] * scale), z = Math.round(p[i + 1] * scale); xy.push(x - px, z - pz); px = x; pz = z; }
  }
  return [enc(cnt), enc(xy)];
}
const delta = (a) => a.map((v, i) => (i ? v - a[i - 1] : v));
function packTile(d) {
  const o = { v: 2 };
  o.r = [enc(d.r.map((r) => r[0])), enc(d.r.map((r) => r[1])), enc(d.r.map((r) => r[2])), ...polys(d.r.map((r) => r[3]), 1)];
  o.b = [enc(d.b.map((b) => b[0])), enc(d.b.map((b) => b[1])), ...polys(d.b.map((b) => b[2]), 1)];
  o.g = [enc(d.g.map((g) => g[0])), ...polys(d.g.map((g) => g[1]), 1)];
  o.w = polys(d.w, 1);
  o.rv = [enc(d.rv.map((r) => r[0])), ...polys(d.rv.map((r) => r[1]), 1)];
  const t = [];
  for (let i = 0; i < d.t.length; i += 3) t.push([d.t[i], d.t[i + 1], d.t[i + 2]]);
  t.sort((a, b) => (a[1] >> 9) - (b[1] >> 9) || a[0] - b[0]);       // 照位置排，差值才會小
  o.t = [enc(delta(t.map((e) => e[0]))), enc(delta(t.map((e) => e[1]))), enc(t.map((e) => e[2]))];
  o.n = d.n;
  if (d.h) o.h = enc(delta(d.h));
  return o;
}
function packOverview(d) {
  const o = Object.assign({}, d, { v: 2 });
  o.r = [enc(d.r.map((r) => r[0])), enc(d.r.map((r) => Math.round(r[1] * 100))), ...polys(d.r.map((r) => r[2]), 10)];
  o.w = polys(d.w, 10);
  o.g = [enc(d.g.map((g) => g[0])), ...polys(d.g.map((g) => g[1]), 10)];
  o.rv = [enc(d.rv.map((r) => Math.round(r[0] * 100))), ...polys(d.rv.map((r) => r[1]), 10)];
  o.rl = [enc(d.rl.map((r) => r[0])), ...polys(d.rl.map((r) => r[1]), 10)];
  o.lm = [enc(d.lm.map((m) => Math.round(m[0] * 100))), enc(d.lm.map((m) => m[1])), ...polys(d.lm.map((m) => m[2]), 100)];
  o.land = polys(d.land, 10);
  if (d.terrain) o.terrain = Object.assign({}, d.terrain, { h: enc(delta(d.terrain.h)) });
  return o;
}
let before = 0, after = 0, n = 0;
const run = (file, fn) => {
  const src = fs.readFileSync(file, 'utf8');
  let out = null;
  const pack = (key, d) => { if (d.v === 2) return; out = fn(key, d); };
  new Function('TT_TILE', 'TT_OVERVIEW', 'window', src)((k, d) => pack(k, d), (d) => pack(null, d), { TT_TILE: (k, d) => pack(k, d), TT_OVERVIEW: (d) => pack(null, d) });
  if (!out) return;
  before += src.length; after += out.length; n++;
  fs.writeFileSync(file, out);
};
for (const f of fs.readdirSync(path.join(dir, 't'))) if (f.endsWith('.js')) run(path.join(dir, 't', f), (key, d) => 'TT_TILE(' + JSON.stringify(key) + ',' + JSON.stringify(packTile(d)) + ');\n');
run(path.join(dir, 'overview.js'), (key, d) => 'TT_OVERVIEW(' + JSON.stringify(packOverview(d)) + ');\n');
console.log(n + ' files packed: ' + (before / 1e6).toFixed(1) + ' MB -> ' + (after / 1e6).toFixed(1) + ' MB');
