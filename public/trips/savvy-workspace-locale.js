(() => {
  const select = document.querySelector('#workspace-language');
  const key = 'savvy.workspace.locale';
  const roots = ['title', '.skip', '.appbar', '#workspace', '.shellfoot', '.waitlist-dialog'].map(selector => document.querySelector(selector));
  const copy = new Map(`
指南與支援|Guides and support
創作者地圖|Creator map
無業配創作者地圖 →|Ad-free creator map →
旅行攻略|Travel guides
城市貼文|City posts
收藏整理|Saving places
捷運美食|Metro food
圖鑑檢視|Atlas views
城市|Cities
Savvy 美食地圖收藏 App｜把想去的地方存成地圖|Savvy saved-place app — Keep food and travel finds on your map
Savvy 美食地圖收藏 App|Savvy saved-place app
捷運美食地圖|Metro food map
這座城市目前沒有捷運美食攻略。|There are no metro food guides for this city yet.
查看全部捷運美食攻略 →|Browse all metro food guides →
查看全部上海地鐵美食攻略 →|Browse all Shanghai metro food guides →
隱私|Privacy
支援|Support
攻略與原文|Guides & original posts
攻略索引|Guide index
原文索引|Posts index
Threads 原文 ↗|Original on Threads ↗
跳到內容|Skip to content
Savvy 首頁|Savvy home
主導覽|Main navigation
選單|Menu
深色模式|Dark mode
日夜|Theme
語言|Language
Savvy 社群|Savvy on social media
小紅書|RedNote
加入測試名單|Get early access
把想去的地方，排進下一趟行程。|Turn places you save into places you go.
滑到一家想吃的店？把貼文連結分享給 Savvy，確認是哪一家，再存到自己的地圖。免費版可保存 50 個地點且 AI 地點擷取免費開放，Pro 版無上限。|Found somewhere you want to eat? Share the post with Savvy, confirm the spot, and save it to your map. Free keeps 50 saved places with free AI place extraction; Pro unlocks unlimited places.
查看公開 iOS TestFlight 連結|Open public iOS TestFlight link
2026 美食地圖 App 比較|2026 food-map app comparison
App 介面示意|App preview
Savvy 收藏清單：把美食與旅行地點集中收藏。|Savvy Saved: collect your food and travel finds in one place.
Savvy Pocket City 地圖：在台北城市地圖上探索收藏的地點。|Savvy Pocket City map: explore saved places on a city map of Taipei.
探索|Explore
我的行程|My Trip
收藏|Collection
遊記|Journey
加入 Savvy 測試名單|Savvy early access
開放試用時，我們會寄信給你，附上加入方式。|We’ll email you how to join when the beta opens.
本機預覽，Email 不會送出。|Local preview. Your email will not be sent.
已完成試填，Email 沒有送出。|Preview complete. Your email was not sent.
關閉|Close
目的地|Destination
天數|Days
相關攻略|Related guides
行程地點|Trip stops
行程封面|Trip covers
最新消息與活動|Latest news and events
最新消息快捷連結|Latest news quick links
台北咖啡節 10 家必喝|Taipei Coffee Festival: 10 Must-Try Cafes
12 月台北 6 大特展|6 Must-See Taipei Exhibitions (Dec 2026)
12 月台北 6 大話題特展 早鳥預售先買起來|6 Must-See Taipei Exhibitions (Dec 2026)
莫內到馬諦斯、藥師少女、膽大黨海外首展、排球少年與幾米沉浸展，板南線一線逛完。|Monet to Matisse, Apothecary Diaries, DAN DA DAN, Haikyu!! & Jimmy Liao along the MRT Blue Line.
本月強檔|December spotlight
2026.12.12 起|From Dec 12, 2026
冬季特展|Winter exhibitions
主要展館|Venues
台北 4 館|4 Taipei venues
精選檔期|Exhibitions
檔|shows
看攻略 ↗|Read guide ↗
12 月台北 6 大特展 →|Taipei Dec Exhibitions →
台北咖啡節 10 家必喝先存起來|Taipei Coffee Festival: 10 Must-Try Cafes
圓山花博 60+ 精品品牌齊聚，13 家海外名店首度來台，出發前先存好必喝清單。|60+ specialty coffee brands at Taipei Expo Park, including 13 overseas roasters debuting in Taiwan.
活動類型|Category
最新活動|Featured event
活動地點|Venue
圓山花博|Taipei Expo Park
精選名單|Curated picks
家|cafes
立即前往|Action
查看 Top 10 ↗|View Top 10 ↗
台北咖啡節 Top 10 →|Taipei Coffee Festival Top 10 →
全部城市貼文 →|All city posts →
海外旅行攻略 →|Travel guides →
海外攻略|Travel guides
日韓歐澳|Overseas
海外自由行路線與訂票指南|Overseas Travel Routes & Ticket Guides
釜山膠囊列車、福岡機場直達交通與巴黎鐵塔選票，出發前一次看懂。|Busan Capsule Train, Fukuoka Airport transit, and Paris Eiffel Tower ticket picks in one place.
攻略主題|Topic
自由行路線|DIY itineraries
涵蓋地區|Regions
最新更新|Updated
閱讀攻略 ↗|Read guides ↗
城市地圖|City map
上海地鐵|Shanghai Metro
上海地鐵美食地圖上線|Shanghai Metro Food Map Live
本幫菜、武康路散步與地鐵沿線站點美食攻略，照站點直接收藏。|Benbang classics, Wukang Road walks, and station-by-station Shanghai Metro food stops.
地圖類型|Map type
城市美食|City food
收錄城市|City
站點導覽|Coverage
地鐵沿線|Along Metro lines
探索地圖 ↗|Explore map ↗
城市與攻略總覽|City and guide hubs
核心攻略入口|Core guide hubs
本週必看與捷運美食入口|Weekly picks and metro food maps
本週必看|Weekly picks
全部攻略 →|All guides →
咖啡活動|Coffee event
傳統早餐|Traditional breakfast
必比登|Bib Gourmand
釜山|Busan
福岡|Fukuoka
巴黎|Paris
親子特展|Family & events
散步路線|City walks
台北咖啡節 10 家必喝 先存起來|Taipei Coffee Festival: 10 Must-Try Cafes
台北傳統早餐攻略｜阜杭豆漿到廟口|Taipei Traditional Breakfast: Soy Milk & Danbing
台北傳統早餐攻略|Taipei Traditional Breakfast Guide
上海必比登美食｜本幫菜與生煎排法|Shanghai Bib Gourmand: Benbang & Shengjian
上海必比登美食攻略|Shanghai Bib Gourmand Food Guide
釜山海雲台膠囊列車與海岸列車選票|Busan Haeundae: Sky Capsule vs. Beach Train
捷運美食地圖快捷入口|Metro food map quick links
台北捷運|Taipei Metro
Savvy 簡介與站內規模|About Savvy and library stats
存下 IG、Threads 與小紅書美食貼文並核對分店；免登入即可在瀏覽器試排行程，免費版可存 50 處地點且 AI 擷取免費不鎖 Pro。|Save IG, Threads & RedNote food links with branch checks; plan in the browser with no login, and save up to 50 places free with free AI extraction.
全站收錄規模|Site library scale
捷運站美食|Metro stations
整理指南|Saving guides
探索城市貼文與攻略|Explore city posts and guides
探索城市靈感|Explore city finds
搜尋全站貼文、特展、餐廳或捷運站|Search all posts, exhibitions, food, or stations
搜尋全站攻略、咖啡、莫內、龍山寺、釜山…|Search guides, coffee, Monet, Longshan, Busan…
探索分類篩選|Filter explore picks
最新精選|Featured
特展活動|Exhibitions
美食清單|Food lists
12 月台北 6 大話題特展攻略|6 Must-See Taipei Exhibitions (Dec 2026)
莫內、藥師少女、膽大黨、排球少年與幾米，板南線一線逛完。|Monet, Apothecary Diaries, DAN DA DAN, Haikyu!! & Jimmy Liao along the MRT Blue Line.
圓山花博 60+ 精品品牌齊聚，13 家海外名店首度來台。|60+ specialty coffee brands at Taipei Expo Park, including 13 overseas roasters.
6 家代表性台式早午餐，附捷運出口與實際收攤時間。|6 iconic Taiwanese breakfast spots with MRT exits and real closing times.
地鐵 1、2、8、10 號線 6 家必比登與經典小館錯峰路線。|6 Bib Gourmand & classic eateries along Shanghai Metro lines 1, 2, 8 & 10.
上海散步街道＋上海迪士尼攻略|Shanghai Street Walks & Disneyland Guide
地鐵 11 號線串聯武康路、安福路與迪士尼一日動線。|Connect Wukang Road, Anfu Road, and Shanghai Disney along Metro Line 11.
上海本幫菜推薦 7 家｜蘭心到小紹興|7 Classic Shanghai Benbang Restaurants
進賢路老牌小館到經典本幫名店，招牌菜與地圖一次收。|From Jinxian Road staples to Benbang classics, with signature dishes and map pins.
尾浦搭膠囊、青沙浦轉海岸列車，獨旅與雙人票一次比。|Mipo Sky Capsule vs. Cheongsapo Beach Train compared for solo and pair trips.
福岡機場到博多直達巴士與地鐵攻略|Fukuoka Airport to Hakata: Bus vs. Subway
國際線入境搭直達巴士省搬行李，或轉國內線 5 分鐘進博多。|Direct airport bus with luggage vs. 5-minute subway ride from domestic terminal.
台灣｜牛肉麵必吃榜 10 家|Taiwan Top 10 Beef Noodle Shops
紅燒、清燉與台北排隊名店一次整理，出門直接照單吃。|Braised, clear-broth, and cult-favorite Taipei beef noodle bowls in one list.
巴黎艾菲爾鐵塔門票二樓與登頂選票|Paris Eiffel Tower Tickets: 2nd Floor vs. Summit
二樓、登頂、樓梯與電梯票差，出發前避開現場排隊。|Compare 2nd floor, summit, stairs, and lift tickets before you go.
木柵動物園企鵝遊行半日路線|Taipei Zoo Penguin Walk Half-Day Route
搭文湖線看企鵝散步與園區動線安排，週末半日就能走完。|Easy half-day Brown Line route for the penguin walk and zoo highlights.
台北｜火鍋必吃榜 10 家|Taipei Top 10 Hot Pot Picks
冬季聚餐、麻辣鍋與在地必收人氣名店清單。|Winter gatherings, spicy mala broths, and local favorite hot pot spots.
台灣｜滷肉飯必吃榜 10 家|Taiwan Top 10 Braised Pork Rice
黃記、一甲子、今大與北中南必比登滷肉飯名店一次收齊。|10 beloved luroufan spots from Taipei’s Huang Ji & Yijiazi to Bib Gourmand picks down south.
釜山 · 海雲台|Busan · Haeundae
尾浦 ── 青沙浦 ── 松亭|Mipo — Cheongsapo — Songjeong
膠囊列車 · 海岸列車|Sky Capsule · Beach Train
福岡 · 博多|Fukuoka · Hakata
國際線航廈 ── 博多站|Intl Terminal — Hakata Station
直達巴士 · 地鐵空港線|Direct Bus · Airport Subway
巴黎 · 戰神廣場|Paris · Champ de Mars
二樓觀景台 ── 頂樓登頂|2nd Floor — Summit
電梯票 · 樓梯票比較|Lift vs. Stairs Tickets
台北 · 木柵動物園|Taipei · Muzha Zoo
文湖線動物園站 ── 企鵝館|Taipei Zoo MRT — Penguin House
週末半日路線 · 遊行時刻|Half-Day Route · Walk Times
閱讀內容 →|Read guide →
全站更多符合結果|More matches across Savvy
貼文|Post
攻略|Guide
正在搜尋全站內容…|Searching all guides and posts…
沒有符合此分類的精選內容。|No curated picks in this category yet.
沒有符合的內容|No matches found
瀏覽全部 51 篇城市貼文 →|Browse all 51 city posts →
全部 11 篇旅行攻略 →|All 11 travel guides →
2026 美食地圖 App 比較 →|2026 food-map app comparison →
Google Maps 整理指南 →|Google Maps organizing guides →
捷運站美食地圖|Metro Station Food Maps
出站就開吃，點選熱門站點直接看周邊精選店家。|Step out and eat—tap a station for curated nearby restaurants.
台北捷運美食地圖|Taipei Metro Food Map
涵蓋台北捷運紅、藍、綠、橘、文湖五大主線共 109 站周邊口碑好店、出口與步行距離。|109 Taipei MRT stations across all 5 main lines (Red, Blue, Green, Orange, Brown) with curated eats, exits, and walking distances.
台北捷運熱門站點|Popular Taipei MRT stations
東門|Dongmen
雙連|Shuanglian
龍山寺|Longshan Temple
中山|Zhongshan
大安|Daan
西門|Ximen
開啟完整台北捷運地圖 →|Open full Taipei MRT map →
上海地鐵美食地圖|Shanghai Metro Food Map
串聯本幫菜老館、武康路散步與地鐵沿線 8 大人氣站點，出門直接照站點吃透上海。|8 key Shanghai Metro stations linking Benbang classics, Wukang Road, and local noodles.
上海地鐵熱門站點|Popular Shanghai Metro stations
豫園|Yuyuan
靜安寺|Jing’an Temple
交通大學・武康路|Jiaotong Univ. / Wukang Rd
陸家嘴|Lujiazui
黃陂南路|South Huangpi Rd
開啟完整上海地鐵地圖 →|Open full Shanghai Metro map →
旅行小工具：即時換匯・城市時間|Travel tools: Currency converter & world clocks
投影片|Slide
輪播|Carousel
上一則消息|Previous slide
下一則消息|Next slide
選擇輪播消息|Choose a slide
行程總覽|Trip overview
目的地城市|Cities
全部行程|All trips
行程天數|Trip days
收錄地點|Saved places
旅行換匯|Currency converter
換算金額|Amount
來源幣別|From currency
交換幣別|Swap currencies
換算結果|Converted amount
目標幣別|To currency
攻略收藏|Saved guides
城市時間|Local time
美東時間|Eastern Time
每日第一站|First stop each day
搜尋行程或地點|Search trips or places
列表|List view
新增行程|New trip
旅行工具|Travel tools
座|cities
趟|trips
天|days
處|places
篇|guides
站|stops
沒有符合的行程。|No matching trips.
行程名稱|Trip name
例如：春天的東京與台北|e.g. Spring in Tokyo and Taipei
城市或國家|City or country
建立行程|Create trip
城市圖鑑|Atlas
已造訪的城市比例|Share of cities visited
座城市去過|cities visited
展開街區 ↗|Open city model ↗
城市索引|City index
篩選城市|Filter cities
全部|All
去過|Visited
還沒有造訪紀錄。選擇城市後，點「我去過」即可加入。|No cities visited yet. Pick a city and mark it as visited.
✓ 已去過|✓ Visited
＋ 我去過|＋ Mark as visited
未分類|Uncategorized
全部收藏|All collections
＋ 收藏連結|＋ Save a link
連結網址|Link URL
標題（選填）|Title (optional)
城市（選填）|City (optional)
關聯地點（選填）|Related place (optional)
不指定地點|No specific place
收藏集|Collection
儲存在這個瀏覽器|Saved in this browser
取消|Cancel
儲存|Save
未歸入收藏集|No collection
依城市篩選收藏|Filter collections by city
我的收藏集|My collections
＋ 建立收藏集|＋ New collection
收藏集名稱|Collection name
建立|Create
無法儲存收藏集。|Could not save the collection.
選擇要加入收藏集的地點|Choose a place to add
加入地點|Add place
已加入地點。|Place added.
無法儲存地點。|Could not save the place.
已更新連結的收藏集。|Collection updated.
無法移動連結。|Could not move the link.
選一個地點|Choose a place
全部城市|All cities
我的連結|My links
地點攻略|Place guides
這裡還沒有收藏。|Nothing saved here yet.
瀏覽器無法儲存，請確認儲存空間後再試。|Your browser could not save this. Check available storage and try again.
把幾趟行程，寫成一本遊記。|Bring several trips together in one journal.
前往 My Trip 建立行程 →|Create a trip in My Trip →
無法讀取此瀏覽器儲存的遊記。|Could not open the journals saved in this browser.
＋ 建立遊記|＋ New journal
例如：江南散步手記|e.g. Walks in Jiangnan
收錄行程|Included trips
儲存遊記|Save journal
編輯遊記|Edit journal
建立遊記|New journal
遊記名稱|Journal name
請填寫遊記名稱。|Enter a journal name.
請選擇至少一趟行程。|Select at least one trip.
無法儲存遊記，請檢查瀏覽器儲存空間。|Could not save your journal. Check browser storage.
選擇遊記|Choose a journal
全部紀錄|All entries
旅行手記|Travel journal
無法讀取旅途紀錄。|Could not open your journal entries.
旅途紀錄|Journal entries
還沒有紀錄。選一個行程中的地點，寫下第一則見聞。|No entries yet. Pick a place on a trip and add your first note.
閱讀攻略|Read guide
寫一則紀錄|Write an entry
行程|Trip
日期|Date
在這裡發現了什麼？|What did you discover here?
儲存紀錄|Save entry
旅途見聞|Notes
紀錄儲存在此瀏覽器。|Entries are saved in this browser.
先在行程中加入地點。|Add a place to the trip first.
儲存失敗，請檢查瀏覽器儲存空間或權限。|Could not save. Check browser storage or permissions.
已儲存至此瀏覽器。|Saved in this browser.
這趟行程尚無街區地圖|This trip has no neighborhood map yet
上海街區地圖與攻略連結|Shanghai neighborhood map and guide links
全程街圖|Full route
街區模型 ↗|City model ↗
放大街圖|Zoom in
縮小街圖|Zoom out
看街圖|View map
尚未加入地點|No places added yet
編輯行程|Edit trip
移出|Remove
選擇地點|Choose a place
加入|Add
＋ 新增一天|＋ Add a day
加入地點後，就能從這裡讀攻略。|Add a place to find its guide here.
每日路線|Daily route
行程街區|Trip map
上海街區圖|Shanghai map
閱讀內容|Reader view
隨行攻略|Trip guides
地點|Places
地點清單|Places
看地點|View place
看起點地圖 ↗|Map of the starting point ↗
原版圖卡|Original guide card
完整原文 ↗|Full original guide ↗
回到攻略收藏|Back to collections
上海|Shanghai
台北|Taipei
北京|Beijing
東京|Tokyo
京都|Kyoto
重慶|Chongqing
首爾|Seoul
洛杉磯|Los Angeles
紐約|New York
`.trim().split('\n').map(line => line.split('|')));

  let language = 'zh-Hant';
  try { if (localStorage.getItem(key) === 'en') language = 'en'; } catch {}
  if (new URLSearchParams(location.search).get('lang') === 'en') language = 'en';
  const remembered = new WeakMap();
  const attributes = ['placeholder', 'aria-label', 'aria-roledescription', 'title', 'label', 'alt', 'text'];
  const authored = '.trip-mini strong, .col-ws-card-title, .col-ws-place, .ws-place h1, .reader-head h1, .reader-article h3, .journey-ws-entry p, .guide-original';

  function english(value) {
    if (copy.has(value)) return copy.get(value);
    const patterns = [
      [/^第 (\d+) 天$/, (_, n) => 'Day ' + n],
      [/^第 (\d+) 則$/, (_, n) => 'Slide ' + n],
      [/^第 (\d+) 張，共 (\d+) 張$/, (_, n, total) => 'Slide ' + n + ' of ' + total],
      [/^(\d+) 天 · (\d+) 個地點$/, (_, days, places) => days + (days === '1' ? ' day' : ' days') + ' · ' + places + (places === '1' ? ' place' : ' places')],
      [/^(.*?)(\d+) 個地點$/, (_, prefix, n) => prefix.replace(/^(.+?) · $/, (_, city) => english(city) + ' · ') + n + (n === '1' ? ' place' : ' places')],
      [/^(\d+) 處$/, (_, n) => n + (n === '1' ? ' place' : ' places')],
      [/^精選 (\d+) 篇$/, (_, n) => n + ' curated picks'],
      [/^找到 (\d+) 筆結果$/, (_, n) => n + (n === '1' ? ' result' : ' results')],
      [/^(\d+) 篇全站收錄$/, (_, n) => n + ' more across Savvy'],
      [/^(\d+) 站精選$/, (_, n) => n + ' stations'],
      [/^(\d+) 站 →$/, (_, n) => n + ' stops →'],
      [/^(\d+) 站攻略$/, (_, n) => n + ' stations'],
      [/^找不到「(.+)」的相關貼文或攻略，試試看「咖啡」、「莫內」、「龍山寺」或「釜山」。$/, (_, q) => 'No matches for “' + q + '”. Try “coffee”, “Monet”, “Longshan”, or “Busan”.'],
      [/^參考匯率(.*)$/, (_, rest) => 'Reference rates' + rest],
      [/^我去過(.+)$/, (_, city) => 'Mark ' + english(city) + ' as visited'],
      [/^在新分頁展開(.+)$/, (_, name) => 'Open ' + english(name) + ' in a new tab'],
      [/^(.+)互動街景$/, (_, name) => english(name) + ' interactive city model'],
      [/^(.+)地點與攻略$/, (_, city) => english(city) + ' places and guides'],
      [/^(.+?)(?:捷運|地鐵)美食$/, (_, city) => english(city) + ' metro food'],
      [/^← (.+)$/, (_, title) => '← ' + english(title)],
      [/^已收藏「(.+)」。$/, (_, title) => 'Saved “' + title + '”.']
    ];
    for (const [pattern, replace] of patterns) if (pattern.test(value)) return value.replace(pattern, replace);
    const parts = value.split(' · ');
    return parts.length > 1 ? parts.map(part => english(part)).join(' · ') : value;
  }
  function update(node, property, value, write) {
    const memory = remembered.get(node) || new Map();
    const previous = memory.get(property);
    const original = previous?.rendered === value ? previous.original : value;
    const translated = language === 'en'
      ? original.replace(/\S(?:[\s\S]*\S)?/, english)
      : original;
    if (translated !== original) {
      memory.set(property, { original, rendered: translated });
      remembered.set(node, memory);
    } else {
      memory.delete(property);
    }
    if (translated !== value) write(translated);
  }
  function localize(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.parentElement?.closest(authored)) update(node, 'data', node.data, v => { node.data = v; });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script,style,[lang]:not(html)') || node.closest(authored)) return;
    if (node.matches('img[data-src-zh][data-src-en]')) {
      const source = language === 'en' ? node.dataset.srcEn : node.dataset.srcZh;
      if (node.getAttribute('src') !== source) node.setAttribute('src', source);
    }
    if (node.matches('a[data-href-zh][data-href-en]')) {
      const href = language === 'en' ? node.dataset.hrefEn : node.dataset.hrefZh;
      if (node.getAttribute('href') !== href) node.setAttribute('href', href);
    }
    if (node.matches('[data-label-zh][data-label-en]')) {
      const label = language === 'en' ? node.dataset.labelEn : node.dataset.labelZh;
      if (node.textContent !== label) node.textContent = label;
      return;
    }
    for (const attribute of attributes) {
      const value = node.getAttribute(attribute);
      if (value) update(node, attribute, value, v => node.setAttribute(attribute, v));
    }
    for (const child of node.childNodes) localize(child);
  }
  const observer = new MutationObserver(records => {
    observer.disconnect();
    for (const record of records) {
      if (record.type === 'childList') for (const node of record.addedNodes) localize(node);
      else localize(record.target);
    }
    observe();
  });
  function observe() {
    if (language !== 'en') return;
    for (const root of roots) observer.observe(root, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: attributes });
  }
  function apply() {
    observer.disconnect();
    select.value = language;
    document.documentElement.lang = language;
    roots.forEach(localize);
    observe();
  }
  window.savvySearchText = value => language === 'en' ? english(String(value || '')) : String(value || '');
  select.addEventListener('change', () => {
    language = select.value;
    try { localStorage.setItem(key, language); } catch {}
    apply();
  });
  apply();
})();
