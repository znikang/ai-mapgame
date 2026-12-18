/* 英文版：不改各個功能的程式，而是在畫面上「看到中文就換成英文」。
   語言的決定順序：網址的 ?lang=en / ?lang=zh → 上次按過的選擇 → 瀏覽器語言（不是中文就用英文）。
   三種比對：EXACT（整段文字一模一樣）、RULES（帶數字的句子）、SUBS（程式拼出來的句子片段，只在面板和提示訊息裡替換）。
   地圖上的路名、地名、災害示警與活動的內容來自公開資料，維持中文。 */
(function () {
'use strict';
const qs = new URLSearchParams(location.search).get('lang');
let saved = null;
try { saved = localStorage.getItem('tt_lang'); } catch (e) { /* 無痕模式之類 */ }
const LANG = (qs === 'en' || qs === 'zh') ? qs : (saved === 'en' || saved === 'zh') ? saved : (/^zh/i.test(navigator.language || 'zh') ? 'zh' : 'en');
window.TT_LANG = LANG;
function setLang(l) { try { localStorage.setItem('tt_lang', l); } catch (e) { /* 存不了就只靠網址 */ } const u = new URL(location.href); u.searchParams.set('lang', l); location.href = u.toString(); }
function langButton() {
  const b = document.getElementById('lang');
  if (!b) return;
  b.textContent = LANG === 'en' ? '中文' : 'EN';
  b.title = LANG === 'en' ? '切換成中文' : 'Switch to English';
  b.addEventListener('click', () => setLang(LANG === 'en' ? 'zh' : 'en'));
}
if (LANG !== 'en') { window.TT_TR = (s) => s; document.addEventListener('DOMContentLoaded', langButton); if (document.readyState !== 'loading') langButton(); return; }

const DIR = { 北: 'N', 東北: 'NE', 東: 'E', 東南: 'SE', 南: 'S', 西南: 'SW', 西: 'W', 西北: 'NW' };
const EXACT = Object.assign({"北北基桃實景地圖": "Taipei Metro 3D Map", "切換為夜景": "Night view", "▶": "▶", "選舉模式": "Election", "氣象提示": "Weather", "娛樂地圖": "Events", "101 煙火": "101 Fireworks", "災害示警": "Alerts", "左鍵拖曳：平移　右鍵拖曳：旋轉與俯仰　滾輪：縮放　WASD：平移　Q/E：旋轉　N：日夜切換": "Left-drag: pan　Right-drag: rotate & tilt　Wheel: zoom　WASD: pan　Q/E: rotate　N: day/night", "contributors　建築 ©": "contributors　Buildings ©", "放紅隊": "Drop Red", "放藍隊": "Drop Blue", "清空": "Clear", "小人": "Walker", "偷看位置": "Find him", "跟著他": "Follow", "尚未開始": "Not started", "還沒有人表態": "No one has declared yet", "回到選區": "Back to district", "這一批要講的議題：": "Issue for this batch:", "立場：": "Stance:", "候選人數：": "Candidates:", "2 位": "2", "3 位": "3", "4 位": "4", "（含你自己）": "(including you)", "開始選戰": "Start campaign", "怎麼玩？": "How to play", "助選員 10": "Canvasser 10", "老師 15": "Teacher 15", "牙醫 20": "Dentist 20", "律師 25": "Lawyer 25", "里長 50": "Ward chief 50", "宣傳車 80": "Sound truck 80", "你是橘隊。選議題和立場 → 按一種人 → 點地圖放下去。沒按按鈕時點房子可以傾聽。": "You are Orange. Pick an issue and stance → press a unit type → click the map to drop it. With no button pressed, click a house to listen.", "快轉 ×4": "Fast ×4", "✕": "✕", "雨量": "Rain", "氣溫": "Temp", "空品": "Air", "讀取中…": "Loading…", "過去 1 小時雨量：": "Rain in the past hour:", "氣溫：": "Temperature:", "34°C": "34°C", "AQI：": "AQI:", "良好": "Good", "普通": "Moderate", "敏感族群不健康": "Unhealthy for sensitive groups", "不健康": "Unhealthy", "非常不健康": "Very unhealthy", "危害": "Hazardous", "雨量：每根柱子是一個雨量站，雨越大越高、顏色越深。氣溫：每根細桿是一個氣象站，球的顏色是氣溫。拉近會顯示站名和數值，點柱子看那一站的詳細資料。空品：每根細桿是一個環境部空品測站，球的顏色是 AQI。資料來源：中央氣象署自動雨量站（每 10 分鐘）、自動氣象站（每小時）、環境部空氣品質監測（每小時），僅供參考。": "Rain: each column is a rain gauge; the heavier the rain, the taller and darker it is. Temp: each thin pole is a weather station and the ball colour is the temperature. Zoom in to see station names and values; click a column for that station's details. Air: each thin pole is an air-quality station and the ball colour is the AQI. Sources: Central Weather Administration rain gauges (every 10 min) and weather stations (hourly), Ministry of Environment air-quality monitoring (hourly). For reference only.", "現在": "Now", "今天": "Today", "7 天內": "7 days", "30 天內": "30 days", "資料來源：文化部「藝文活動」開放資料（每天更新）。只有時間、票價說明和購票連結，沒有即時剩餘座位，實際以售票網站為準。點場地看場次；類別全開時點一個＝只看那一類。": "Source: Ministry of Culture arts-events open data (updated daily). Only times, price notes and ticket links are available; there is no live seat availability, so check the ticketing site. Click a venue to see its shows; with all categories on, clicking one shows only that category.", "資料來源：國家災害防救科技中心「災害示警公開資料平台」（每分鐘更新）。僅供參考，一切以官方發布為準。點一則示警可以看說明並移到該區。": "Source: NCDR Disaster Alert Open Data Platform (updated every minute). For reference only; official announcements prevail. Click an alert to read it and fly to the area.", "選舉模式怎麼玩": "How Election mode works", "一場三分鐘：": "A match lasts three minutes:", "第 1 回合": "Round 1", "（1 分鐘）→": "(1 min) →", "第 2 回合": "Round 2", "開票夜": "Election night", "（1 分鐘）。在黃色光牆圍起來的選區裡爭取選票。你是橘隊，其他候選人是電腦。所有隊伍、議題與選民都是虛構的。": "(1 min). Win votes inside the district ringed by the yellow light wall. You are Orange; the other candidates are computer-run. All parties, issues and voters are fictional.", "一、你能做的事": "1. What you can do", "傾聽": "Listen", "：沒按任何按鈕時點一棟房子，會告訴你這戶大約幾人、最在意哪兩個議題、各想要哪種立場。": ": with no button pressed, click a house to learn roughly how many people live there, the two issues they care most about, and the stance they want on each.", "選議題和立場": "Pick an issue and stance", "：議題庫有十二個（交通、房價、綠地、治安、防災、停車、都更、托育、長照、攤販、噪音、單車），每一場抽六個，開始時會告訴你。每個議題各有兩種相反的立場。": ": there are twelve issues (traffic, housing prices, green space, safety, flood defence, parking, urban renewal, childcare, elder care, street vendors, noise, cycling). Six are drawn each match and announced at the start. Every issue has two opposing stances.", "投放": "Deploy", "：按一種人（助選員、老師、牙醫、律師、里長、宣傳車），再點地圖。再按一次同個按鈕可取消。": ": press a unit type (canvasser, teacher, dentist, lawyer, ward chief, sound truck), then click the map. Press the same button again to cancel.", "二、可以放的人": "2. Units you can deploy", "花費": "Cost", "時效": "Lasts", "特性": "Traits", "助選員": "Canvasser", "24 秒": "24 s", "一戶一戶拜票，照你選的議題和立場講。每拜一戶有小額捐款。": "Goes door to door with the issue and stance you picked. Each household visited gives a small donation.", "老師": "Teacher", "也是拜票，但年輕家庭（電梯大樓）特別聽，老社區比較不買帳。學生回家會轉述：拜一戶，": "Also canvasses, but young families (elevator blocks) listen closely while old neighbourhoods are less impressed. Students repeat it at home: visit one household and", "鄰居也聽到": "the neighbours hear it too", "——說謊的話也傳得比較快。": "— which means lies spread faster as well.", "牙醫": "Dentist", "40 秒": "40 s", "待在診所不動，附近的人輪流來看診。你只選議題，立場他": "Stays in the clinic while nearby residents take turns coming in. You only pick the issue; on the stance he", "看人說話": "tells people what they want to hear", "：病人想聽哪邊就講哪邊。好感拉得很快、老人家特別信他，但等於一直在說謊，口碑一傳就容易穿幫。": ": whichever side the patient favours is the side he takes. Favour rises fast and the elderly trust him most, but it is constant lying, so once word gets around he is easily exposed.", "律師": "Lawyer", "20 秒": "20 s", "不拉票。一到場，被嗆的時間先砍一半；在場期間被嗆消得快三倍、一半的穿幫消息壓得下來、新醜聞的懲罰減半。適合被抓包之後放。": "Wins no votes. On arrival your remaining heckling time is cut in half; while present, heckling fades three times faster, half of the exposure news is suppressed and the penalty for a new scandal is halved. Best deployed after you get caught.", "里長": "Ward chief", "顧他所在的那一個「里」：整個里的人慢慢認識你、靠過來。不談政見所以不會說謊。一個里只能放一位。": "Looks after the ward he stands in: everyone there slowly gets to know you and leans your way. He does not talk policy, so he never lies. One per ward.", "宣傳車": "Sound truck", "16 秒": "16 s", "沿著大馬路開，兩旁三十公尺內都聽得到。知名度衝得快，好感只加一點點。": "Drives along main roads and is heard within thirty metres on both sides. Name recognition climbs fast; favour rises only a little.", "時效快到時小人會閃白，到了就收工離開。": "Units flash white when their time is nearly up, then pack up and leave.", "三、選票怎麼來": "3. Where votes come from", "講對才有用": "Say the right thing", "：議題要是這戶在意的，立場要是這戶想要的。立場講反了會扣好感。": ": the issue must be one the household cares about, and the stance the one it wants. The wrong stance loses favour.", "知名度和好感度是兩回事": "Recognition and favour are separate", "：沒聽過你的人，再有好感也只算三成。宣傳車衝知名度，拜票才有好感。": ": people who have never heard of you count only 30% however much they like you. Sound trucks build recognition; canvassing builds favour.", "越熟越難拉": "The better they know you, the harder the gains", "；同一戶拜訪超過三次會反感；沒人經營會慢慢退燒。": "; visiting the same household more than three times annoys them; support that nobody tends slowly cools.", "旗子": "Flags", "：好感明顯領先的那一隊會在屋頂插旗。": ": the team clearly ahead in favour plants a flag on the roof.", "開票": "Counting", "：選區切成許多「里」，贏最多里的當選，同樣多再比總票數。大樓人多票多。": ": the district is divided into wards. Whoever wins the most wards is elected; ties go to total votes. Tower blocks hold more people and more votes.", "天氣": "Weather", "：雨天、雪天投票率下降，老社區受影響比較小。": ": rain and snow lower turnout; old neighbourhoods are affected less.", "四、經費": "4. Funds", "政黨補助：每秒固定進帳，每一隊都一樣。": "Party subsidy: a fixed amount every second, the same for every team.", "小額捐款：每成功拜票一戶。": "Small donations: one for every household successfully canvassed.", "募款：每十秒依支持你的戶數結算，戶數越多每戶的收益越少。": "Fundraising: settled every ten seconds by the number of households supporting you; the more households, the less each one yields.", "五、說謊": "5. Lying", "對不同的人講": "Telling different people", "同一個議題的相反立場": "opposite stances on the same issue", "就是說謊。當下兩邊都開心。": "is lying. For the moment both sides are happy.", "口碑": "Word of mouth", "：每戶會把聽到的說法告訴鄰居，慢慢傳開。": ": every household passes what it heard on to the neighbours, and it slowly spreads.", "穿幫": "Exposure", "：你的兩種說法傳到相鄰的兩戶時就穿幫。穿幫的人家好感歸零、這場再也拉不回來，鄰居跟著掉，而且消息會繼續傳。": ": you are exposed when your two versions reach adjacent households. The household that catches you drops to zero favour and cannot be won back this match; its neighbours fall too, and the news keeps spreading.", "被揭穿的後果": "Consequences of being exposed", "（某個議題第一次穿幫就是一樁醜聞）：①誠信 −12；②上新聞：所有聽過他這個議題說法的人好感打八折，出事那一帶再打折；③": "(the first exposure on an issue is a scandal): ① trust −12; ② it makes the news: everyone who heard him on that issue cuts favour to 80%, and the area where it happened is cut further; ③", "被嗆": "heckled", "：他場上的助選員一陣子吃閉門羹（拜票反而扣分）、宣傳車沒人理、捐款停掉，牌子變灰，名單上顯示「被嗆中」；④抓到他的那戶和鄰居對他大失所望，轉向別的候選人；⑤現場冒出紅色「穿幫！」，抓到騙子又沒有新支持對象的人家會掛": ": for a while his canvassers get doors shut in their faces (canvassing actually loses favour), his sound trucks are ignored, donations stop, his tags turn grey and the list shows “heckled”; ④ the household that caught him and its neighbours are bitterly disappointed and turn to other candidates; ⑤ a red “Busted!” pops up on the spot, and households that caught a liar but have no one new to support fly a", "灰旗": "grey flag", "。": ".", "誠信": "Trust", "（名單上的「信」）：每被揭穿一件新的謊言（某個議題第一次穿幫）就掉 12，同一件事越傳越廣會再慢慢往下磨，可以掉到 0。信不過的候選人，選民會": "(“Trust” on the list): each newly exposed lie (the first exposure on an issue) costs 12, and it keeps wearing down as the same story spreads, all the way to 0. Voters who cannot trust a candidate", "改投別人或乾脆不去投": "switch to someone else or stay home", "——誠信 50 的時候，原本傾向你的票大約有一半會流到對手或變成不投。誠信低，拜票效果和捐款也打折；老實一陣子會慢慢回升，但很慢。": "— at trust 50, about half the votes leaning your way drift to rivals or abstain. Low trust also weakens canvassing and donations; staying honest for a while brings it back, but slowly.", "戳破對手": "Exposing rivals", "：你的助選員先後在兩戶聽到同一個對手講相反的話，就會當場戳破他。電腦也會說謊。": ": when your canvassers hear the same rival say opposite things at two households, they expose him on the spot. The computer lies too.", "面板上的橘色字會提醒你在哪些議題上講過兩種立場。": "Orange text on the panel reminds you which issues you have taken both stances on.", "牌子": "Tags", "：每一批人、每一輛車頭上都有一塊牌子寫著他們在講什麼，底色是隊伍的顏色。面板上也列出你場上每一批講的內容和剩餘時間。對手的牌子同樣看得到，可以留意他在哪裡講了相反的話。": ": every group and every truck carries a tag showing what it is saying, coloured by team. The panel also lists what each of your groups is saying and how long it has left. Rivals' tags are visible too, so you can watch for where they contradict themselves.", "六、回合與開票夜": "6. Rounds and election night", "熱門議題": "Hot issue", "：每一回合有一個熱門議題（議題選項旁標「熱」），這一回合大家特別在意它，講這個議題效果加 60%。第 2 回合會換一個。": ": each round has one hot issue (marked “Hot” beside the issue option). Everyone cares about it more that round, and talking about it is 60% more effective. Round 2 switches to a different one.", "回合結束": "End of round", "：公布期中民調，每一隊再拿 60 補助。": ": a mid-term poll is published and each team gets another 60 in subsidy.", "第 2 回合最後 20 秒是": "The last 20 seconds of round 2 are the", "衝刺": "final sprint", "：所有效果加倍、不再退燒。同時有": ": all effects double and nothing cools off. There is also a", "媒體查核": "media fact-check", "：講過兩種立場的隊伍會被隨機抽查。": ": teams that have taken both stances are checked at random.", "：投票結束後一個里一個里開票，屋頂的旗子換成目前在那個里領先的隊伍。每一隊的票開出來的快慢不同，前面領先的不一定贏。可以按「快轉 ×4」。開完才公布當選。": ": after voting ends, wards are counted one by one, and rooftop flags change to whichever team is currently leading that ward. Each team's votes come in at different speeds, so an early lead may not hold. You can press “Fast ×4”. The winner is announced only when counting ends.", "知道了": "Got it", "搜尋車站或地名，按 Enter 前往": "Search a station or place, press Enter", "畫質": "Quality", "快速鍵 N": "Shortcut: N", "時間": "Time", "讓時間自動前進": "Let time run", "在地圖上打一場虛構選舉": "Run a fictional election on the map", "顯示氣象署雨量站的即時雨量": "Live rainfall, temperature and air quality", "地圖上的音樂、戲劇、舞蹈、展覽、電影活動（文化部公開資料）": "Music, theatre, dance, exhibitions and films on the map (Ministry of Culture open data)", "在台北 101 放一場跨年煙火（會切成夜晚、把鏡頭轉過去）": "Set off New Year fireworks at Taipei 101 (switches to night and turns the camera)", "顯示目前北北基桃的災害示警（國家災害防救科技中心公開資料）": "Active disaster alerts for this area (NCDR open data)", "按下後點地圖放紅隊，再按一次取消": "Press, then click the map to drop Red; press again to cancel", "按下後點地圖放藍隊，再按一次取消": "Press, then click the map to drop Blue; press again to cancel", "直接飛到他附近": "Fly to him", "以畫面中央為選區，重新開始一場": "Start a new match with the screen centre as the district", "一戶一戶拜票": "Door-to-door canvassing", "年輕家庭特別聽，鄰居也會聽到": "Young families listen closely; neighbours hear it too", "待在診所看診，看人說話，拉票快但很容易穿幫": "Stays in the clinic and tells people what they want to hear: fast favour, easily exposed", "被抓包時放：被嗆時間減半、穿幫消息壓下一半": "Use when caught: halves heckling time and suppresses half the exposure news", "顧一整個里，不談政見；一個里只能一位": "Covers a whole ward, no policy talk; one per ward", "沿大馬路衝知名度": "Builds recognition along main roads", "關閉": "Close"}, {
  // 畫質、天氣、時間
  高: 'High', 中: 'Medium', 低: 'Low', 晴: 'Clear', 多雲: 'Cloudy', 陰: 'Overcast', 雨: 'Rain', 霧: 'Fog', 雪: 'Snow', 颱風: 'Typhoon', 下雨: 'Rain',
  切換為白天: 'Day view', 切換為夜景: 'Night view', 停止跟隨: 'Stop following', 跟著小人走: 'Following the walker', 小人就在這附近: 'The walker is right here',
  '單指拖曳：平移　雙指捏合：縮放　雙指扭轉：旋轉　雙指上下滑：俯仰': 'One finger: pan　Pinch: zoom　Twist: rotate　Two-finger slide: tilt',
  紅隊: 'Red', 藍隊: 'Blue', 橘隊: 'Orange', 紫隊: 'Purple', 粉隊: 'Pink', 棕隊: 'Brown',
  // 煙火
  停止煙火: 'Stop fireworks', '101 煙火開始：可以拖曳旋轉、滾輪縮放；再按一次按鈕停止': '101 fireworks started: drag to rotate, wheel to zoom; press the button again to stop',
  // 災害、氣象
  '目前北北基桃沒有有效的災害示警。': 'No active disaster alerts in this area.', 官方說明: 'Official notice', 則: '', 現在的天氣: 'the current weather', 沒有下雨: 'no rain anywhere',
  目前沒有空品資料: 'No air-quality data yet', '空氣品質資料還沒接上（伺服器需要環境部的 api_key）': 'Air-quality data is not connected (the server needs a MOENV api_key)', 目前沒有氣溫資料: 'No temperature data yet',
  // 娛樂地圖
  音樂: 'Music', 戲劇: 'Theatre', 舞蹈: 'Dance', 展覽: 'Exhibitions', 電影: 'Film', 親子: 'Family', 其他: 'Other', 獨立音樂: 'Indie music', 講座: 'Talks', 綜藝: 'Variety', 競賽: 'Contest', 徵選: 'Audition', 演唱會: 'Concert', 研習: 'Workshop',
  現在正在進行: 'On now', '← 回清單': '← Back to list', 售票: 'Ticketed', 免費或未註明: 'Free or not stated', '購票／詳情': 'Tickets / details', 詳情: 'Details', 場: 'shows', 個場地: 'venues',
  '這段時間沒有符合的活動，試試「7 天內」或打開更多類別。': 'No matching events in this period. Try “7 days” or turn on more categories.',
  // 選舉
  交通: 'Traffic', 房價: 'Housing', 綠地: 'Green space', 治安: 'Safety', 防災: 'Flood defence', 停車: 'Parking', 都更: 'Renewal', 托育: 'Childcare', 長照: 'Elder care', 攤販: 'Vendors', 噪音: 'Noise', 單車: 'Cycling',
  拓寬道路: 'Widen roads', 人行優先: 'Pedestrians first', 壓低房價: 'Lower prices', 保住房價: 'Protect prices', 多蓋公園: 'More parks', 多蓋住宅: 'More housing', 多裝監視器: 'More cameras', 保護隱私: 'Protect privacy',
  加高堤防: 'Raise levees', 疏洪還地: 'Room for the river', 多蓋停車場: 'More car parks', 收費管制: 'Paid parking', 加速改建: 'Rebuild faster', 保留老屋: 'Keep old houses', 多設公托: 'Public daycare', 發放津貼: 'Cash allowance',
  社區據點: 'Community centres', 居家補助: 'Home-care subsidy', 開放擺攤: 'Allow stalls', 嚴格管理: 'Strict rules', 嚴格取締: 'Crack down', 彈性處理: 'Be flexible', 多畫車道: 'More bike lanes', 保留車位: 'Keep parking',
  助選員: 'Canvasser', 老師: 'Teacher', 牙醫: 'Dentist', 律師: 'Lawyer', 里長: 'Ward chief', 宣傳車: 'Sound truck',
  '穿幫！': 'Busted!', 熱: 'Hot', 當選: 'Elected', '當選！': 'Elected!', 正常速度: 'Normal speed', 再選一次: 'Play again', 開票中: 'Counting', 開票結果: 'Results', 民調: 'Poll', 危機處理: 'Damage control', 你場上現在沒有人: 'You have no units out',
  '這裡在選區外面（黃色那一圈以內才是選區）': 'This is outside the district (only inside the yellow ring counts)', '這個里已經有你的里長了，換一個里': 'This ward already has your ward chief; pick another ward',
  '投票結束，開票夜開始！': 'Voting is over. Election night begins!', '這附近房子太少，請拉近到市區再開始': 'Too few houses here. Zoom in on a built-up area first',
  '選區：黃色光牆以內，半徑 800 公尺': 'District: inside the yellow light wall, radius 800 m', '最後衝刺！': 'Final sprint!',
  '誠信：說謊被揭穿會下降。信不過的候選人，選民會改投別人或不投': 'Trust: drops when a lie is exposed. Voters switch or stay home if they cannot trust a candidate',
  // 地標（畫在地圖上的牌子）
  國家戲劇院: 'National Theater', 國家音樂廳: 'National Concert Hall', '北門（承恩門）': 'North Gate', '景福門（東門）': 'East Gate', '南門（麗正門）': 'South Gate', '小南門（重熙門）': 'Little South Gate', 自由廣場: 'Liberty Square',
  淡江大橋: 'Danjiang Bridge', 關渡大橋: 'Guandu Bridge', 麥帥二橋: 'MacArthur 2nd Bridge', 中正橋: 'Zhongzheng Bridge', 大直橋: 'Dazhi Bridge', 碧潭吊橋: 'Bitan Suspension Bridge',
  總統府: 'Presidential Office', 艋舺龍山寺: 'Longshan Temple', 故宮博物院: 'National Palace Museum', 臺北表演藝術中心: 'Taipei Performing Arts Center', 國立臺灣博物館: 'National Taiwan Museum', 西門紅樓: 'The Red House',
  臺北南山廣場: 'Taipei Nan Shan Plaza', 行天宮: 'Xingtian Temple', 臺北小巨蛋: 'Taipei Arena', 臺北流行音樂中心: 'Taipei Music Center', 新北市政府: 'New Taipei City Hall', 臺北市立美術館: 'Taipei Fine Arts Museum', 淡水紅毛城: 'Fort San Domingo',
  大龍峒保安宮: 'Bao-an Temple', 臺北孔廟: 'Confucius Temple', 司法大廈: 'Judicial Yuan', 臺北賓館: 'Taipei Guest House', 臺北清真寺: 'Taipei Grand Mosque', 監察院: 'Control Yuan', 臺北市政府: 'Taipei City Hall', 中山堂: 'Zhongshan Hall',
  臺大醫院舊館: 'NTU Hospital (old building)', '臺北郵局（北門）': 'Taipei Post Office', 新莊體育館: 'Xinzhuang Gymnasium', 臺北市立天文科學教育館: 'Taipei Astronomical Museum',
  佛光山佛陀紀念館: 'Fo Guang Shan Buddha Museum', 玉山主峰: 'Yushan Main Peak', '天峰塔': "Tianfeng Pagoda", '天祥祥德寺': "Xiangde Temple (Tianxiang)", '花蓮港天宮': "Hualien Gangtian Temple", '都蘭新東糖廠': "Dulan Sugar Factory", '卑南遺址月形石柱': "Beinan Moon-shaped Stone Pillar", '鐵花村音樂聚落': "Tiehua Music Village", '臺東海濱公園地標': "Taitung Seaside Park Landmark", '烏石港遊客中心': "Wushi Harbor Visitor Center", '東河橋': "Donghe Bridge", '東大門夜市': "Dongdamen Night Market", '石梯坪': "Shitiping", 白沙岬燈塔: 'Baishajia Lighthouse', 大甲鎮瀾宮: 'Dajia Jenn Lann Temple', KEELUNG地標: 'KEELUNG Sign', 北投地熱谷: 'Beitou Thermal Valley', 昇平戲院: 'Shengping Theater', 菁桐車站: 'Jingtong Station', 草山行館: 'Grass Mountain Chateau', 臺北市長官邸: "Taipei Mayor's Residence Art Salon", 艋舺清水巖: 'Mengjia Qingshui Temple', 花博爭豔館: 'Expo Dome', 北投普濟寺: 'Beitou Puji Temple', 石門水庫大壩: 'Shimen Dam', 朱銘美術館: 'Juming Museum', 三峽祖師廟: 'Sanxia Zushi Temple', 三貂角燈塔: 'Sandiaojiao Lighthouse', 兒童新樂園摩天輪: "Taipei Children's Amusement Park Ferris Wheel", 北投圖書館: 'Beitou Public Library', 北投溫泉博物館: 'Beitou Hot Spring Museum', 十三行博物館: 'Shihsanhang Museum of Archaeology', 台北二二八紀念館: 'Taipei 228 Memorial Museum', 國民革命忠烈祠: "National Revolutionary Martyrs' Shrine", 基隆大觀音像: 'Keelung Guanyin Statue', 士林官邸: 'Shilin Official Residence', 大溪橋: 'Daxi Bridge', 天母棒球場: 'Tianmu Baseball Stadium', 奠濟宮: 'Dianji Temple', 富貴角燈塔: 'Fuguijiao Lighthouse', 情人橋: "Tamsui Lover's Bridge", 指南宮: 'Zhinan Temple', 松山文創園區: 'Songshan Cultural and Creative Park', 林本源園邸: 'Lin Family Mansion and Garden', 淡水小白宮: 'Little White House (Tamsui)', 淡水禮拜堂: 'Tamsui Presbyterian Church', 牛津學堂: 'Oxford College', 野柳女王頭: "Queen's Head (Yehliu)", 霞海城隍廟: 'Xiahai City God Temple', 鼻頭角燈塔: 'Bitoujiao Lighthouse', 億載金城: 'Eternal Golden Castle', 兌悅門: 'Duiyue Gate', '勝利星村 成功區': 'Victory Star Village (Chenggong)', 勝利星村: 'Victory Star Village', 北極亭玄天上帝: 'Xuantian Shangdi Statue', 北港朝天宮: 'Beigang Chaotian Temple', 北門驛: 'Beimen Station', 原臺南地方法院: 'Former Tainan District Court', 大東文化藝術中心: 'Dadong Arts Center', 大港橋: 'Great Harbor Bridge', 恆春古城南門: 'Hengchun Old City South Gate', 恆春古城東門: 'Hengchun Old City East Gate', 恆春古城西門: 'Hengchun Old City West Gate', 水晶教堂: 'Crystal Church', 祀典大天后宮: 'Grand Matsu Temple', 臺南車站: 'Tainan Station', 臺灣府城大南門: 'Tainan Great South Gate', 臺灣府城大東門: 'Tainan Great East Gate', 高跟鞋教堂: 'High-Heel Wedding Church', '高雄流行音樂中心 海音館': 'Kaohsiung Music Center – Ocean Hall', '高雄流行音樂中心 珊瑚礁群': 'Kaohsiung Music Center – Coral Reef Halls', 鳳山縣舊城北門: 'Fengshan Old City North Gate', 鳳山縣舊城南門: 'Fengshan Old City South Gate', 鳳山縣舊城東門: 'Fengshan Old City East Gate', 鵬灣跨海大橋: 'Dapeng Bay Bridge', 臺南市美術館一館: 'Tainan Art Museum Building 1', 美濃東門樓: 'Meinong East Gate', '北回歸線標誌（瑞穗）': 'Tropic of Cancer Marker (Ruisui)', 七星潭石雕: 'Qixingtan Stone Sculptures', 幾米廣場: 'Jimmy Square', 多良車站: 'Duoliang Station', 花蓮鐵道文化園區: 'Hualien Railway Culture Park', 小野柳: 'Xiaoyeliu', 高雄市立圖書館總館: 'Kaohsiung Main Public Library', 新竹州廳: 'Former Hsinchu Prefectural Hall', 臺中刑務所演武場: 'Taichung Prison Martial Arts Hall', 新竹少年刑務所演武場: 'Hsinchu Juvenile Prison Martial Arts Hall', 勤美誠品綠園道: 'Parklane by CMP', 武嶺: 'Wuling Pass (3,275 m)', 拉魯島: 'Lalu Island', 新竹市玻璃工藝博物館: 'Hsinchu City Glass Museum', 南瑤宮: 'Changhua Nanyao Temple', 德記洋行: 'Tait & Co. Merchant House', 安平樹屋: 'Anping Tree House', 船帆石: 'Sail Rock', 花瓶岩: 'Vase Rock', 羅東文化工場: 'Luodong Cultural Working House', 羅東林業文化園區貯木池: 'Luodong Forestry Culture Park Log Pond', 花蓮文化創意產業園區: 'Hualien Cultural and Creative Industries Park', 宜蘭酒廠: 'Yilan Distillery', '北回歸線標誌（靜浦）': 'Tropic of Cancer Marker (Jingpu)', 礁溪協天廟: 'Jiaoxi Xietian Temple', 長虹橋: 'Changhong Bridge', 鳳林菸樓: 'Fenglin Tobacco Barns', 春秋御閣: 'Spring and Autumn Pavilions', 七股鹽山: 'Qigu Salt Mountain', 高雄車站: 'Kaohsiung Main Station', 龍騰斷橋: 'Longteng Broken Bridge', 集集車站: 'Jiji Station', 勝興車站: 'Shengxing Station', 玄奘寺: 'Xuanzang Temple', 紙教堂: 'Paper Dome', 臺中洲際棒球場: 'Taichung Intercontinental Baseball Stadium', 圓滿戶外劇場: 'Taichung Fulfillment Amphitheater', 向山遊客中心: 'Xiangshan Visitor Center', 臺中孔廟: 'Taichung Confucius Temple', 故宮南院: 'National Palace Museum Southern Branch', 嘉義車站: 'Chiayi Station', 澄清湖中興塔: 'Zhongxing Pagoda (Chengcing Lake)', 射日塔: 'Chiayi Sun Shooting Tower', 旗後燈塔: 'Cihou Lighthouse', 高雄港旅運中心: 'Kaohsiung Port Cruise Terminal', 三仙台: 'Sanxiantai Arch Bridge', 太魯閣牌樓: 'Taroko Archway', 蘭陽博物館: 'Lanyang Museum', 南方澳跨港大橋: "Nanfang'ao Bridge", 花蓮靜思堂: 'Hualien Jing Si Hall', 冬山車站: 'Dongshan Station', 南方澳南天宮: "Nanfang'ao Nantian Temple", 綠島燈塔: 'Green Island Lighthouse', 長春祠: 'Eternal Spring Shrine', 丟丟噹森林: 'Diudiudang Forest', 宜蘭設治紀念館: 'Yilan Memorial Hall of Founding', 吉安慶修院: 'Ji\'an Qingxiu Temple', 臺東天后宮: 'Taitung Tianhou Temple', 傳藝中心文昌祠: 'Wenchang Shrine (National Center for Traditional Arts)', 鹿野高台熱氣球: 'Luye Highland Hot-Air Balloons', 花蓮將軍府: "Hualien General's Mansion", 松園別館: 'Pine Garden', 花蓮港紅燈塔: 'Hualien Port Red Lighthouse', 金城武樹: 'Takeshi Kaneshiro Tree', 林百貨: 'Hayashi Department Store', 臺南孔子廟: 'Tainan Confucius Temple', 打狗英國領事館: 'Former British Consulate at Takao', 彰化扇形車庫: 'Changhua Roundhouse', 臺中驛: 'Old Taichung Station', 竹塹城迎曦門: 'Yingxi Gate (Hsinchu East Gate)', 鹿港龍山寺: 'Lukang Longshan Temple', 鹿港天后宮: 'Lukang Tianhou Temple', 新竹車站: 'Hsinchu Station', 臺中州廳: 'Taichung Prefectural Hall', 八卦山大佛: 'Baguashan Great Buddha', 日月潭文武廟: 'Wen Wu Temple', 路思義教堂: 'Luce Memorial Chapel', 臺中公園湖心亭: 'Taichung Park Lake Pavilion', 慈恩塔: "Ci'en Pagoda", 中台禪寺: 'Chung Tai Chan Monastery', 衛武營國家藝術文化中心: 'Weiwuying National Kaohsiung Center for the Arts', 龍虎塔: 'Dragon and Tiger Pagodas', 奇美博物館: 'Chimei Museum', 安平古堡: 'Anping Fort', 國立臺灣文學館: 'National Museum of Taiwan Literature', 鵝鑾鼻燈塔: 'Eluanbi Lighthouse', 高雄之眼摩天輪: 'Kaohsiung Eye Ferris Wheel', 桃園機場第一航廈: 'Taoyuan Airport T1', 桃園機場第二航廈: 'Taoyuan Airport T2', 桃園巨蛋: 'Taoyuan Arena', 高鐵桃園站: 'HSR Taoyuan Station', 樂天桃園棒球場: 'Rakuten Taoyuan Baseball Stadium', 陶朱隱園: 'Agora Garden', 臺中國家歌劇院: 'National Taichung Theater', '高雄 85 大樓': '85 Sky Tower', 赤崁樓: 'Chihkan Tower', 花蓮車站: 'Hualien Station', 北區: 'North', 中區: 'Central', 南區: 'South', 東區: 'East', 竹苗中彰投實景地圖: 'Central Taiwan 3D Map', 雲嘉南高屏實景地圖: 'Southern Taiwan 3D Map', 宜花東實景地圖: 'Eastern Taiwan 3D Map', 北北基桃實景地圖: 'Northern Taiwan 3D Map', '切換地圖分區（會重新載入）': 'Switch map region (reloads the page)', 臺北田徑場: 'Taipei Stadium', 新莊棒球場: 'Xinzhuang Baseball Stadium', 臺大總圖書館: 'NTU Main Library', 松山機場航廈: 'Songshan Airport Terminal',
});
const E = (s) => (Object.prototype.hasOwnProperty.call(EXACT, s) ? EXACT[s] : s);
const dir = (d) => DIR[d] || d;
// 帶數字或變動內容的句子
const RULES = [
  [/^(v\d+)　地圖資料 ©$/, (m) => m[1] + '　Map data ©'],
  [/^紅 (\d+) 人 (\d+) 屋　藍 (\d+) 人 (\d+) 屋$/, (m) => 'Red ' + m[1] + ' units ' + m[2] + ' houses　Blue ' + m[3] + ' units ' + m[4] + ' houses'],
  [/^(紅隊|藍隊)獲勝！還剩 (\d+) 人$/, (m) => E(m[1]) + ' wins with ' + m[2] + ' left!'],
  [/^畫質：(.+)$/, (m) => 'Quality: ' + E(m[1])],
  [/^天氣：(.+)$/, (m) => 'Weather: ' + E(m[1])],
  [/^FPS (\d+)　區塊 (\d+)　海拔 (-?\d+) 公尺　(.*)$/, (m) => 'FPS ' + m[1] + '　tiles ' + m[2] + '　elev ' + m[3] + ' m　' + m[4]],
  [/^小人在(.+?)方 ([\d.]+) (公里|公尺)$/, (m) => 'Walker: ' + m[2] + (m[3] === '公里' ? ' km ' : ' m ') + dir(m[1])],
  [/^經費 (\d+)$/, (m) => 'Funds ' + m[1]],
  [/^(助選員|老師|牙醫|律師|里長|宣傳車) (\d+)$/, (m) => E(m[1]) + ' ' + m[2]],
  [/^平台最後更新 (.*)　全台有效示警 (\d+) 則，.+相關 $/, (m) => 'Platform updated ' + m[1] + '　' + m[2] + ' active alerts nationwide; in this area: '],
  [/^目前.+沒有有效的災害示警。$/, () => 'No active disaster alerts in this area.'],
  [/^ ?場（(.+)）$/, (m) => ' shows (' + E(m[1]) + ')'],
];
// 程式一段一段拼出來的句子：只在面板、提示訊息裡替換（由長到短）
const SUBS = [
  ['你在選區外面，選區在', 'You are outside the district; it lies to the '], ['你在「', 'You have taken both stances on “'], ['」上講過兩種立場，兩種說法碰頭就會穿幫', '”; if the two versions meet you will be exposed'],
  ['」說謊被揭穿！誠信 −', '”! Trust −'], ['在「', ' was caught lying on “'], ['，上了新聞，場上的人被嗆 ', ', it made the news, and units are heckled for '],
  ['第 1 回合結束　民調 ', 'Round 1 over　Poll: '], ['　｜　第 2 回合熱門議題：「', '　|　Round 2 hot issue: “'], ['　｜　第 1 回合熱門議題：「', '　|　Round 1 hot issue: “'], ['。這一場的議題：', '. Issues this match: '],
  ['熱門議題：', 'Hot issue: '], ['開票夜　', 'Election night　'], ['開票率 ', 'Counted '], ['（你）', ' (you)'], ['・領先 ', ' · leading '], ['贏得的里：', 'Wards won: '], ['總票數：', 'Total votes: '],
  ['：看人說話', ': says what they want to hear'], ['（場上沒人）', '(no units out)'], ['被嗆中 ', 'Heckled '], ['（知道你說謊）', ' (knows you lied)'], ['（聽過你說', ' (heard you say '], ['：想要', ': wants '], ['　好感 ', '　favour '],
  ['地圖已換成', 'The map now shows '], ['時間已對到現在，雲和雨照風向飄', 'Time is set to now; clouds and rain drift with the wind'], ['，雨只下在雷達有回波的地方', '; rain falls only where the radar shows echoes'],
  ['雷達顯示 ', 'radar shows '], ['% 的範圍有雨', '% of the area with rain'], [' 站回報下雨', ' stations report rain'], [' 站有霧或能見度低', ' stations with fog or low visibility'], ['。雷達 ', '. Radar '], ['、測站 ', ', stations '],
  ['過去 1 小時最大：', 'Max in the past hour: '], ['過去 1 小時這一區都', 'Past hour: '], ['平均 AQI ', 'Average AQI '], ['　最差 ', '　worst '], ['最好 ', 'best '], ['臺北站 ', 'Taipei station '], ['臺中站 ', 'Taichung station '], ['高雄站 ', 'Kaohsiung station '], ['花蓮站 ', 'Hualien station '],
  [' 空品測站　AQI ', ' air station　AQI '], ['　指標污染物 ', '　main pollutant '], ['　臭氧 ', '　ozone '], [' 氣象站　', ' weather station　'], [' 雨量站　過去 1 小時 ', ' rain gauge　past hour '], [' mm　今日累積 ', ' mm　today '], [' mm　24 小時 ', ' mm　24 h '],
  ['　濕度 ', '　humidity '], [' 濕度 ', ' humidity '], ['　今日 ', '　today '], ['　最高 ', '　high '], ['　最低 ', '　low '], ['　平均 ', '　avg '], [' 平均 ', ' avg '], ['平均 ', 'avg '], ['（全台共 ', ' (nationwide '], [' 處）', ' areas)'], [' 等 ', ' and others, '],
  ['暫時連不上資料來源（', 'Cannot reach the data source for now ('], ['最近：', 'Next: '], [' 個場地、', ' venues, '],
];
// 規則都套完之後才換的標點與短詞
const SUBS2 = [['臺北', 'Taipei'], ['臺中', 'Taichung'], ['高雄', 'Kaohsiung'], ['花蓮', 'Hualien'], ['細懸浮微粒', 'PM2.5'], ['懸浮微粒', 'PM10'], ['臭氧八小時', 'ozone (8 h)'], ['臭氧', 'ozone'], ['「', '“'], ['」', '”'], ['（', ' ('], ['）', ')'], ['、', ', '], ['　｜　', '　|　']];
const SUB_RULES = [
  [/選區 (\d+) 戶，(\d+) 位候選人/g, 'District: $1 households, $2 candidates'], [/共 (\d+) 個里/g, '$1 wards in all'], [/第 (\d+) 回合/g, 'Round $1'], [/第 (\d+) 里/g, 'Ward $1'], [/確定 (\d+) 里/g, 'won $1 wards'],
  [/已被抓到 (\d+) 戶/g, 'caught by $1 households'], [/剩 (\d+) 秒/g, '$1 s left'], [/約 (\d+) 人/g, 'about $1 people'], [/(\d+) 秒/g, '$1 s'], [/(\d+) 票/g, '$1 votes'], [/(\d+) 公尺/g, '$1 m'], [/([\d.]+) 公里/g, '$1 km'],
  [/雨量站 (\d+) 站，觀測時間 /g, 'Rain gauges: $1, observed '], [/氣象站 (\d+) 站，觀測時間 /g, 'Weather stations: $1, observed '], [/空品測站 (\d+) 站，發布時間 /g, 'Air stations: $1, published '],
  [/晴 (\d+) 站、多雲 (\d+) 站、陰 (\d+) 站/g, 'clear $1, cloudy $2, overcast $3 stations'], [/　(晴|多雲|陰|雨|霧)　/g, (a, w) => '　' + EXACT[w] + '　'], [/共 (\d+) 場，最近 /g, '$1 shows, next '], [/（(\d+) 場）/g, ' ($1 shows)'], [/ (\d+) 場/g, ' $1 shows'], [/ (\d+) 處/g, ' $1 areas'],
  [/(東北|東南|西南|西北|北|東|南|西)風/g, (a, d) => dir(d) + ' wind'], [/(東北|東南|西南|西北|北|東|南|西)方/g, (a, d) => dir(d)], [/信 (\d)/g, 'Trust $1'], [/旗 (\d)/g, 'Flags $1'], [/人 (\d)/g, 'Units $1'], [/ 車 (\d)/g, ' Trucks $1'], [/經費 (\d)/g, 'Funds $1'], [/ 里/g, ' wards'],
];
const WORDS = ['交通', '房價', '綠地', '治安', '防災', '停車', '都更', '托育', '長照', '攤販', '噪音', '單車', '拓寬道路', '人行優先', '壓低房價', '保住房價', '多蓋公園', '多蓋住宅', '多裝監視器', '保護隱私', '加高堤防', '疏洪還地', '多蓋停車場', '收費管制', '加速改建', '保留老屋', '多設公托', '發放津貼', '社區據點', '居家補助', '開放擺攤', '嚴格管理', '嚴格取締', '彈性處理', '多畫車道', '保留車位',
  '橘隊', '紫隊', '粉隊', '棕隊', '助選員', '宣傳車', '老師', '牙醫', '律師', '里長', '多雲', '下雨', '當選', '民調', '今天', '現在', '7 天內', '30 天內'].sort((a, b) => b.length - a.length);
const ZH = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;
const cache = new Map();
// loose：在面板裡，可以做片段替換；否則只做整段比對（公開資料的內容不會被改到）
function tr(s, loose) {
  if (!s || !ZH.test(s)) return s;
  const key = (loose ? '1' : '0') + s;
  if (cache.has(key)) return cache.get(key);
  const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], core = s.trim();
  let out = null;
  if (Object.prototype.hasOwnProperty.call(EXACT, core)) out = lead + EXACT[core] + tail;
  else if (Object.prototype.hasOwnProperty.call(EXACT, s)) out = EXACT[s];
  if (out == null) for (const [re, f] of RULES) { const m = core.match(re) || s.match(re); if (m) { out = (m.input === core ? lead : '') + f(m) + (m.input === core ? tail : ''); break; } }
  if (out == null && loose) {
    out = s;
    for (const [a, b] of SUBS) if (out.includes(a)) out = out.split(a).join(b);
    for (const [re, b] of SUB_RULES) out = out.replace(re, b);
    for (const [a, b] of SUBS2) if (out.includes(a)) out = out.split(a).join(b);
    for (const w of WORDS) if (out.includes(w)) out = out.split(w).join(EXACT[w] || w);
  }
  if (out == null) out = s;
  if (cache.size > 4000) cache.clear();
  cache.set(key, out);
  return out;
}
window.TT_TR = (s) => tr(s, false);
const LOOSE = '#wx,#disMeta,#funMeta,#funCats,#elec,#elecCount,#elecResult,#toast,#walk,#army,#stat,#fun .seg';
const isLoose = (n) => { const el = n.nodeType === 1 ? n : n.parentElement; return !!(el && el.closest && el.closest(LOOSE)); };
function fixText(n) { const v = n.nodeValue, t = tr(v, isLoose(n)); if (t !== v) n.nodeValue = t; }
function fixEl(el) {
  for (const a of ['title', 'placeholder']) { const v = el.getAttribute && el.getAttribute(a); if (v) { const t = tr(v, false); if (t !== v) el.setAttribute(a, t); } }
}
function walk(root) {
  if (root.nodeType === 3) { fixText(root); return; }
  if (root.nodeType !== 1 || root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
  fixEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) { if (n.nodeType === 3) fixText(n); else fixEl(n); }
}
// 畫在畫布上的字（地圖上的牌子）：整段、或用「：」「｜」隔開的每一段，有對照的才換
function trCanvas(s) {
  if (typeof s !== 'string' || !ZH.test(s)) return s;
  if (Object.prototype.hasOwnProperty.call(EXACT, s)) return EXACT[s];
  const m = s.match(/^(.*) (\d+) 場$/);
  if (m) return m[1] + ' ×' + m[2];
  if (/[：｜]/.test(s)) return s.split(/([：｜])/).map((p) => (p === '：' ? ': ' : p === '｜' ? ' | ' : E(p.trim()))).join('');
  return s;
}
const CP = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
if (CP) for (const fn of ['fillText', 'strokeText', 'measureText']) { const orig = CP[fn]; CP[fn] = function (t, ...rest) { return orig.call(this, trCanvas(t), ...rest); }; }

function start() {
  document.documentElement.lang = 'en';
  document.title = tr(document.title, false);
  langButton();
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') fixText(m.target);
      else if (m.type === 'attributes') fixEl(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder'] });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
