# 北北基桃實景地圖

用瀏覽器看的 3D 地圖，涵蓋台北市、新北市、基隆市，以及桃園都會區與桃園機場（桃園、中壢、八德、平鎮、龜山、蘆竹、大園、大溪；約 87 × 70 公里）。
道路、建築、河流、海岸、地形都由開放資料生成，以 three.js 繪製，不需要安裝任何東西。

## 怎麼看

- **線上**：到倉庫的 Settings → Pages，來源選 `main` 分支的 `/docs` 資料夾，之後網址是
  `https://znikang.github.io/ai-mapgame/`
- **本機**：直接用瀏覽器開啟 `docs/index.html`（離線也能看）

> 筆電有獨立顯示卡的話，請確認瀏覽器有開硬體加速並使用獨顯，否則會很慢。
> 在 Chrome 網址列輸入 `chrome://gpu`，`GL_RENDERER` 那行不應該是 `Microsoft Basic Render Driver`。

## 操作

| 動作 | 方式 |
|---|---|
| 平移 | 左鍵拖曳，或 W A S D |
| 旋轉與俯仰 | 右鍵拖曳，或 Q / E |
| 縮放 | 滾輪 |
| 手機、平板 | 單指拖曳平移；雙指捏合縮放、扭轉旋轉、兩指一起上下滑調整俯仰 |
| 日夜切換 | 上方按鈕，或 N |
| 時間 | 上方滑桿（0～24 時），▶ 讓時間自動前進；N 或按鈕在白天與夜晚之間切換 |
| 天氣 | 上方選單：晴、多雲、陰、雨、霧、雪 |
| 跳到某地 | 上方搜尋框輸入車站或地名後按 Enter |
| 畫質 | 上方選單（高／中／低），會記住 |

## 內容

- 地形起伏（玉山約 3,900 公尺），道路與綠地貼著地形；3,400 公尺以上是箭竹草坡與裸岩、樹木漸稀
- 北、中、南、東四區合計約 245 萬棟建築，依用途有不同立面；轉角修圓、高樓上段內縮
- 一百多處地標有專屬造型（台北 101、中正紀念堂、臺中歌劇院、衛武營、龍虎塔、三仙台、太魯閣牌樓……），玉山主峰插著會飄的國旗
- 沿海與離岸的風力發電機（位置取自 OSM），葉片會轉，夜間頂上紅燈閃爍
- 夜景：窗戶亮燈、招牌、路燈
- 遠近分級：拉遠只畫海岸、河流、山林、主要道路與高樓；拉近才載入鏡頭附近的區塊

## 檔案

```
docs/            網頁（GitHub Pages 的根目錄）
  index.html     頁面
  map.js         檢視器
  election.js    選舉模式（獨立的小遊戲，按上方「選舉模式」才啟用）
  disaster.js    災害示警圖層（按上方「災害示警」：讀 Cloudflare Worker 整理好的國家災害防救科技中心示警）
  fun.js         娛樂地圖（按上方「娛樂地圖」：文化部藝文活動依場地標在地圖上）
  fireworks.js   101 煙火（按上方「101 煙火」：切成夜晚、鏡頭轉到 101，放一輪約 26 秒的煙火）
  i18n.js        英文版（右上「EN／中文」按鈕，或網址加 ?lang=en；介面、說明與地標名稱會換成英文，路名與公開資料的內容維持中文）
  landmarks_north.js / landmarks_central.js / landmarks_south.js / landmarks_south2.js / landmarks_east.js
                 各區的地標造型（用 landmarks.js 提供的工具；每個檔各自獨立，一個檔出錯不影響其他檔）
  landmarks.js   地標的細緻造型（101、新光、中正紀念堂、兩廳院、牌樓、城門、圓山、台北車站、大巨蛋、國父紀念館、摩天輪、總統府、龍山寺、故宮、北藝中心、臺博館、西門紅樓、南山廣場、行天宮、小巨蛋、流行音樂中心、新北市政府、北美館、紅毛城、保安宮、孔廟、司法大廈、臺北賓館、清真寺、監察院、市政府、中山堂、臺大醫院舊館、北門郵局、新莊體育館、天文館、桃園機場一二航廈、桃園巨蛋、高鐵桃園站、樂天桃園棒球場、陶朱隱園、臺北田徑場、新莊棒球場、臺大總圖、松山機場航廈；中區臺中國家歌劇院；南區高雄 85 大樓、赤崁樓、佛光山佛陀紀念館；東區花蓮車站；玉山主峰國旗；其餘中南東區地標見各區的 landmarks_*.js）
  three.global.js  three.js r187（MIT），打包成單一檔案以便從本機直接開啟
  north/         地圖資料：index.js、overview.js、t/<x>_<z>.js（4,320 個一公里見方的區塊）
tools/
  build_tiles.py 由原始資料產生 docs/north
  pack_tiles.js  把產生的資料壓成比較省空間的格式（72 MB → 28 MB，內容不變）
```

## 分區

全台本島分成幾區，各自一個資料夾、各自的座標原點，工具列的選單（或網址 `?region=central`）切換，換區會重新載入。

| 區 | 資料夾 | 範圍（minlat minlon maxlat maxlon） | 原點 | 狀態 |
|---|---|---|---|---|
| 北區：北北基桃 | `docs/north` | 24.67 120.95 25.30 122.01 | 25.0, 121.6 | 4,320 區塊、42 萬棟、28 MB；有地標 |
| 中區：竹苗中彰投 | `docs/central` | 23.43 120.2 24.95 121.45 | 24.2, 120.8 | 15,832 區塊、88 萬棟、56 MB |
| 南區：雲嘉南高屏 | `docs/south` | 21.88 120.03 23.86 121.05 | 22.9, 120.5 | 14,583 區塊、82 萬棟、50 MB |
| 東區：宜花東 | `docs/east` | 22.25 120.75 25.0 122.0 | 23.7, 121.4 | 20,994 區塊、53 萬棟、50 MB |

做新的一區：建築存成 `info/overture_<資料夾名>.geojson`，地形圖磚一樣放 `info/dem/`，然後
`python3 tools/build_tiles.py docs/central 23.43 120.2 24.95 121.45 24.2 120.8`（最後兩個數字是原點），再跑 `pack_tiles.js`，
最後在 `map.js` 的 `REGIONS` 加一行，再執行 `python3 tools/extras.py` 產生各區的 `extra.js`（風力發電機的位置，取自 OSM）。專屬造型的橋、101 煙火只有北區有；地標各區都可以加（`landmarks.js` 的 SITES 用 `region` 指定）。

## 重新產生地圖資料

原始資料沒有放進倉庫（共約 600 MB），要重做的話先下載到 `info/`：

1. **OpenStreetMap**：從 <https://download.geofabrik.de/asia/taiwan.html> 下載 `taiwan-latest.osm.pbf`
2. **建築（Overture Maps）**：
   ```
   uvx overturemaps download --bbox=121.15,24.67,122.01,25.30 -f geojson --type=building -o info/overture_north.geojson
   ```
3. **地形（Terrain Tiles，terrarium 格式）**：
   ```
   mkdir -p info/dem
   for x in $(seq 3426 3436); do for y in $(seq 1750 1758); do
     curl -s -o info/dem/12_${x}_${y}.png https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/$x/$y.png
   done; done
   ```

然後：

```
pip install osmium pillow numpy
python3 tools/build_tiles.py docs/north 24.67 120.95 25.30 122.01
node tools/pack_tiles.js docs/north   # 壓縮資料檔；不跑也可以，檢視器兩種格式都讀得懂
```

換成別的地區只要改下載範圍和最後那四個數字（南、西、北、東）。
地標是依名稱與座標寫在 `build_tiles.py` 的 `SPECIAL` 裡，造型在 `map.js` 的 `addSpecial`。

## 已知的不足

- 約 88% 的建築高度是推估的（原始資料沒有樓層數）
- 建築是程式生成的造型，不是實景貼圖
- 地形解析度約 35 公尺；橋與高架的高度是估的
- 部分地區建築偏少，那是兩份資料都沒有收錄

## 資料來源與授權

- 地圖資料 © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors，ODbL
- 建築 © [Overture Maps Foundation](https://overturemaps.org)；其中取自 OpenStreetMap 的部分為 ODbL，
  機器辨識的部分來自東亞建築資料集（doi:10.5281/zenodo.8174931，CC BY 4.0）
- 地形：[Terrain Tiles](https://registry.opendata.aws/terrain-tiles)（Mapzen／AWS Open Data），
  各來源的標示見 <https://github.com/tilezen/joerd/blob/master/docs/attribution.md>
- [three.js](https://threejs.org)，MIT

`docs/north` 裡的資料是由上述來源衍生的，再散布時請保留這些標示。

## 災害示警的資料伺服器（Cloudflare Worker）

`tools/worker/disaster.js` 部署在 Cloudflare Workers（名稱 `tt-disaster`，KV 綁定 `KV`，每分鐘的 Cron）：

- 每分鐘抓國家災害防救科技中心「災害示警公開資料平台」的 JSON 摘要，新示警再抓 CAP 詳細內容（遵守對方 3 秒間隔），只留北北基相關的。
- 有 Secret `CWA_KEY`（氣象署開放資料授權碼）時，每 10 分鐘抓自動雨量站。授權碼只放在 Cloudflare 後台，不要寫進程式或倉庫。
- `GET /alerts`、`/districts`（OSM 行政區界，事先放進 KV）、`/rain`，都允許跨網域讀取。
- 政府網站不允許網頁直接跨網域讀取，所以地圖一定要經過這個 Worker。資料僅供參考，以官方發布為準。
