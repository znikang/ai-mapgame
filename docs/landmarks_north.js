// 地標的細緻造型（north 區，第二批以後的新地標）。用法同 landmarks.js：在 LM 加造型函式、在 SITES 加位置（region 寫 'north'）。
// 工具都從 landmarks.js 的 window.TT_LMKIT 拿；這個檔出錯只會影響這個檔裡的地標。
(() => {
  const T = window.THREE, X = window.TT_LMKIT, LM = window.TT_LM, SITES = window.TT_LM_SITES;
  if (!T || !X || !LM || !SITES) return;
  const { Kit, winTex, tileTex, lineTex, mkTex, rng, chamfer, notch, SQ, face, bbox, LIT, L, V3, hall, temple, brickMats, cupola, block } = X;

})();
