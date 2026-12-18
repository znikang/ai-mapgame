// tt-disaster：替地圖抓災害示警與雨量的 Cloudflare Worker。
// 部署在使用者自己的 Cloudflare 帳號；KV 綁定名稱 KV；氣象署授權碼放在 Secret CWA_KEY（沒有就不抓雨量）。
//   每分鐘：抓國家災害防救科技中心「災害示警公開資料平台」的 JSON 摘要，新的示警再去抓 CAP 詳細內容
//           （對方要求兩次請求間隔 3 秒以上，所以一次最多抓 10 則、每則間隔 3.2 秒）
//   每 10 分鐘：有 CWA_KEY 時抓氣象署自動雨量站、自動氣象站（只留臺北市、新北市、基隆市、桃園市）
//   GET /alerts    北北基相關的有效示警（地圖用）
//   GET /districts 北北基與周邊的行政區界（事先放進 KV，不會變）
//   GET /rain      雨量站
//   GET /wx        氣象站（氣溫、濕度、風、天氣，整點）
//   GET /syn       綜觀氣象站（天氣現象、能見度…，每 10 分鐘）
//   GET /radar     雷達整合回波，只切地圖範圍（每 10 分鐘）
//   GET /aqi       環境部空氣品質 AQI（每小時；需要 Secret MOENV_KEY）
//   GET /events    文化部藝文活動，依場地分組（每半小時）
// 只有內容變了才寫 KV（免費方案每天寫入 1,000 次）。
const FEED = 'https://alerts.ncdr.nat.gov.tw/JSONAtomFeeds.ashx';
const UA = { 'User-Agent': 'tt-map/1.0 (github.com/znikang/ai-mapgame)' };
// 全台本島的縣市；網頁再依目前看的那一區（北、中、南、東）篩選
const REGION = /(臺北市|台北市|新北市|基隆市|桃園市|新竹|苗栗|臺中市|台中市|彰化|南投|雲林|嘉義|臺南市|台南市|高雄市|屏東|宜蘭|花蓮|臺東|台東)/;
const BOX = [21.85, 119.95, 25.35, 122.05];               // 地圖範圍：緯度下、經度左、緯度上、經度右
const MAX_NEW = 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const unesc = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const tag = (s, t) => { const m = s.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>')); return m ? unesc(m[1]) : ''; };
const tags = (s, t) => { const out = [], re = new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>', 'g'); let m; while ((m = re.exec(s))) out.push(m[1]); return out; };
const inBox = (lat, lon) => lat >= BOX[0] && lat <= BOX[2] && lon >= BOX[1] && lon <= BOX[3];
const r5 = (v) => Math.round(v * 1e5) / 1e5;

function parseCap(x) {
  const info = tags(x, 'info')[0] || '';
  const p = {};
  for (const q of tags(info, 'parameter')) p[tag(q, 'valueName')] = tag(q, 'value');
  const areas = [];
  for (const a of tags(info, 'area')) {
    const o = { n: tag(a, 'areaDesc') };
    const poly = tags(a, 'polygon').map((s) => unesc(s).split(/\s+/).map((pt) => { const [la, lo] = pt.split(',').map(Number); return [r5(lo), r5(la)]; }).filter((v) => isFinite(v[0]) && isFinite(v[1])));
    if (poly.length) o.poly = poly;
    const circ = tags(a, 'circle').map((s) => { const [c, r] = unesc(s).split(/\s+/); const [la, lo] = c.split(',').map(Number); return [r5(lo), r5(la), +r]; }).filter((v) => isFinite(v[0]) && isFinite(v[2]));
    if (circ.length) o.circ = circ;
    areas.push(o);
  }
  return {
    event: tag(info, 'event'), head: tag(info, 'headline'), desc: tag(info, 'description'), inst: tag(info, 'instruction'),
    sev: tag(info, 'severity'), eff: tag(info, 'effective') || tag(x, 'sent'), exp: tag(info, 'expires'), sender: tag(info, 'senderName'), web: tag(info, 'web'),
    color: p.website_color || '', level: p.severity_level || p.alert_color || '', areas,
  };
}
function relevant(it) {
  for (const a of it.areas || []) {
    if (REGION.test(a.n)) return true;
    for (const pg of a.poly || []) for (const [lo, la] of pg) if (inBox(la, lo)) return true;
    for (const [lo, la] of a.circ || []) if (inBox(la, lo)) return true;
  }
  return !(it.areas && it.areas.length) && REGION.test((it.head || '') + (it.desc || ''));
}
// 地圖只需要北北基這一帶的區塊；別的縣市的區名拿掉，清單才不會太長
function trim(it) {
  const areas = (it.areas || []).filter((a) => REGION.test(a.n) || (a.poly || []).some((pg) => pg.some(([lo, la]) => inBox(la, lo))) || (a.circ || []).some(([lo, la]) => inBox(la, lo)));
  return { ...it, areas, nAreas: (it.areas || []).length };
}

async function updateAlerts(env) {
  const r = await fetch(FEED, { headers: UA });
  if (!r.ok) return 'feed ' + r.status;
  const feed = await r.json();
  const entries = feed.entry ? (Array.isArray(feed.entry) ? feed.entry : [feed.entry]) : [];
  const old = (await env.KV.get('state', 'json')) || { items: {} };
  const items = {};
  let fetched = 0;
  for (const e of entries) {
    const id = e.id, prev = old.items[id];
    if (prev && prev.upd === e.updated && (prev.ok || prev.tries >= 3)) { items[id] = prev; continue; }
    const base = { id, upd: e.updated, title: e.title, sender: e.author && e.author.name, summary: e.summary && (e.summary['#text'] || e.summary), cat: e.category && e.category['@term'], link: e.link && e.link['@href'], tries: prev ? (prev.tries || 0) + 1 : 1 };
    if (fetched >= MAX_NEW || !base.link) { items[id] = prev || { ...base, ok: false, rel: REGION.test(base.summary || '') }; continue; }
    await sleep(3200);
    fetched++;
    try {
      const c = await fetch(base.link, { headers: UA });
      if (!c.ok) throw new Error('cap ' + c.status);
      const it = { ...base, ...parseCap(await c.text()), ok: true };
      it.rel = relevant(it);
      items[id] = it.rel ? trim(it) : { id, upd: e.updated, ok: true, rel: false, title: e.title };   // 跟北北基無關的只記 id，不存內容
    } catch (err) {
      items[id] = { ...base, ok: false, rel: REGION.test(base.summary || ''), err: String(err).slice(0, 80) };
    }
  }
  const state = { feedUpdated: feed.updated, items };
  const a = JSON.stringify(state), b = JSON.stringify({ feedUpdated: old.feedUpdated, items: old.items });
  if (a !== b) await env.KV.put('state', a);
  return 'entries ' + entries.length + ' fetched ' + fetched + (a !== b ? ' saved' : ' same');
}

async function updateRain(env) {
  if (!env.CWA_KEY) return 'no key';
  const u = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0002-001?format=JSON&Authorization=' + encodeURIComponent(String(env.CWA_KEY).trim());
  const r = await fetch(u, { headers: UA });
  if (!r.ok) return 'rain ' + r.status;
  const txt = await r.text();
  const j = JSON.parse(txt);
  const st = (j.records && (j.records.Station || j.records.location)) || [];
  const out = [];
  for (const s of st) {
    const g = s.GeoInfo || {};
    const county = g.CountyName || '';
    if (!REGION.test(county)) continue;
    const co = (g.Coordinates || []).find((c) => /WGS84/i.test(c.CoordinateName)) || (g.Coordinates || [])[0];
    if (!co) continue;
    const re = s.RainfallElement || {};
    const v = (k) => { const x = re[k] && re[k].Precipitation; const n = +x; return isFinite(n) && n >= 0 ? n : null; };
    out.push([s.StationName, r5(+co.StationLatitude), r5(+co.StationLongitude), v('Past1hr'), v('Past24hr'), v('Now')]);
  }
  const t = (st[0] && st[0].ObsTime && st[0].ObsTime.DateTime) || '';
  const val = JSON.stringify({ time: t, fields: ['name', 'lat', 'lon', 'h1', 'h24', 'today'], st: out });
  const old = await env.KV.get('rain');
  if (old !== val) await env.KV.put('rain', val);
  return 'rain stations ' + out.length;
}

// 自動氣象站（整點）：氣溫、濕度、風、天氣現象、今日高低溫
async function updateWx(env) {
  if (!env.CWA_KEY) return 'no key';
  const u = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0001-001?format=JSON&Authorization=' + encodeURIComponent(String(env.CWA_KEY).trim());
  const r = await fetch(u, { headers: UA });
  if (!r.ok) return 'wx ' + r.status;
  const j = JSON.parse(await r.text());
  const st = (j.records && j.records.Station) || [];
  const num = (v) => { const n = +v; return isFinite(n) && n > -90 ? n : null; };
  const out = [];
  let t = '';
  for (const s of st) {
    const g = s.GeoInfo || {};
    if (!REGION.test(g.CountyName || '')) continue;
    const co = (g.Coordinates || []).find((c) => /WGS84/i.test(c.CoordinateName)) || (g.Coordinates || [])[0];
    if (!co) continue;
    const w = s.WeatherElement || {}, ex = w.DailyExtreme || {};
    const hi = ex.DailyHigh && ex.DailyHigh.TemperatureInfo && num(ex.DailyHigh.TemperatureInfo.AirTemperature);
    const lo = ex.DailyLow && ex.DailyLow.TemperatureInfo && num(ex.DailyLow.TemperatureInfo.AirTemperature);
    const temp = num(w.AirTemperature);
    if (temp == null) continue;
    if (s.ObsTime && s.ObsTime.DateTime > t) t = s.ObsTime.DateTime;
    out.push([s.StationName, r5(+co.StationLatitude), r5(+co.StationLongitude), temp, num(w.RelativeHumidity), num(w.WindDirection), num(w.WindSpeed), (w.Weather && w.Weather !== '-99') ? w.Weather : '', hi, lo, num(g.StationAltitude)]);
  }
  const val = JSON.stringify({ time: t, fields: ['name', 'lat', 'lon', 'temp', 'rh', 'wdir', 'wspd', 'weather', 'hi', 'lo', 'alt'], st: out });
  const old = await env.KV.get('wx');
  if (old !== val) await env.KV.put('wx', val);
  return 'wx stations ' + out.length;
}

// 綜觀氣象站（每 10 分鐘）：天氣現象、能見度、日照、風、陣風、紫外線
async function updateSyn(env) {
  if (!env.CWA_KEY) return 'no key';
  const r = await fetch('https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0003-001?format=JSON&Authorization=' + encodeURIComponent(String(env.CWA_KEY).trim()), { headers: UA });
  if (!r.ok) return 'syn ' + r.status;
  const j = JSON.parse(await r.text());
  const st = (j.records && j.records.Station) || [];
  const num = (v) => { const n = +v; return isFinite(n) && n > -90 ? n : null; };
  const out = []; let t = '';
  for (const s of st) {
    const g = s.GeoInfo || {};
    if (!REGION.test(g.CountyName || '')) continue;
    const co = (g.Coordinates || []).find((c) => /WGS84/i.test(c.CoordinateName)) || (g.Coordinates || [])[0];
    if (!co) continue;
    const w = s.WeatherElement || {};
    if (s.ObsTime && s.ObsTime.DateTime > t) t = s.ObsTime.DateTime;
    out.push([s.StationName, r5(+co.StationLatitude), r5(+co.StationLongitude), (w.Weather && w.Weather !== '-99') ? w.Weather : '', w.VisibilityDescription && w.VisibilityDescription !== '-99' ? w.VisibilityDescription : '', num(w.AirTemperature), num(w.RelativeHumidity), num(w.WindDirection), num(w.WindSpeed), w.GustInfo ? num(w.GustInfo.PeakGustSpeed) : null, num(w.UVIndex), num(w.SunshineDuration)]);
  }
  const val = JSON.stringify({ time: t, fields: ['name', 'lat', 'lon', 'weather', 'vis', 'temp', 'rh', 'wdir', 'wspd', 'gust', 'uv', 'sun'], st: out });
  const old = await env.KV.get('syn');
  if (old !== val) await env.KV.put('syn', val);
  return 'syn stations ' + out.length;
}

// 雷達整合回波（O-A0059-001）：全台 921x881 格、約 9 MB 文字，只切出地圖這一塊（約 65x62 格）。
// 格點從西南角（StartPointLongitude/Latitude）開始，先往東、再往北排（依欄位名稱推斷，下雨時再對照官方回波圖確認）。
// 值：dBZ 四捨五入；-1 = 沒有回波，-2 = 雷達範圍外
const RBOX = [119.95, 21.85, 122.05, 25.35];
async function updateRadar(env) {
  if (!env.CWA_KEY) return 'no key';
  const r = await fetch('https://opendata.cwa.gov.tw/fileapi/v1/opendataapi/O-A0059-001?downloadType=WEB&format=JSON&Authorization=' + encodeURIComponent(String(env.CWA_KEY).trim()), { headers: UA });
  if (!r.ok) return 'radar ' + r.status;
  const txt = await r.text();
  const head = txt.slice(0, 4000);
  const g = (k) => { const m = head.match(new RegExp('"' + k + '"\\s*:\\s*"?([-0-9.]+)')); return m ? +m[1] : NaN; };
  const lon0 = g('StartPointLongitude'), lat0 = g('StartPointLatitude'), res = g('GridResolution'), nx = g('GridDimensionX'), ny = g('GridDimensionY');
  const tm = (head.match(/"DateTime"\s*:\s*"([^"]+)"/) || [])[1] || '';
  let p = txt.indexOf('"content"');
  p = txt.indexOf('"', txt.indexOf(':', p) + 1) + 1;
  const c0 = Math.max(0, Math.floor((RBOX[0] - lon0) / res)), c1 = Math.min(nx - 1, Math.ceil((RBOX[2] - lon0) / res));
  const r0 = Math.max(0, Math.floor((RBOX[1] - lat0) / res)), r1 = Math.min(ny - 1, Math.ceil((RBOX[3] - lat0) / res));
  let pos = p;
  for (let i = 0, skip = r0 * nx; i < skip; i++) pos = txt.indexOf(',', pos) + 1;
  const W = c1 - c0 + 1, H = r1 - r0 + 1, v = new Array(W * H);
  let mx = -999, wet = 0;
  for (let rr = 0; rr < H; rr++) {
    for (let i = 0; i < c0; i++) pos = txt.indexOf(',', pos) + 1;
    for (let cc = 0; cc < W; cc++) {
      const e = txt.indexOf(',', pos), n = parseFloat(txt.slice(pos, e));
      const d = n > -90 ? Math.round(n) : (n < -500 ? -2 : -1);
      v[rr * W + cc] = d; if (d > mx) mx = d; if (d >= 15) wet++;
      pos = e + 1;
    }
    for (let i = c1 + 1; i < nx; i++) pos = txt.indexOf(',', pos) + 1;
  }
  const val = JSON.stringify({ time: tm, lon0: lon0 + c0 * res, lat0: lat0 + r0 * res, res, w: W, h: H, v });
  const old = await env.KV.get('radar');
  if (old !== val) await env.KV.put('radar', val);
  return 'radar ' + W + 'x' + H + ' max ' + mx + ' wet ' + wet;
}

// 空氣品質（環境部 AQI，每小時）：需要環境部資料開放平臺的 api_key，放在 Secret MOENV_KEY
async function updateAqi(env) {
  if (!env.MOENV_KEY) return 'aqi no key';
  const r = await fetch('https://data.moenv.gov.tw/api/v2/aqx_p_432?format=JSON&limit=1000&api_key=' + encodeURIComponent(String(env.MOENV_KEY).trim()), { headers: UA });
  if (!r.ok) return 'aqi ' + r.status;
  const txt = await r.text();
  if (txt[0] !== '{' && txt[0] !== '[') return 'aqi bad ' + txt.slice(0, 40);
  const j = JSON.parse(txt), rec = Array.isArray(j) ? j : (j.records || []);
  const num = (v) => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? n : null; };
  const out = []; let t = '';
  for (const s of rec) {
    if (!REGION.test(s.county || '')) continue;
    const lat = num(s.latitude), lon = num(s.longitude);
    if (lat == null || lon == null) continue;
    if ((s.publishtime || '') > t) t = s.publishtime;
    out.push([s.sitename, r5(lat), r5(lon), num(s.aqi), s.status || '', s.pollutant || '', num(s['pm2.5']), num(s.pm10), num(s.o3), num(s['pm2.5_avg']), num(s.wind_speed), num(s.wind_direc)]);
  }
  const val = JSON.stringify({ time: t, fields: ['name', 'lat', 'lon', 'aqi', 'status', 'pollutant', 'pm25', 'pm10', 'o3', 'pm25avg', 'wspd', 'wdir'], st: out });
  const old = await env.KV.get('aqi');
  if (old !== val) await env.KV.put('aqi', val);
  return 'aqi stations ' + out.length;
}

// 藝文活動（文化部 iCulture，每天更新）：只留北北基、地圖範圍內、還沒結束且 30 天內有場次的，依場地分組
const CAT = { 1: '音樂', 2: '戲劇', 3: '舞蹈', 4: '親子', 5: '獨立音樂', 6: '展覽', 7: '講座', 8: '電影', 11: '綜藝', 13: '競賽', 14: '徵選', 15: '其他', 17: '演唱會', 19: '研習' };
async function updateEvents(env) {
  const r = await fetch('https://cloud.culture.tw/frontsite/trans/SearchShowAction.do?method=doFindTypeJ&category=all', { headers: UA });
  if (!r.ok) return 'events ' + r.status;
  const j = JSON.parse(await r.text());
  const now = Date.now(), horizon = now + 30 * 864e5;
  const tp = (s) => Date.parse(String(s || '').replace(/\//g, '-').replace(' ', 'T') + '+08:00');
  const venues = new Map(), events = [];
  for (const e of j) {
    let ei = -1;
    for (const s of e.showInfo || []) {
      const lat = +s.latitude, lon = +s.longitude;
      if (!REGION.test(s.location || '') || !inBox(lat, lon)) continue;
      const st = tp(s.time), en = tp(s.endTime) || st;
      if (!isFinite(st) || en < now || st > horizon) continue;
      if (ei < 0) { ei = events.length; events.push([e.title, CAT[e.category] || '其他', String(e.price || s.price || '').slice(0, 80), e.webSales || e.sourceWebPromote || '', s.onSales === 'Y' ? 1 : 0, e.showUnit || e.masterUnit && e.masterUnit[0] || '']); }
      const key = (s.locationName || s.location) + '|' + lat.toFixed(4) + ',' + lon.toFixed(4);
      let v = venues.get(key);
      if (!v) venues.set(key, v = [s.locationName || '', s.location || '', r5(lat), r5(lon), []]);
      if (v[4].length < 80) v[4].push([ei, Math.round(st / 6e4), Math.round(en / 6e4)]);
    }
  }
  const val = JSON.stringify({ updated: new Date(now).toISOString(), total: j.length, fields: { venue: ['name', 'addr', 'lat', 'lon', 'shows[[event, startMin, endMin]]'], event: ['title', 'cat', 'price', 'url', 'onSales', 'unit'] }, events, venues: [...venues.values()] });
  const old = await env.KV.get('events');
  if (old !== val) await env.KV.put('events', val);
  return 'events ' + events.length + ' venues ' + venues.size + ' bytes ' + val.length;
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET', 'content-type': 'application/json; charset=utf-8' };
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (url.pathname === '/alerts') {
      const s = (await env.KV.get('state', { type: 'json', cacheTtl: 30 })) || { items: {} };
      const now = Date.now();
      const list = Object.values(s.items).filter((it) => it.rel && !(it.exp && Date.parse(it.exp) < now));
      list.sort((a, b) => String(b.upd).localeCompare(String(a.upd)));
      const body = JSON.stringify({ source: '國家災害防救科技中心 災害示警公開資料平台', feedUpdated: s.feedUpdated, total: Object.keys(s.items).length, items: list });
      return new Response(body, { headers: { ...CORS, 'cache-control': 'public, max-age=30' } });
    }
    if (url.pathname === '/districts' || url.pathname === '/rain' || url.pathname === '/wx' || url.pathname === '/syn' || url.pathname === '/radar' || url.pathname === '/aqi' || url.pathname === '/events') {
      const v = await env.KV.get(url.pathname.slice(1), { cacheTtl: url.pathname === '/districts' ? 3600 : 60 });
      return new Response(v || 'null', { headers: { ...CORS, 'cache-control': 'public, max-age=' + (url.pathname === '/districts' ? 86400 : 60) } });
    }
    return new Response(JSON.stringify({ ok: true, paths: ['/alerts', '/districts', '/rain', '/wx', '/syn', '/radar', '/aqi', '/events'] }), { headers: CORS });
  },
  async scheduled(ev, env, ctx) {
    const log = [];
    try { log.push(await updateAlerts(env)); } catch (e) { log.push('alerts error ' + String(e).slice(0, 120)); }
    const m = new Date(ev.scheduledTime).getUTCMinutes();
    if (m % 10 === 3) { try { log.push(await updateRain(env)); } catch (e) { log.push('rain error ' + String(e).slice(0, 120)); } }
    if (m % 10 === 6) { try { log.push(await updateWx(env)); } catch (e) { log.push('wx error ' + String(e).slice(0, 120)); } try { log.push(await updateSyn(env)); } catch (e) { log.push('syn error ' + String(e).slice(0, 120)); } }
    if (m % 10 === 7) { try { log.push(await updateAqi(env)); } catch (e) { log.push('aqi error ' + String(e).slice(0, 120)); } }
    if (m === 12 || m === 42) { try { log.push(await updateEvents(env)); } catch (e) { log.push('events error ' + String(e).slice(0, 120)); } }
    if (m % 10 === 8) { try { log.push(await updateRadar(env)); } catch (e) { log.push('radar error ' + String(e).slice(0, 120)); } }
    console.log(log.join(' | '));
  },
};
