(() => {
  const workspaceMain = document.querySelector('#workspace');
  const root = document.querySelector('#workspace-app') || workspaceMain;
  const storageKey = 'savvy.workspace.trips.v1';
  const media = '/trips/news-assets/';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const restaurants = places.map(p => ({
    id:p.id, name:p.name, city:'上海', note:p.dish, address:p.address, image:'/trips/assets/thumb-'+p.photo+'.webp',
    article:'第一次吃上海本幫菜，這 7 家怎麼選？', url:'/zh-tw/travel/shanghai-benbang?place='+p.id,
    bookingUrl:p.bookingUrl, bookingLabel:p.bookingLabel
  }));
  const walks = cityWalks.slice(0,2).map((p,i) => {
    const id = ['wukang','anfu'][i];
    return {
      id, name:p.name, city:'上海', note:p.description, address:p.detail,
      image:media+['wukang-mansion.webp','wukang-wide.webp'][i], article:'上海慢慢走：街道散步指南', url:'/zh-tw/travel/shanghai-wukang-walk#walk-'+(i+1),
      bookingUrl:tpBookingUrl('4110','https://www.klook.com/zh-TW/city/shanghai-12/','trips_walk_'+id), bookingLabel:'Klook 上海城市漫步與景點套票'
    };
  });
  const areas = {'龍山寺':'longshan-temple','台北車站':'taipei-main-station','國父紀念館':'sun-yat-sen-memorial-hall'};
  const taipei = stationFood.filter(p => p.city==='taipei' && areas[p.area]).map(p => {
    const id = p.href.split('#').pop();
    return {
      id, name:p.name, city:'台北', note:p.dish, address:p.address, image:media+areas[p.area]+'.webp',
      article:p.area+'站美食攻略', url:p.href,
      bookingUrl:tpBookingUrl('4110','https://www.klook.com/zh-TW/city/taipei-19/','trips_taipei_'+id), bookingLabel:'Klook 台北美食餐券與交通票券'
    };
  });
  const library = [...walks,...restaurants,...taipei,
    {id:'tokyo-tower',name:'東京鐵塔',city:'東京',note:'展望台與參觀資訊',address:'日本東京・港區',image:media+'discovery-live-tokyo.webp',article:'東京鐵塔官方參觀指南',url:'https://www.tokyotower.co.jp/en/',bookingUrl:tpBookingUrl('4110','https://www.klook.com/zh-TW/activity/5260-tokyo-tower-main-deck-ticket/','trips_place_tokyo-tower'),bookingLabel:'Klook 預訂東京鐵塔門票'},
    {id:'liberty-island',name:'自由女神像',city:'紐約',note:'自由島的渡輪與入島資訊',address:'美國紐約・自由島',image:media+'discovery-live-new-york.webp',article:'美國國家公園署參觀指南',url:'https://www.nps.gov/stli/planyourvisit/index.htm',bookingUrl:tpBookingUrl('4110','https://www.klook.com/zh-TW/city/new-york-10/','trips_place_liberty-island'),bookingLabel:'Klook 預訂紐約自由女神像門票'}
  ];
  const byId = new Map(library.map(p=>[p.id,p]));
  for (const id of ['tokyo-tower', 'liberty-island']) window.savvyGuides.addOfficial(byId.get(id));
  const seeds = [
    {id:'shanghai-walk',title:'上海弄堂散步',city:'上海',image:media+'wukang-wide.webp',days:[['wukang','anfu'],['lan-xin','chun']]},
    {id:'taipei-food',title:'台北小吃一日走',city:'台北',image:media+'discovery-live-taipei.webp',days:[['shop-xiaowang','shop-yuanfang','shop-zhouji']]}
  ];
  const tabs = {trips:'探索',atlas:'城市圖鑑',collection:'收藏',journey:'遊記',app:'App'};
  function trips(){
    try {
      const saved=JSON.parse(localStorage.getItem(storageKey));
      if(Array.isArray(saved) && saved.length && saved.every(t=>t && typeof t.id==='string' && typeof t.title==='string' && Array.isArray(t.days) && t.days.every(Array.isArray))) return saved;
    } catch {}
    return structuredClone(seeds);
  }
  function save(list){try{ localStorage.setItem(storageKey,JSON.stringify(list));return true; }catch{alert('瀏覽器無法儲存這次修改。');return false;}}
  function current(){return location.hash.slice(1).split('?')[0] || 'trips';}
  function linkPlace(id){return '#place/'+encodeURIComponent(id)+'?from='+encodeURIComponent(location.hash.slice(1) || current());}
  function linkGuide(url, group = false) {
    return window.savvyGuides.link(url, location.hash.slice(1) || current(), group);
  }
  function returnRoute(from, list) {
    const path = from?.split('?')[0] || '';
    if (!/^[a-zA-Z0-9/_-]+$/.test(path)) return 'collection';
    const [section, id, extra] = path.split('/');
    if (extra) return 'collection';
    if (Object.hasOwn(tabs, section) && (!id || section === 'collection' || section === 'journey')) return from;
    if (section === 'trip' && list.some(trip => trip.id === id)) return from;
    if (section === 'place' && byId.has(id)) return from;
    if (section === 'guide' && window.savvyGuides.get(id)) return from;
    return 'collection';
  }
  function summary(t){return t.days.length+' 天 · '+t.days.flat().length+' 個地點';}
  const landmarks = [
    ['上海', 'Shanghai', '東方明珠塔', media + 'discovery-motion-shanghai.webp', '40% 8%'],
    ['台北', 'Taipei', '台北 101', media + 'discovery-live-taipei.webp', '49% 0%'],
    ['北京', 'Beijing', '雍和宮・萬福閣', media + 'discovery-yonghe-clear.webp', '50% 20%'],
    ['東京', 'Tokyo', '東京鐵塔', media + 'discovery-live-tokyo.webp', '38% 10%'],
    ['京都', 'Kyoto', '清水寺', '/trips/city-bar-assets/kyoto-scene.webp', '50% 50%'],
    ['重慶', 'Chongqing', '東水門大橋', media + 'discovery-live-chongqing.webp', '50% 45%'],
    ['首爾', 'Seoul', 'N 首爾塔', '/trips/city-bar-assets/seoul-scene.webp', '50% 50%'],
    ['洛杉磯', 'Los Angeles', '好萊塢標誌', media + 'discovery-hollywood-clear.webp', '50% 36%'],
    ['紐約', 'New York', '自由女神像', media + 'discovery-live-new-york.webp', '48% 12%']
  ];
  function landmarkFor(city) {
    const name = String(city || '').trim().replaceAll('臺', '台').replace(/市$/, '').toLowerCase();
    return landmarks.find(([local, english]) => name === local || name === english.toLowerCase());
  }
  function cover(item) {
    const landmark = landmarkFor(item.city);
    if (!landmark) return '';
    const [, , label, src, focus] = landmark;
    const fit = src.startsWith('/trips/city-bar-assets/') ? ' trip-drawing' : '';
    return '<img class="trip-photo' + fit + '" src="' + src + '" width="1280" height="720" alt="' + label + '" style="object-position:' + focus + '">';
  }
  function back(url,label){return '<a class="ws-back" href="#'+escape(url)+'">← '+escape(label)+'</a>';}
  function story(p){
    return '<a class="ws-story" href="'+escape(linkPlace(p.id))+'"><img alt="" src="'+escape(p.image)+'"><span><small>'+escape(p.city)+'</small><strong>'+escape(p.name)+'</strong><i>'+escape(p.note)+'</i></span></a>';
  }
  const slideDelay = 4500;
  let clockTimer;
  let disposeFeature;
  let siteLibraryPromise;
  function loadSiteLibrary() {
    if (!siteLibraryPromise) {
      siteLibraryPromise = fetch('/trips/library.json').then(async response => {
        if (!response.ok) throw new Error('library');
        const rows = await response.json();
        return Array.isArray(rows) ? rows.filter(row => row && typeof row.title === 'string' && typeof row.href === 'string') : [];
      }).catch(() => {
        siteLibraryPromise = undefined;
        return [];
      });
    }
    return siteLibraryPromise;
  }
  function normalizeQuery(text) {
    let out = String(text || '').trim().toLocaleLowerCase();
    if (typeof searchVariants !== 'undefined' && searchVariants) {
      out = [...out].map(ch => searchVariants[ch] || ch).join('');
    }
    return out;
  }
  const weeklyPicks = [
    {
      url: '/zh-tw/posts/taipei-coffee-festival-top-10',
      image: media + 'taipei-coffee-festival-hero.webp',
      badge: '台北 · 咖啡活動',
      title: '台北咖啡節 10 家必喝 先存起來',
      alt: '台北咖啡節 10 家必喝先存起來'
    },
    {
      url: '/zh-tw/travel/taipei-traditional-breakfast',
      image: '/metro/images/06-shilin/photos/danbing.webp',
      badge: '台北 · 傳統早餐',
      title: '台北傳統早餐攻略｜阜杭豆漿到廟口',
      alt: '台北傳統早餐攻略'
    },
    {
      url: '/zh-tw/travel/shanghai-bib-gourmand',
      image: '/metro/images/shanghai/06-shanghai-jiaotong-university/photos/laojishi.webp',
      badge: '上海 · 必比登',
      title: '上海必比登美食｜本幫菜與生煎排法',
      alt: '上海必比登美食攻略'
    },
    {
      url: '/zh-tw/travel/shanghai-streets-disney',
      image: media + 'wukang-wide.webp',
      badge: '上海 · 散步路線',
      title: '上海散步街道＋上海迪士尼攻略',
      alt: '上海散步街道＋上海迪士尼攻略'
    }
  ];
  const exploreCards = [
    {
      id: 'taipei-dec-2026-exhibitions',
      url: '/zh-tw/travel/taipei-dec-2026-exhibitions',
      image: '/posts/taipei-dec-2026-exhibitions/02.webp',
      width: 1080,
      height: 1350,
      focus: '50% 46%',
      cropClass: 'home-explore-art-crop',
      tag: '台北 · 特展活動',
      title: '12 月台北 6 大話題特展攻略',
      teaser: '莫內、藥師少女、膽大黨、排球少年與幾米，板南線一線逛完。',
      cats: ['featured', 'taipei', 'events'],
      keywords: '莫內 馬諦斯 藥師少女 膽大黨 排球少年 幾米 展覽 台北 松菸 華山 台北展 monet matisse exhibition taipei'
    },
    {
      id: 'taipei-coffee-festival-top-10',
      url: '/zh-tw/posts/taipei-coffee-festival-top-10',
      image: media + 'taipei-coffee-festival-hero.webp',
      width: 1280,
      height: 720,
      tag: '台北 · 美食清單',
      title: '台北咖啡節 10 家必喝 先存起來',
      teaser: '圓山花博 60+ 精品品牌齊聚，13 家海外名店首度來台。',
      cats: ['featured', 'taipei', 'events', 'food'],
      keywords: '咖啡 咖啡節 圓山花博 精品咖啡 cafe coffee taipei'
    },
    {
      id: 'taipei-traditional-breakfast',
      url: '/zh-tw/travel/taipei-traditional-breakfast',
      image: '/metro/images/06-shilin/photos/danbing.webp',
      width: 1080,
      height: 608,
      tag: '台北 · 美食清單',
      title: '台北傳統早餐攻略｜阜杭豆漿到廟口',
      teaser: '6 家代表性台式早午餐，附捷運出口與實際收攤時間。',
      cats: ['featured', 'taipei', 'food'],
      keywords: '早餐 阜杭豆漿 粉漿蛋餅 大稻埕 燒餅 油條 breakfast taipei'
    },
    {
      id: 'shanghai-bib-gourmand',
      url: '/zh-tw/travel/shanghai-bib-gourmand',
      image: '/metro/images/shanghai/06-shanghai-jiaotong-university/photos/laojishi.webp',
      width: 1152,
      height: 864,
      tag: '上海 · 美食清單',
      title: '上海必比登美食｜本幫菜與生煎排法',
      teaser: '地鐵 1、2、8、10 號線 6 家必比登與經典小館錯峰路線。',
      cats: ['featured', 'shanghai', 'food'],
      keywords: '上海 必比登 本幫菜 生煎 小籠包 地鐵 shanghai bib gourmand'
    },
    {
      id: 'shanghai-streets-disney',
      url: '/zh-tw/travel/shanghai-streets-disney',
      image: media + 'wukang-wide.webp',
      width: 1280,
      height: 879,
      tag: '上海 · 散步路線',
      title: '上海散步街道＋上海迪士尼攻略',
      teaser: '地鐵 11 號線串聯武康路、安福路與迪士尼一日動線。',
      cats: ['featured', 'shanghai', 'events'],
      keywords: '上海 迪士尼 武康路 安福路 散步 11號線 shanghai disney wukang'
    },
    {
      id: 'shanghai-benbang',
      url: '/zh-tw/travel/shanghai-benbang',
      image: '/metro/images/shanghai/09-shanghai-lujiazui/photos/yanhua.webp',
      width: 1152,
      height: 864,
      tag: '上海 · 美食清單',
      title: '上海本幫菜推薦 7 家｜蘭心到小紹興',
      teaser: '進賢路老牌小館到經典本幫名店，招牌菜與地圖一次收。',
      cats: ['featured', 'shanghai', 'food'],
      keywords: '上海 本幫菜 蘭心 紅燒肉 小紹興 進賢路 benbang'
    },
    {
      id: 'taipei-hot-pot-top-10',
      url: '/zh-tw/posts/taipei-hot-pot-top-10',
      image: '/metro/images/01-xiaojudan/photos/mianmian-photo.webp',
      width: 1024,
      height: 1024,
      focus: '50% 50%',
      tag: '台北 · 美食清單',
      title: '台北｜火鍋必吃榜 10 家',
      teaser: '冬季聚餐、麻辣鍋與在地必收人氣名店清單。',
      cats: ['featured', 'taipei', 'food'],
      keywords: '火鍋 麻辣鍋 台北 聚餐 hot pot'
    },
    {
      id: 'taiwan-braised-pork-rice-top-10',
      url: '/zh-tw/posts/taiwan-braised-pork-rice-top-10',
      image: '/metro/images/20-longshan-temple/photos/xiaowang.jpg',
      width: 864,
      height: 1152,
      focus: '50% 62%',
      tag: '台北 · 美食清單',
      title: '台灣｜滷肉飯必吃榜 10 家',
      teaser: '黃記、一甲子、今大與北中南必比登滷肉飯名店一次收齊。',
      cats: ['featured', 'taipei', 'food'],
      keywords: '滷肉飯 魯肉飯 黃記 一甲子 萬華 台北 台灣 braised pork rice luroufan'
    },
    {
      id: 'taiwan-beef-noodles-top-10',
      url: '/zh-tw/posts/taiwan-beef-noodles-top-10',
      image: '/metro/images/04-dongmen/photos/beefnoodle.webp',
      width: 1080,
      height: 608,
      tag: '台北 · 美食清單',
      title: '台灣｜牛肉麵必吃榜 10 家',
      teaser: '紅燒、清燉與台北排隊名店一次整理，出門直接照單吃。',
      cats: ['featured', 'taipei', 'food'],
      keywords: '牛肉麵 台北 台灣 紅燒 清燉 東門 beef noodles'
    },
    {
      id: 'busan-haeundae-capsule-or-beach-train',
      url: '/zh-tw/travel/busan-haeundae-capsule-or-beach-train',
      editorialHeader: {
        city: 'Busan',
        region: '釜山 · 海雲台',
        route: '尾浦 ── 青沙浦 ── 松亭',
        meta: '膠囊列車 · 海岸列車',
        tone: 'coastal'
      },
      tag: '日韓歐澳 · 釜山',
      title: '釜山海雲台膠囊列車與海岸列車選票',
      teaser: '尾浦搭膠囊、青沙浦轉海岸列車，獨旅與雙人票一次比。',
      cats: ['overseas'],
      keywords: '釜山 海雲台 膠囊列車 海岸列車 韓國 busan korea'
    },
    {
      id: 'fukuoka-airport-to-hakata',
      url: '/zh-tw/travel/fukuoka-airport-to-hakata',
      editorialHeader: {
        city: 'Fukuoka',
        region: '福岡 · 博多',
        route: '國際線航廈 ── 博多站',
        meta: '直達巴士 · 地鐵空港線',
        tone: 'transit'
      },
      tag: '日韓歐澳 · 福岡',
      title: '福岡機場到博多直達巴士與地鐵攻略',
      teaser: '國際線入境搭直達巴士省搬行李，或轉國內線 5 分鐘進博多。',
      cats: ['overseas'],
      keywords: '福岡 博多 機場 直達巴士 地鐵 日本 九州 fukuoka japan'
    },
    {
      id: 'paris-eiffel-tower-tickets',
      url: '/zh-tw/travel/paris-eiffel-tower-tickets',
      editorialHeader: {
        city: 'Paris',
        region: '巴黎 · 戰神廣場',
        route: '二樓觀景台 ── 頂樓登頂',
        meta: '電梯票 · 樓梯票比較',
        tone: 'atelier'
      },
      tag: '日韓歐澳 · 巴黎',
      title: '巴黎艾菲爾鐵塔門票二樓與登頂選票',
      teaser: '二樓、登頂、樓梯與電梯票差，出發前避開現場排隊。',
      cats: ['overseas'],
      keywords: '巴黎 艾菲爾鐵塔 門票 歐洲 法國 paris eiffel'
    },
    {
      id: 'taipei-zoo-penguin-walk',
      url: '/zh-tw/travel/taipei-zoo-penguin-walk',
      editorialHeader: {
        city: 'Taipei Zoo',
        region: '台北 · 木柵動物園',
        route: '文湖線動物園站 ── 企鵝館',
        meta: '週末半日路線 · 遊行時刻',
        tone: 'garden'
      },
      tag: '台北 · 親子特展',
      title: '木柵動物園企鵝遊行半日路線',
      teaser: '搭文湖線看企鵝散步與園區動線安排，週末半日就能走完。',
      cats: ['taipei', 'events'],
      keywords: '木柵 動物園 企鵝 台北 文湖線 zoo penguin'
    }
  ];
  const exploreFilters = [
    ['featured', '最新精選'],
    ['taipei', '台北'],
    ['shanghai', '上海'],
    ['overseas', '日韓歐澳'],
    ['events', '特展活動'],
    ['food', '美食清單']
  ];
  const seoDrawerHtml = `<details class="home-seo-drawer">
    <summary>
      <span data-l="zh-Hant" lang="zh-Hant">認識 Savvy 工作區功能與 Google Maps、Notion、Wanderlog 比較</span>
      <span data-l="en" lang="en">About Savvy workspace tabs &amp; comparison with Google Maps, Notion, and Wanderlog</span>
    </summary>
    <div class="home-seo-drawer-body">
      <div class="home-seo-block">
        <h2>
          <span data-l="zh-Hant" lang="zh-Hant">Savvy 工作區五個分頁</span>
          <span data-l="en" lang="en">Five tabs in the Savvy workspace</span>
        </h2>
        <ul class="home-seo-list">
          <li><a href="#trips"><strong><span data-l="zh-Hant" lang="zh-Hant">探索</span><span data-l="en" lang="en">Explore</span></strong></a><span data-l="zh-Hant" lang="zh-Hant">：瀏覽最新活動與攻略精選，並把確認後的餐廳與景點排進每日行程與步行路線，支援離線檢視與公開範例行程。</span><span data-l="en" lang="en">: Explore latest news and curated guides, and turn verified restaurants and sights into day-by-day itineraries with sample routes.</span></li>
          <li><a href="#atlas"><strong><span data-l="zh-Hant" lang="zh-Hant">城市圖鑑</span><span data-l="en" lang="en">Atlas</span></strong></a><span data-l="zh-Hant" lang="zh-Hant">：追蹤台北、上海、東京、首爾等城市探索進度，並內嵌台北與上海捷運美食地圖。</span><span data-l="en" lang="en">: Track visited cities across Taipei, Shanghai, Tokyo, and Seoul with embedded metro food maps.</span></li>
          <li><a href="#collection"><strong><span data-l="zh-Hant" lang="zh-Hant">收藏</span><span data-l="en" lang="en">Collection</span></strong></a><span data-l="zh-Hant" lang="zh-Hant">：集中管理待確認的社群線索（Review Candidate）、已確認圖釘（Map Stamp），以及 51 篇公開城市貼文與攻略。</span><span data-l="en" lang="en">: Organize unverified social clues, confirmed map stamps, and 51 public city posts and guides.</span></li>
          <li><a href="#journey"><strong><span data-l="zh-Hant" lang="zh-Hant">遊記</span><span data-l="en" lang="en">Journey</span></strong></a><span data-l="zh-Hant" lang="zh-Hant">：記錄實際到訪過的店家、筆記與城市足跡，與「想去但還沒去」的收藏分開保存。</span><span data-l="en" lang="en">: Log visited places, personal notes, and city footprints separately from your wishlist.</span></li>
          <li><a href="#app"><strong>App</strong></a><span data-l="zh-Hant" lang="zh-Hant">：了解 Savvy iOS Place Memory 工作流程、Free（50 個地點）／Pro（無上限）方案與 TestFlight 測試資訊。</span><span data-l="en" lang="en">: Learn about the Savvy iOS Place Memory workflow, Free (50 places) vs. Pro plans, and early access.</span></li>
        </ul>
      </div>
      <div class="home-seo-block">
        <h2>
          <span data-l="zh-Hant" lang="zh-Hant">Savvy 與 Google Maps、Notion、Wanderlog 比較</span>
          <span data-l="en" lang="en">Savvy vs. Google Maps, Notion &amp; Wanderlog</span>
        </h2>
        <div class="home-seo-table-wrap">
          <table class="home-seo-table">
            <thead>
              <tr>
                <th><span data-l="zh-Hant" lang="zh-Hant">比較項目</span><span data-l="en" lang="en">Feature</span></th>
                <th>Savvy</th>
                <th>Google Maps</th>
                <th>Notion</th>
                <th>Wanderlog</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><span data-l="zh-Hant" lang="zh-Hant">社群貼文連結轉地點線索</span><span data-l="en" lang="en">Social link to place clue</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">支援（保留 Threads / IG / 小紅書來源連結與線索狀態）</span><span data-l="en" lang="en">Built-in (keeps Threads / IG / RedNote source links &amp; clue state)</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">不支援（僅能手動搜尋並存成純圖釘）</span><span data-l="en" lang="en">Manual search and plain pins only</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">需手動剪貼網址與整理表格</span><span data-l="en" lang="en">Manual copy-paste into tables</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">需手動搜尋地點或貼上連結</span><span data-l="en" lang="en">Manual place search or paste</span></td>
              </tr>
              <tr>
                <td><span data-l="zh-Hant" lang="zh-Hant">線索審核 vs 已確認圖釘</span><span data-l="en" lang="en">Clue review vs. confirmed pin</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">內建（區分 Clue、Review Candidate 與 Map Stamp）</span><span data-l="en" lang="en">Built-in (Clue, Review Candidate, Map Stamp)</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">無區分（所有儲存地點混在一起）</span><span data-l="en" lang="en">No separation across saved pins</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">需自行建立標籤欄位管理</span><span data-l="en" lang="en">Requires custom tag properties</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">以行程清單為主，無來源線索狀態</span><span data-l="en" lang="en">Trip-list focused, no clue state</span></td>
              </tr>
              <tr>
                <td><span data-l="zh-Hant" lang="zh-Hant">捷運／地鐵站美食圖鑑</span><span data-l="en" lang="en">Metro station food guides</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">內建台北捷運與上海地鐵站點美食攻略</span><span data-l="en" lang="en">Built-in Taipei &amp; Shanghai metro food maps</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">僅顯示一般地圖圖層</span><span data-l="en" lang="en">Generic map layer only</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">無內建地圖圖鑑</span><span data-l="en" lang="en">No built-in map atlas</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">無專為捷運站點設計的美食圖鑑</span><span data-l="en" lang="en">No station-based food atlas</span></td>
              </tr>
              <tr>
                <td><span data-l="zh-Hant" lang="zh-Hant">想去收藏與實際遊記分離</span><span data-l="en" lang="en">Wishlist vs. visited journal</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">支援（收藏與遊記獨立分頁，避免清單混雜）</span><span data-l="en" lang="en">Separate Collection and Journey tabs</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">需另建多個自訂清單</span><span data-l="en" lang="en">Requires multiple custom lists</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">需自行設計資料庫關聯</span><span data-l="en" lang="en">Requires custom DB relations</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">偏重單次旅程規劃</span><span data-l="en" lang="en">Oriented around single trips</span></td>
              </tr>
              <tr>
                <td><span data-l="zh-Hant" lang="zh-Hant">方案與容量</span><span data-l="en" lang="en">Pricing &amp; limits</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">Free 免費保存 50 個地點；Pro 無上限（AI 不鎖付費牆）</span><span data-l="en" lang="en">Free up to 50 places; Pro unlimited (AI not paywalled)</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">免費（依帳號儲存，無結構化來源追蹤）</span><span data-l="en" lang="en">Free (no structured source tracking)</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">免費版有區塊與協作限制</span><span data-l="en" lang="en">Free tier has block/collab limits</span></td>
                <td><span data-l="zh-Hant" lang="zh-Hant">免費版功能受限，進階匯出需訂閱 Pro</span><span data-l="en" lang="en">Advanced export requires Pro</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </details>`;

  function isDefaultTrips(list) {
    return list.length === seeds.length && list.every((t, i) => {
      const s = seeds[i];
      return t.id === s.id &&
        t.title === s.title &&
        t.city === s.city &&
        (t.image || '') === (s.image || '') &&
        t.days.length === s.days.length &&
        t.days.every((day, d) => day.length === s.days[d].length && day.every((stop, k) => stop === s.days[d][k]));
    });
  }

  function home(list, options = {}) {
    clearTimeout(clockTimer);
    const newsSlides = [
      {
        id: 'taipei-dec-2026-exhibitions',
        url: '/zh-tw/travel/taipei-dec-2026-exhibitions',
        image: media + 'taipei-dec-exhibitions-hero.webp',
        focus: '50% 45%',
        alt: '12 月台北 6 大話題特展 早鳥預售先買起來',
        tag: '本月強檔 · 2026.12.12 起',
        title: '12 月台北 6 大特展',
        lead: '莫內到馬諦斯、藥師少女、膽大黨海外首展、排球少年與幾米沉浸展，板南線一線逛完。',
        ticket: [
          ['活動類型', '冬季特展'],
          ['主要展館', '台北 4 館'],
          ['精選檔期', '6 <small>檔</small>'],
          ['立即前往', '看攻略 ↗']
        ]
      },
      {
        id: 'taipei-coffee-festival-top-10',
        url: '/zh-tw/posts/taipei-coffee-festival-top-10',
        image: media + 'taipei-coffee-festival-hero.webp',
        focus: '50% 45%',
        alt: '台北咖啡節 10 家必喝先存起來',
        tag: '最新活動 · 2026.12.03–12.06',
        title: '台北咖啡節 10 家必喝',
        lead: '圓山花博 60+ 精品品牌齊聚，13 家海外名店首度來台，出發前先存好必喝清單。',
        ticket: [
          ['活動類型', '最新活動'],
          ['活動地點', '圓山花博'],
          ['精選名單', '10 <small>家</small>'],
          ['立即前往', '查看 Top 10 ↗']
        ]
      },
      {
        id: 'overseas-travel-guides',
        url: '/zh-tw/travel',
        image: media + 'discovery-live-tokyo.webp',
        clip: media + 'discovery-live-tokyo.mp4',
        focus: '38% 10%',
        alt: '海外自由行路線與訂票指南',
        tag: '海外攻略 · 日韓歐澳',
        title: '海外自由行路線與訂票指南',
        lead: '釜山膠囊列車、福岡機場直達交通與巴黎鐵塔選票，出發前一次看懂。',
        ticket: [
          ['攻略主題', '自由行路線'],
          ['涵蓋地區', '日韓歐澳'],
          ['最新更新', '2026.12'],
          ['立即前往', '閱讀攻略 ↗']
        ]
      },
      {
        id: 'shanghai-metro-food',
        url: '/metro?city=shanghai',
        image: media + 'discovery-motion-shanghai.webp',
        clip: media + 'discovery-motion-shanghai.mp4',
        focus: '40% 8%',
        alt: '上海地鐵美食地圖',
        tag: '城市地圖 · 上海地鐵',
        title: '上海地鐵美食地圖上線',
        lead: '本幫菜、武康路散步與地鐵沿線站點美食攻略，照站點直接收藏。',
        ticket: [
          ['地圖類型', '城市美食'],
          ['收錄城市', '上海'],
          ['站點導覽', '地鐵沿線'],
          ['立即前往', '探索地圖 ↗']
        ]
      }
    ];
    let slideIndex = 0;
    let featured = newsSlides[0];
    const remaining = () => list;
    const stops = t => t.days.flat().map(id => byId.get(id)).filter(Boolean);
    const tripUrl = t => '#trip/' + encodeURIComponent(t.id);
    const info = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
    function coverContent(item) {
      const ticket = '<dl class="trip-ticket">' +
        item.ticket.map(([label, value]) => info(label, value)).join('') + '</dl>';
      const artwork = item.clip
        ? '<video class="trip-photo" aria-hidden="true" muted loop playsinline preload="none" poster="' +
          escape(item.image) + '" data-clip="' + escape(item.clip) + '" style="object-position:' + escape(item.focus) + '"></video>'
        : '<img class="trip-photo" src="' + escape(item.image) + '" width="1280" height="720" alt="' + escape(item.alt) + '" draggable="false"' + (item === newsSlides[0] ? ' fetchpriority="high"' : '') + ' style="object-position:' + escape(item.focus) + '">';
      const position = newsSlides.indexOf(item) + 1;
      return '<div class="trip-cover-track"><div class="trip-window" role="group" aria-roledescription="投影片" aria-label="第 ' + position +
        ' 張，共 ' + newsSlides.length + ' 張">' + artwork +
        '<span class="trip-tag">' + escape(item.tag) + '</span>' +
        '<h2>' + escape(item.title) + '</h2>' +
        '<p class="trip-lead">' + escape(item.lead) + '</p></div></div>' + ticket;
    }
    const navControls = newsSlides.length > 1
      ? '<button type="button" class="trip-nav trip-nav--prev" aria-label="上一則消息"><span aria-hidden="true">‹</span></button>' +
        '<button type="button" class="trip-nav trip-nav--next" aria-label="下一則消息"><span aria-hidden="true">›</span></button>' +
        '<div class="trip-dots" role="group" aria-label="選擇輪播消息">' +
        newsSlides.map((_, index) => '<button type="button" class="trip-dot" data-slide="' + index + '" aria-label="第 ' + (index + 1) + ' 則"' + (index === 0 ? ' aria-current="true"' : '') + '></button>').join('') +
        '</div>'
      : '';
    const hero = '<section class="trip-feature" aria-label="最新消息與活動" aria-roledescription="輪播">' +
      '<div class="trip-stage">' +
      '<a class="trip-spot" href="' + escape(featured.url) + '" draggable="false">' + coverContent(featured) + '</a>' +
      navControls +
      '</div></section>';

    const weeklyRail = '<aside class="home-desk-rail" aria-label="本週必看與捷運美食入口">' +
      '<section class="home-weekly"><div class="home-weekly-head"><h2>本週必看</h2><a class="home-weekly-all" href="/zh-tw/travel">全部攻略 →</a></div>' +
      '<div class="home-weekly-list">' +
      weeklyPicks.map(item =>
        '<a class="home-pick-row" href="' + escape(item.url) + '">' +
        '<img class="home-pick-thumb" src="' + escape(item.image) + '" width="64" height="64" alt="' + escape(item.alt) + '" loading="eager">' +
        '<span class="home-pick-body"><span class="home-pick-badge">' + escape(item.badge) + '</span><strong>' + escape(item.title) + '</strong></span>' +
        '<span class="home-pick-arrow" aria-hidden="true">↗</span></a>'
      ).join('') +
      '</div></section>' +
      '<section class="home-metro-quick" aria-label="捷運美食地圖快捷入口">' +
      '<div class="home-metro-quick-head"><h2>捷運美食地圖</h2><span>117 站收錄</span></div>' +
      '<div class="home-metro-quick-links">' +
      '<a class="home-metro-quick-btn" href="/metro"><strong>台北捷運</strong><small>109 站 →</small></a>' +
      '<a class="home-metro-quick-btn" href="/metro?city=shanghai"><strong>上海地鐵</strong><small>8 站 →</small></a>' +
      '</div></section></aside>';

    const valueBanner = '<section class="home-value-banner" aria-label="Savvy 簡介與站內規模">' +
      '<div class="home-value-copy"><h1>Savvy 美食地圖收藏 App</h1>' +
      '<p class="home-value-pitch">存下 IG、Threads 與小紅書美食貼文並核對分店；免登入即可在瀏覽器試排行程，免費版可存 50 處地點且 AI 擷取免費不鎖 Pro。</p></div>' +
      '<nav class="home-value-metrics" aria-label="全站收錄規模">' +
      '<a class="home-metric" href="/zh-tw/posts"><strong>51</strong><span>城市貼文</span></a>' +
      '<a class="home-metric" href="/metro"><strong>117</strong><span>捷運站美食</span></a>' +
      '<a class="home-metric" href="/zh-tw/travel"><strong>11</strong><span>旅行攻略</span></a>' +
      '<a class="home-metric" href="/zh-tw/guides"><strong>8</strong><span>整理指南</span></a>' +
      '</nav></section>';

    const exploreCardHtml = card => {
      const mediaHtml = card.image
        ? '<div class="home-explore-media"><img' + (card.cropClass ? ' class="' + escape(card.cropClass) + '"' : '') + ' src="' + escape(card.image) + '" width="' + card.width + '" height="' + card.height + '" alt="' + escape(card.title) + '" loading="lazy"' + (card.focus ? ' style="object-position:' + escape(card.focus) + '"' : '') + '>' +
          '<span class="home-explore-tag">' + escape(card.tag) + '</span></div>'
        : '<div class="home-explore-media home-explore-media--editorial home-explore-media--' + escape(card.editorialHeader?.tone || 'coastal') + '">' +
          '<span class="home-explore-tag">' + escape(card.tag) + '</span>' +
          '<div class="home-editorial-cover">' +
          '<span class="home-editorial-eyebrow">' + escape(card.editorialHeader?.city || '') + '</span>' +
          '<strong class="home-editorial-region">' + escape(card.editorialHeader?.region || card.title) + '</strong>' +
          '<span class="home-editorial-route">' + escape(card.editorialHeader?.route || '') + '</span>' +
          '<span class="home-editorial-meta">' + escape(card.editorialHeader?.meta || '') + '</span>' +
          '</div></div>';
      return '<a class="home-explore-card" href="' + escape(card.url) + '">' +
        mediaHtml +
        '<div class="home-explore-card-body"><h3>' + escape(card.title) + '</h3><p>' + escape(card.teaser) + '</p>' +
        '<span class="home-explore-card-foot">閱讀內容 →</span></div></a>';
    };

    const initialExploreCards = exploreCards.filter(c => c.cats.includes('featured'));
    const exploreSection = '<section class="home-explore" aria-label="探索城市貼文與攻略">' +
      '<div class="home-explore-head">' +
      '<div class="home-explore-title-wrap"><h2>探索城市靈感</h2><span class="home-explore-count" aria-live="polite">精選 ' + initialExploreCards.length + ' 篇</span></div>' +
      '<div class="home-explore-search"><input id="home-explore-search" class="explore-search-input" type="search" aria-label="搜尋全站貼文、特展、餐廳或捷運站" placeholder="搜尋全站攻略、咖啡、莫內、龍山寺、釜山…"></div>' +
      '</div>' +
      '<div class="home-explore-chips" role="group" aria-label="探索分類篩選">' +
      exploreFilters.map(([id, label], i) => '<button type="button" class="home-explore-chip" data-filter="' + id + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' + label + '</button>').join('') +
      '</div>' +
      '<div class="home-explore-grid">' + initialExploreCards.map(exploreCardHtml).join('') + '</div>' +
      '<div class="home-search-library" hidden><div class="home-search-library-head"><h3>全站更多符合結果</h3><span></span></div><ul class="home-search-library-list"></ul></div>' +
      '<div class="home-explore-more">' +
      '<a class="home-cta-pill home-cta-pill--primary" href="/zh-tw/posts">瀏覽全部 51 篇城市貼文 →</a>' +
      '<a class="home-cta-pill" href="/zh-tw/travel">全部 11 篇旅行攻略 →</a>' +
      '<a class="home-cta-pill" href="/zh-tw/guides/food-map-apps-comparison-2026">2026 美食地圖 App 比較 →</a>' +
      '<a class="home-cta-pill" href="/zh-tw/guides">Google Maps 整理指南 →</a>' +
      '</div></section>';

    const metroSection = '<section class="home-metro-section" aria-label="捷運站美食地圖">' +
      '<header class="home-section-head"><h2>捷運站美食地圖</h2><p>出站就開吃，點選熱門站點直接看周邊精選店家。</p></header>' +
      '<div class="home-metro-grid">' +
      '<article class="home-metro-card">' +
      '<a class="home-metro-visual" href="/metro">' +
      '<img src="/trips/news-assets/metro-taipei-preview.webp" width="960" height="540" alt="台北捷運美食地圖" loading="lazy" style="object-position:50% 50%">' +
      '<span class="home-metro-badge">台北 · 109 站攻略</span>' +
      '<div class="home-metro-visual-copy"><h3>台北捷運美食地圖</h3></div></a>' +
      '<div class="home-metro-body"><p>涵蓋台北捷運紅、藍、綠、橘、文湖五大主線共 109 站周邊口碑好店、出口與步行距離。</p>' +
      '<div class="home-metro-stations" aria-label="台北捷運熱門站點">' +
      '<a class="home-station-pill" href="/metro/dongmen">東門</a>' +
      '<a class="home-station-pill" href="/metro/shuanglian">雙連</a>' +
      '<a class="home-station-pill" href="/metro/longshan-temple">龍山寺</a>' +
      '<a class="home-station-pill" href="/metro/zhongshan">中山</a>' +
      '<a class="home-station-pill" href="/metro/daan">大安</a>' +
      '<a class="home-station-pill" href="/metro/ximen">西門</a>' +
      '</div><a class="home-metro-cta" href="/metro">開啟完整台北捷運地圖 →</a></div></article>' +
      '<article class="home-metro-card">' +
      '<a class="home-metro-visual" href="/metro?city=shanghai">' +
      '<img src="/trips/news-assets/metro-shanghai-preview.webp" width="960" height="540" alt="上海地鐵美食地圖" loading="lazy" style="object-position:50% 50%">' +
      '<span class="home-metro-badge">上海 · 8 站攻略</span>' +
      '<div class="home-metro-visual-copy"><h3>上海地鐵美食地圖</h3></div></a>' +
      '<div class="home-metro-body"><p>串聯本幫菜老館、武康路散步與地鐵沿線 8 大人氣站點，出門直接照站點吃透上海。</p>' +
      '<div class="home-metro-stations" aria-label="上海地鐵熱門站點">' +
      '<a class="home-station-pill" href="/metro/shanghai-yuyuan">豫園</a>' +
      '<a class="home-station-pill" href="/metro/shanghai-jingan-temple">靜安寺</a>' +
      '<a class="home-station-pill" href="/metro/shanghai-jiaotong-university">交通大學・武康路</a>' +
      '<a class="home-station-pill" href="/metro/shanghai-lujiazui">陸家嘴</a>' +
      '<a class="home-station-pill" href="/metro/shanghai-south-huangpi-road">黃陂南路</a>' +
      '</div><a class="home-metro-cta" href="/metro?city=shanghai">開啟完整上海地鐵地圖 →</a></div></article>' +
      '</div></section>';

    const tripCard = t => '<a class="trip-mini" href="' + tripUrl(t) + '">' + cover(t) +
      '<span class="trip-tag">' + escape(t.city) + '</span><div><strong>' + escape(t.title) + '</strong><small>' + summary(t) + '</small></div></a>';
    const languages = ['TWD', 'CNY', 'USD', 'JPY'];
    const fxOptions = selected => languages.map(c => '<option' + (c === selected ? ' selected' : '') + '>' + c + '</option>').join('');
    const currency = '<section class="trip-widget"><h2>旅行換匯</h2><div class="trip-fx">' +
      '<div><label for="trip-amount">換算金額</label><input id="trip-amount" type="number" min="0" step="any" value="100"><select aria-label="來源幣別">' + fxOptions('TWD') + '</select></div>' +
      '<button type="button" class="trip-swap" aria-label="交換幣別">⇄</button>' +
      '<div><span>換算結果</span><output for="trip-amount">20.26</output><select aria-label="目標幣別">' + fxOptions('CNY') + '</select></div></div>' +
      '<a class="trip-credit" href="https://www.exchangerate-api.com/">參考匯率 · 2026/11/24 ↗</a></section>';
    const zones = [['上海','Asia/Shanghai','UTC+8'],['東京','Asia/Tokyo','UTC+9'],['紐約','America/New_York','美東時間']];
    const clocks = '<section class="trip-widget"><h2>城市時間</h2>' + zones.map(([name, zone, note]) => '<div class="trip-clock"><span>' +
      name + '<small>' + note + '</small></span><time data-zone="' + zone + '">--:--</time></div>').join('') + '</section>';
    const toolsDrawer = '<details class="trip-tools-drawer"><summary>旅行小工具：即時換匯・城市時間</summary><div class="trip-tools-drawer-body">' +
      currency + clocks + '</div></details>';

    const personalTrips = '<section class="trip-others"><header><h2>我的行程</h2><div class="trip-tools">' +
      '<input class="trip-search" type="search" aria-label="搜尋行程或地點" placeholder="搜尋行程或地點">' +
      '<button type="button" data-view aria-pressed="false">列表</button></div></header>' +
      '<div class="trip-grid">' + remaining().map(tripCard).join('') + '<a class="trip-create" href="#new-trip"><b>＋</b>新增行程</a></div></section>';

    const canHydrate = Boolean(options.hydrate && root.querySelector('.trip-dashboard[data-ssr-home="1"]'));
    if (!canHydrate) {
      root.innerHTML = '<div class="trip-dashboard">' +
        '<div class="home-desk">' + hero + weeklyRail + '</div>' +
        valueBanner +
        exploreSection +
        metroSection +
        personalTrips +
        '<div class="home-drawers">' + toolsDrawer + seoDrawerHtml + '</div>' +
        '</div>';
    }

    const search = root.querySelector('.trip-search');
    const grid = root.querySelector('.trip-grid');
    const create = grid.querySelector('.trip-create');
    const view = root.querySelector('[data-view]');
    function setView(rows) {
      grid.classList.toggle('trip-rows', rows);
      view.setAttribute('aria-pressed', String(rows));
    }
    try { setView(localStorage.getItem('savvy.workspace.trip-list-view') === 'rows'); } catch {}
    view.onclick = () => {
      const rows = !grid.classList.contains('trip-rows');
      setView(rows);
      try { localStorage.setItem('savvy.workspace.trip-list-view', rows ? 'rows':'grid'); } catch {}
    };
    const dashboard = root.querySelector('.trip-dashboard');
    const feature = root.querySelector('.trip-feature');
    const stage = feature.querySelector('.trip-stage');
    const featureLink = feature.querySelector('.trip-spot');
    const prevBtn = feature.querySelector('.trip-nav--prev');
    const nextBtn = feature.querySelector('.trip-nav--next');
    const dots = [...feature.querySelectorAll('.trip-dot')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const listeners = new AbortController();
    const { signal } = listeners;
    let visible = false;
    let hovered = false;
    let timer;

    function drawTrips() {
      const query = search.value.trim().toLocaleLowerCase();
      const results = query ? list.filter(t => [t.title, t.city, window.savvySearchText?.(t.city), ...stops(t).map(p => p.name)].some(s => s?.toLocaleLowerCase().includes(query))) : remaining();
      grid.innerHTML = results.map(tripCard).join('') || (query ? '<p role="status">沒有符合的行程。</p>' : '');
      grid.append(create);
    }

    // Explore category chips + real site-wide instant search (curated cards + /trips/library.json)
    const exploreSearch = root.querySelector('#home-explore-search');
    const exploreGrid = root.querySelector('.home-explore-grid');
    const exploreCount = root.querySelector('.home-explore-count');
    const exploreChips = [...root.querySelectorAll('.home-explore-chip')];
    const libraryBox = root.querySelector('.home-search-library');
    const libraryCountEl = libraryBox.querySelector('.home-search-library-head span');
    const libraryListEl = libraryBox.querySelector('.home-search-library-list');
    let activeFilter = 'featured';
    let cachedSiteLibrary = null;
    let searchToken = 0;

    function renderLibraryMatches(query, matchedHrefs, cardCount) {
      if (!query || !cachedSiteLibrary) {
        libraryBox.hidden = true;
        libraryListEl.innerHTML = '';
        return;
      }
      const norm = normalizeQuery(query);
      const hits = cachedSiteLibrary.filter(row => {
        if (matchedHrefs.has(row.href)) return false;
        const hay = normalizeQuery([row.title, row.city, row.region, window.savvySearchText?.(row.city)].filter(Boolean).join(' '));
        return hay.includes(norm);
      }).slice(0, 12);
      if (!hits.length) {
        libraryBox.hidden = true;
        libraryListEl.innerHTML = '';
        exploreCount.textContent = cardCount ? '找到 ' + cardCount + ' 筆結果' : '沒有符合的內容';
        return;
      }
      const total = cardCount + hits.length;
      exploreCount.textContent = '找到 ' + total + ' 筆結果';
      libraryCountEl.textContent = hits.length + ' 篇全站收錄';
      libraryListEl.innerHTML = hits.map(row => {
        const badge = row.kind === 'post' ? '貼文' : '攻略';
        const city = row.city || row.region || '';
        return '<li><a href="' + escape(row.href) + '"><span class="home-search-kind">' + badge + '</span><span class="home-search-title">' + escape(row.title) + '</span>' + (city ? '<span class="home-search-city">' + escape(city) + '</span>' : '') + '</a></li>';
      }).join('');
      libraryBox.hidden = false;
    }

    function drawExplore() {
      const rawQuery = exploreSearch.value.trim();
      const norm = normalizeQuery(rawQuery);
      const filtered = rawQuery
        ? exploreCards.filter(card => {
            const hay = normalizeQuery([
              card.title,
              card.teaser,
              card.tag,
              card.keywords,
              window.savvySearchText?.(card.title),
              window.savvySearchText?.(card.teaser),
              window.savvySearchText?.(card.tag)
            ].filter(Boolean).join(' '));
            return hay.includes(norm);
          })
        : exploreCards.filter(card => card.cats.includes(activeFilter));
      const matchedHrefs = new Set(filtered.map(c => c.url));
      if (filtered.length) {
        exploreGrid.innerHTML = filtered.map(exploreCardHtml).join('');
      } else if (rawQuery) {
        exploreGrid.innerHTML = cachedSiteLibrary ? '' : '<p class="home-explore-empty" role="status">正在搜尋全站內容…</p>';
      } else {
        exploreGrid.innerHTML = '<p class="home-explore-empty" role="status">沒有符合此分類的精選內容。</p>';
      }
      if (!rawQuery) {
        exploreCount.textContent = '精選 ' + filtered.length + ' 篇';
        libraryBox.hidden = true;
        libraryListEl.innerHTML = '';
        return;
      }
      exploreCount.textContent = '找到 ' + filtered.length + ' 筆結果';
      if (cachedSiteLibrary) {
        renderLibraryMatches(rawQuery, matchedHrefs, filtered.length);
        if (!filtered.length && libraryBox.hidden) {
          exploreGrid.innerHTML = '<p class="home-explore-empty" role="status">找不到「' + escape(rawQuery) + '」的相關貼文或攻略，試試看「咖啡」、「莫內」、「龍山寺」或「釜山」。</p>';
        }
      } else {
        const token = ++searchToken;
        loadSiteLibrary().then(rows => {
          cachedSiteLibrary = rows;
          if (token !== searchToken || signal.aborted) return;
          if (exploreSearch.value.trim() !== rawQuery) return;
          renderLibraryMatches(rawQuery, matchedHrefs, filtered.length);
          if (!filtered.length && libraryBox.hidden) {
            exploreGrid.innerHTML = '<p class="home-explore-empty" role="status">找不到「' + escape(rawQuery) + '」的相關貼文或攻略，試試看「咖啡」、「莫內」、「龍山寺」或「釜山」。</p>';
          }
        });
      }
    }

    exploreChips.forEach(chip => {
      chip.addEventListener('click', () => {
        activeFilter = chip.dataset.filter || 'featured';
        exploreChips.forEach(btn => btn.setAttribute('aria-pressed', String(btn === chip)));
        if (exploreSearch.value.trim()) exploreSearch.value = '';
        drawExplore();
      }, { signal });
    });
    const onExploreInput = event => {
      if (event.isComposing) return;
      drawExplore();
    };
    exploreSearch.addEventListener('focus', () => { if (!cachedSiteLibrary) loadSiteLibrary().then(rows => { cachedSiteLibrary = rows; }); }, { once: true, signal });
    exploreSearch.addEventListener('input', onExploreInput, { signal });
    exploreSearch.addEventListener('compositionend', onExploreInput, { signal });

    function syncDots() {
      dots.forEach((dot, index) => {
        if (index === slideIndex) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    }

    function syncMotion() {
      clearTimeout(timer);
      if (signal.aborted) return;
      const film = featureLink.querySelector('.trip-window:first-child video');
      const active = !reduced.matches && visible && !document.hidden && !feature.hidden &&
        !hovered && !dashboard.contains(document.activeElement);
      if (active && film) {
        if (!film.hasAttribute('src')) film.src = film.dataset.clip;
        if (film.paused) film.play().catch(() => {});
      } else if (film) {
        film.pause();
      }
      if (active && newsSlides.length > 1) {
        timer = setTimeout(() => goTo(slideIndex + 1, 1), slideDelay);
      }
    }

    function goTo(nextIndex, direction) {
      if (newsSlides.length <= 1) return;
      const targetIndex = ((nextIndex % newsSlides.length) + newsSlides.length) % newsSlides.length;
      if (targetIndex === slideIndex) {
        syncMotion();
        return;
      }
      const dir = direction ?? (targetIndex > slideIndex ? 1 : -1);
      const outgoing = featureLink.querySelector('.trip-window:not(.trip-slide-out)') || featureLink.querySelector('.trip-window');
      outgoing?.querySelector('video')?.pause();
      slideIndex = targetIndex;
      featured = newsSlides[slideIndex];
      featureLink.href = featured.url;
      featureLink.innerHTML = coverContent(featured);
      syncDots();
      if (!reduced.matches && outgoing && typeof outgoing.animate === 'function') {
        const track = featureLink.querySelector('.trip-cover-track');
        const incoming = track.firstElementChild;
        outgoing.classList.add('trip-slide-out');
        outgoing.setAttribute('aria-hidden', 'true');
        track.append(outgoing);
        const timing = { duration: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };
        const enterFrom = dir >= 0 ? 'translateX(100%)' : 'translateX(-100%)';
        const exitTo = dir >= 0 ? 'translateX(-100%)' : 'translateX(100%)';
        incoming.animate([{ transform: enterFrom }, { transform: 'translateX(0)' }], timing);
        const exit = outgoing.animate(
          [{ transform: 'translateX(0)' }, { transform: exitTo }],
          { ...timing, fill: 'forwards' },
        );
        exit.finished.then(() => outgoing.remove(), () => outgoing.remove());
        const fx = window.SakugaFX;
        if (fx) {
          const { x, y } = fx.at(track, dir >= 0 ? .87 : .13, .32);
          fx.lines(x, y, { n: 5, dir: dir >= 0 ? Math.PI : 0, len: 42, spread: 34, life: .28 });
          fx.ticks(x + (dir >= 0 ? 18 : -18), y - 12, { n: 3, len: 7, life: .3 });
        }
      }
      syncMotion();
    }

    prevBtn?.addEventListener('click', () => goTo(slideIndex - 1, -1), { signal });
    nextBtn?.addEventListener('click', () => goTo(slideIndex + 1, 1), { signal });
    dots.forEach((dot, index) => {
      dot.addEventListener('click', () => goTo(index), { signal });
    });
    feature.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(slideIndex - 1, -1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goTo(slideIndex + 1, 1);
      }
    }, { signal });

    let swipeStart = null;
    let pointerSwiping = false;
    let suppressClickUntil = 0;

    function finishSwipe(endX, endY) {
      if (!swipeStart) return;
      const dx = endX - swipeStart.x;
      const dy = endY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
        suppressClickUntil = Date.now() + 450;
        goTo(slideIndex + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      }
    }

    featureLink.addEventListener('dragstart', event => event.preventDefault(), { signal });
    featureLink.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointerSwiping = true;
      swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    }, { signal });
    window.addEventListener('pointerup', event => {
      if (!swipeStart || swipeStart.id !== event.pointerId) return;
      finishSwipe(event.clientX, event.clientY);
      pointerSwiping = false;
    }, { signal });
    window.addEventListener('pointercancel', event => {
      if (swipeStart?.id === event.pointerId) swipeStart = null;
      pointerSwiping = false;
    }, { signal });
    featureLink.addEventListener('touchstart', event => {
      if (pointerSwiping || event.touches.length !== 1) return;
      const touch = event.touches[0];
      swipeStart = { x: touch.clientX, y: touch.clientY, id: 'touch' };
    }, { passive: true, signal });
    featureLink.addEventListener('touchend', event => {
      if (!swipeStart || swipeStart.id !== 'touch') return;
      const touch = event.changedTouches[0];
      if (touch) finishSwipe(touch.clientX, touch.clientY);
      else swipeStart = null;
    }, { passive: true, signal });
    featureLink.addEventListener('touchcancel', () => {
      if (swipeStart?.id === 'touch') swipeStart = null;
    }, { passive: true, signal });
    featureLink.addEventListener('click', event => {
      if (Date.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true, signal });

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      syncMotion();
    }, { threshold: 0.25 });
    observer.observe(feature);
    disposeFeature = () => {
      clearTimeout(timer);
      observer.disconnect();
      listeners.abort();
      feature.querySelector('video')?.pause();
    };
    stage.onpointerenter = event => { if (event.pointerType === 'mouse') { hovered = true; syncMotion(); } };
    stage.onpointerleave = () => { hovered = false; syncMotion(); };
    dashboard.onfocusin = syncMotion;
    dashboard.onfocusout = () => queueMicrotask(syncMotion);
    document.addEventListener('visibilitychange', syncMotion, { signal });
    reduced.addEventListener('change', syncMotion, { signal });
    const updateSearch = event => {
      if (event.isComposing) return;
      drawTrips();
    };
    search.addEventListener('input', updateSearch, { signal });
    search.addEventListener('compositionend', updateSearch, { signal });
    syncMotion();
    const fx = root.querySelector('.trip-fx');
    const [from, to] = fx.querySelectorAll('select');
    const amount = fx.querySelector('input');
    // ExchangeRate-API TWD snapshot, 2026-11-24 UTC. Keep the displayed date with the rates.
    const rates = {TWD:1, CNY:0.2026, USD:0.030437, JPY:4.829894};
    function convert() {
      const value = amount.valueAsNumber * rates[to.value] / rates[from.value];
      fx.querySelector('output').value = Number.isFinite(value) && value >= 0 ? value.toLocaleString('zh-Hant',{maximumFractionDigits:2}) : '—';
    }
    fx.addEventListener('input', convert, { signal });
    fx.querySelector('button').onclick = () => { [from.value, to.value] = [to.value, from.value]; convert(); };
    convert();
    const clocksOnPage = [...root.querySelectorAll('time[data-zone]')].map(node => [node,
      new Intl.DateTimeFormat('en-GB', {timeZone:node.dataset.zone,hour:'2-digit',minute:'2-digit'})]);
    function refreshClocks() {
      const now = new Date();
      clocksOnPage.forEach(([node, formatter]) => { node.dateTime = now.toISOString(); node.textContent = formatter.format(now); });
      clockTimer = setTimeout(refreshClocks, 60000 - now.getTime() % 60000);
    }
    refreshClocks();
  }
  function newTrip(){
    function tripField(name, label, maxlength, placeholder) {
      const attributes = `id="trip-${name}" name="${name}" required maxlength="${maxlength}" placeholder="${placeholder}"`;
      const input = customElements.get('sakuga-input')
        ? `<sakuga-input class="trip-form-input" ${attributes} label="${label}"></sakuga-input>`
        : `<input ${attributes}>`;
      return `<label for="trip-${name}">${label}${input}</label>`;
    }
    root.innerHTML = `<section class="ws-form">${back('trips', tabs.trips)}
      <div class="ws-heading"><h1>新增行程</h1></div>
      <form>
        ${tripField('title', '行程名稱', 70, '例如：春天的東京與台北')}
        ${tripField('city', '目的地', 60, '城市或國家')}
        <button class="ws-btn" type="submit">建立行程</button>
      </form>
    </section>`;
    root.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const f=e.currentTarget, title=f.elements.title.value.trim(),city=f.elements.city.value.trim();
      if(!title||!city){(title?f.elements.city:f.elements.title).focus();return;}
      const t={id:crypto.randomUUID(),title,city,image:landmarkFor(city)?.[3] || null,days:[[]]};
      if (!save([t, ...trips()])) return;
      const english = document.documentElement.lang === 'en';
      const toast = document.querySelector('.workspace-toast');
      toast?.shadowRoot?.querySelector('[part="close"]')?.setAttribute('aria-label', english ? 'Dismiss' : '關閉提示');
      toast?.show?.(english ? 'Trip saved' : '行程已儲存');
      location.hash = 'trip/' + t.id;
    };
  }
  function itinerary(t) {
    function update(change) {
      const list = trips();
      const latest = list.find(item => item.id === t.id);
      if (!latest) return render();
      change(latest);
      if (!save(list)) return;
      itinerary(latest);
      const editor = root.querySelector('.reader-editor');
      editor.open = true;
      editor.querySelector('summary').focus({preventScroll:true});
    }
    window.renderSavvyTripReader(root, t, {escape, byId, library, summary, update, linkPlace, linkGuide});
    document.title = t.title + ' · Savvy';
  }
  function placeDetail(p,list){
    const from=new URLSearchParams(location.hash.split('?')[1]||'').get('from');
    const target = returnRoute(from, list);
    const [section, id] = target.split('?')[0].split('/');
    const label = section === 'trip' ? list.find(t => t.id === id).title
      : section === 'guide' ? '閱讀攻略' : tabs[section] || '回到攻略收藏';
    const sources = [{title:p.article,url:p.url}, ...(window.savvyLinksForPlace?.(p.id) || [])];
    const articles = sources.map(source => '<a class="ws-source guide-original" href="'+escape(linkGuide(source.url))+'">'+escape(source.title)+' ↗</a>').join('');
    const booking = p.bookingUrl ? '<a class="ws-source ws-booking" href="'+escape(p.bookingUrl)+'" target="_blank" rel="sponsored noopener noreferrer">'+escape(p.bookingLabel || '預訂行程與票券')+' ↗</a>' : '';
    const disclosure = p.bookingUrl ? '<p class="ws-meta">含合作訂票連結，透過連結預訂我們可能獲得分潤，不影響您的價格。</p>' : '';
    root.innerHTML='<article class="ws-place">'+back(target,label)+'<img src="'+escape(p.image)+'" alt=""><p class="ws-meta">'+escape(p.city)+' · '+escape(p.address)+'</p><h1>'+escape(p.name)+'</h1><p class="guide-original">'+escape(p.note)+'</p><section class="ws-related"><h2>相關攻略</h2><div class="guide-actions">'+articles+booking+'</div>'+disclosure+'</section></article>';
  }
  function guideDetail(guide, list, query) {
    const target = returnRoute(query.get('from'), list);
    const [section, id] = target.split('?')[0].split('/');
    const label = section === 'trip' ? list.find(trip => trip.id === id).title
      : section === 'place' ? byId.get(id).name : section === 'collection' ? '回到攻略收藏' : tabs[section] || '回到攻略收藏';
    window.renderSavvyGuide(root, guide, {escape, byId, backLink:back(target, label), stop:query.get('stop')});
  }
  function aboutApp() {
    const bi = (zh, en) => `<span data-l="zh-Hant" lang="zh-Hant">${zh}</span><span data-l="en" lang="en">${en}</span>`;
    root.innerHTML = `<article class="app-page">
      <section class="app-hero">
        <div class="app-intro-brand"><img src="/icon.png" width="22" height="22" alt="">Savvy 美食地圖收藏 App</div>
        <h1 class="app-hero-title">
          <span class="app-tone-primary">${bi('把刷到的好店，', 'Turn saved posts')}</span>
          <span class="app-tone-muted">${bi('變成真的去過。', 'into places you’ve been.')}</span>
        </h1>
        <p class="app-hero-lead">${bi(
          '貼上 IG、小紅書或 Threads 連結，確認店家並存進口袋地圖，抵達時按「我到了」蓋下一枚印章。',
          'Share a link from IG, Xiaohongshu, or Threads, confirm the exact venue on your pocket map, and stamp it when you arrive.'
        )}</p>
        <div class="app-hero-actions">
          <span class="waitlist-trigger">
            <button class="app-pill app-pill--primary app-intro-join" type="button" data-open-waitlist aria-haspopup="dialog" aria-describedby="app-waitlist-hint">加入測試名單</button>
            <sakuga-tooltip class="waitlist-tooltip" id="app-waitlist-hint" external text="開放試用時，我們會寄信給你，附上加入方式。"></sakuga-tooltip>
          </span>
          <a class="app-pill app-pill--ghost" href="/support">${bi('公開 iOS TestFlight 連結', 'Public iOS TestFlight link')}</a>
          <a class="app-pill app-pill--ghost" href="/zh-tw/guides/food-map-apps-comparison-2026">${bi('2026 美食地圖 App 比較', '2026 Food Map App Comparison')}</a>
        </div>

        <div class="app-hero-stage" aria-label="Savvy iOS 最新實機畫面預覽">
          <figure class="app-device app-device--side">
            <img src="/trips/assets/app/v9-map-pins.webp" width="640" height="1391" alt="Savvy 地圖檢視：在街道地圖上看到收藏店家的圓形實景圖釘與熱度標記" loading="eager">
          </figure>
          <figure class="app-device app-device--center">
            <img src="/trips/assets/app/v9-saved-wall.webp" width="640" height="1391" alt="Savvy 最新黑白照片牆：一目了然區分已收藏與去過的台北好店" fetchpriority="high" loading="eager">
          </figure>
          <figure class="app-device app-device--side">
            <img src="/trips/assets/app/v9-memory-walk.webp" width="640" height="1391" alt="Savvy 你的散步足跡：用相框與日期留住真實去過的每一家店" loading="eager">
          </figure>
        </div>
      </section>

      <section class="app-section app-bento" aria-labelledby="app-bento-heading">
        <header class="app-section-head">
          <h2 id="app-bento-heading" class="app-two-tone">
            <span class="app-tone-primary">${bi('你存過一百篇貼文。', 'You saved a hundred posts.')}</span>
            <span class="app-tone-muted">${bi('出門前卻一篇都找不到。', 'None of them showed up when you went out.')}</span>
          </h2>
        </header>

        <div class="app-bento-grid">
          <div class="app-bento-card app-bento-card--wide">
            <div class="app-bento-media app-bento-media--triptych">
              <img src="/trips/news-assets/taipei-coffee-festival-hero.webp" width="1280" height="720" alt="台北獨立咖啡館精選" loading="lazy">
              <img src="/trips/news-assets/benbang.webp" width="800" height="600" alt="上海本幫菜實拍" loading="lazy">
              <img src="/trips/news-assets/discovery-live-tokyo.webp" width="800" height="600" alt="東京街頭探索" loading="lazy">
            </div>
            <div class="app-bento-body">
              <h3>${bi('從任何社群一鍵存下', 'Save from anywhere')}</h3>
              <p>${bi('貼上 IG、小紅書、Threads 或抖音連結，自動辨識正確店家與分店，並永久保留原始貼文出處。', 'Share links from IG, Xiaohongshu, Threads, or Douyin. Savvy resolves the exact branch and keeps the original post attached.')}</p>
            </div>
          </div>

          <div class="app-bento-card app-bento-card--wide">
            <div class="app-bento-media app-bento-media--duo">
              <img src="/trips/news-assets/metro-taipei-preview.webp" width="1200" height="750" alt="台北捷運美食地圖預覽" loading="lazy">
              <img src="/trips/news-assets/discovery-live-taipei.webp" width="800" height="600" alt="台北城市實景" loading="lazy">
            </div>
            <div class="app-bento-body">
              <h3>${bi('附近一眼看出順路好店', 'Nearby places at a glance')}</h3>
              <p>${bi('不用翻相簿或收藏夾，打開 App 直接按距離排好今天在附近、存過還沒去的好店。', 'Stop digging through screenshots and folders. Open Savvy to see saved places ranked by what is close right now.')}</p>
            </div>
          </div>

          <div class="app-bento-card app-bento-card--plain">
            <h3>${bi('按「我到了」蓋下一枚印泥紅章', 'Tap to stamp on arrival')}</h3>
            <p>${bi('虛線卡片變成實線「去過」。只在你按下時單次確認抵達，不背景追蹤、不保存座標。', 'Dashed cards turn solid when you arrive. One-shot check-in only, with zero background tracking and no stored coordinates.')}</p>
          </div>

          <div class="app-bento-card app-bento-card--plain">
            <h3>${bi('只留真去過的人與原貼文', 'Original creators, zero shills')}</h3>
            <p>${bi('每個地點都清楚標示來自哪位創作者或朋友分享，不混入業配廣告與灌水星等。', 'Every place stays linked to the creator or friend who shared it, without sponsored rankings or noisy star averages.')}</p>
          </div>

          <div class="app-bento-card app-bento-card--plain">
            <h3>${bi('把順路的收藏串成當日行程', 'Turn saves into a walking day')}</h3>
            <p>${bi('挑幾家想去的店，自動計算步行距離與營業時間，出門前不再臨時開十個分頁。', 'Pick a handful of saved spots to build a walkable route with opening hours before you step outside.')}</p>
          </div>
        </div>
      </section>

      <section class="app-section app-workflow" aria-labelledby="app-workflow-heading">
        <header class="app-section-head">
          <h2 id="app-workflow-heading" class="app-two-tone">
            <span class="app-tone-primary">${bi('三步完成一次踩點。', 'Three steps from scroll to stamp.')}</span>
            <span class="app-tone-muted">${bi('存、去、蓋章。', 'Save, visit, stamp.')}</span>
          </h2>
        </header>

        <div class="app-wf-layout">
          <div class="app-wf-tabs" role="tablist" aria-label="Savvy 使用步驟">
            <button type="button" class="app-wf-tab" role="tab" aria-selected="true" data-wf-step="wall">
              <span class="app-wf-num">1</span>
              <span class="app-wf-copy">
                <strong>${bi('收成一張黑白照片牆', 'Collect onto your photo wall')}</strong>
                <small>${bi('貼上社群連結即可入庫，打勾代表去過、書籤代表還沒去，一眼辨識。', 'Save venues from social posts onto one clean wall, with checkmarks for visited and bookmarks for next.')}</small>
              </span>
            </button>
            <button type="button" class="app-wf-tab" role="tab" aria-selected="false" data-wf-step="detail">
              <span class="app-wf-num">2</span>
              <span class="app-wf-copy">
                <strong>${bi('保留原文與「給司機看」', 'Original posts & taxi card')}</strong>
                <small>${bi('每家店保留 IG／小紅書原文連結、路線導航與放大地址卡，打車超方便。', 'Keep the original creator post, one-tap directions, and a full-screen address card to show drivers.')}</small>
              </span>
            </button>
            <button type="button" class="app-wf-tab" role="tab" aria-selected="false" data-wf-step="planner">
              <span class="app-wf-num">3</span>
              <span class="app-wf-copy">
                <strong>${bi('一鍵排成 1–3 天順路行程', 'Auto-sort into 1–3 day routes')}</strong>
                <small>${bi('依生活圈與地理動線自動排序，幫你算好每站距離，還能直接分享給旅伴。', 'Automatically groups your saves by neighborhood and walking distance, ready to share with friends.')}</small>
              </span>
            </button>
            <button type="button" class="app-wf-tab" role="tab" aria-selected="false" data-wf-step="walk">
              <span class="app-wf-num">4</span>
              <span class="app-wf-copy">
                <strong>${bi('把去過的地方變成你的散步', 'Turn visits into your memory walk')}</strong>
                <small>${bi('紀錄每一次真實造訪的日期與筆記，把城市足跡做成只屬於你的視覺日記。', 'Every real visit becomes a dated frame and note along your personal city memory walk.')}</small>
              </span>
            </button>
          </div>

          <div class="app-wf-stage" role="tabpanel" aria-live="polite" data-wf-stage></div>
        </div>
      </section>

      <section class="app-section app-plans" aria-labelledby="app-plans-heading">
        <header class="app-section-head">
          <h2 id="app-plans-heading" class="app-two-tone">
            <span class="app-tone-primary">${bi('從免費開始。', 'Start free.')}</span>
            <span class="app-tone-muted">${bi('真的愛存再升級。', 'Upgrade when your map grows.')}</span>
          </h2>
        </header>

        <div class="app-plan-grid">
          <div class="app-plan-card">
            <div class="app-plan-head">
              <h3>Free</h3>
              <span class="app-plan-note">${bi('免費使用', 'Free')}</span>
            </div>
            <p class="app-plan-desc">${bi('適合剛開始整理私房地圖的日常收藏。', 'Everything you need to start turning posts into real visits.')}</p>
            <ul class="app-plan-list">
              <li>${bi('最多收藏 50 個已確認地點', 'Up to 50 confirmed saved places')}</li>
              <li>${bi('IG / 小紅書 / Threads 連結解析與原始出處', 'Social link parsing with original source attribution')}</li>
              <li>${bi('完整口袋地圖與「我到了」實地蓋章', 'Full pocket city map and one-tap arrival stamps')}</li>
              <li>${bi('支援繁體中文與英文介面', 'Traditional Chinese and English interface')}</li>
            </ul>
          </div>

          <div class="app-plan-card app-plan-card--pro">
            <div class="app-plan-head">
              <h3>Savvy Pro</h3>
              <span class="app-plan-note">${bi('依 App Store 當地價格', 'Localized App Store pricing')}</span>
            </div>
            <p class="app-plan-desc">${bi('給重度探店與跨城市旅行者的無上限地圖護照。', 'Unlimited place memory for frequent explorers and multi-city trips.')}</p>
            <ul class="app-plan-list">
              <li>${bi('無上限地點收藏與多城市護照檔案', 'Unlimited saved places and multi-city passport archive')}</li>
              <li>${bi('多日行程步行路線與營業時間標註', 'Multi-day walking routes with opening-hour checks')}</li>
              <li>${bi('朋友共享清單與共同排行程', 'Shared friend lists and collaborative trip planning')}</li>
              <li>${bi('所有未來 Ink Notebook 新功能更新', 'All upcoming Ink Notebook features included')}</li>
            </ul>
          </div>
        </div>

        <div class="app-proof-banner">
          <div class="app-proof-meta">
            <strong>${bi('目前開放 iOS TestFlight 早期測試', 'iOS TestFlight early access is open')}</strong>
            <span>${bi('免費存 50 個地點 · 零背景定位追蹤 · 繁體中文與英文', '50 free places · Zero background tracking · Traditional Chinese and English')}</span>
          </div>
          <button class="app-pill app-pill--primary" type="button" data-open-waitlist aria-haspopup="dialog">${bi('預約 TestFlight 搶先體驗', 'Reserve TestFlight spot')}</button>
        </div>
      </section>

      <section class="app-section app-faq" aria-labelledby="app-faq-heading">
        <div class="app-faq-intro">
          <h2 id="app-faq-heading" class="app-two-tone">
            <span class="app-tone-primary">${bi('常見問題。', 'Questions,')}</span>
            <span class="app-tone-muted">${bi('一次說清楚。', 'answered.')}</span>
          </h2>
          <p>${bi('還有其他想法或測試回饋？歡迎直接寫信給我們。', 'Have another question or TestFlight feedback? Reach out anytime.')}</p>
          <a class="app-pill app-pill--ghost" href="/contact">${bi('聯絡我們', 'Contact us')}</a>
        </div>

        <div class="app-faq-list">
          <details class="app-faq-item" open>
            <summary>${bi('Savvy 跟 Google Maps 收藏清單有什麼不同？', 'How is Savvy different from Google Maps saved lists?')}</summary>
            <p>${bi('Google Maps 適合導航，但存了 200 個愛心之後往往忘記當初為什麼存、誰推薦的。Savvy 幫你保留原始貼文出處，用虛線與實線區分還沒去與真的去過，並用實地蓋章記錄你的城市足跡。', 'Google Maps is built for navigation, not memory. Savvy keeps the original post and creator behind every save, separates unvisited clues (dashed) from visited stamps (solid), and records real-world check-ins without clutter.')}</p>
          </details>
          <details class="app-faq-item">
            <summary>${bi('「我到了」蓋章會在背景追蹤我的定位嗎？', 'Does the arrival stamp track my location in the background?')}</summary>
            <p>${bi('完全不會。Savvy 只在你主動按下「我到了」的那一瞬間做單次距離確認，不會在背景讀取定位，也不會把你的 GPS 座標存到紀錄裡。', 'Never. Savvy only checks your proximity once when you explicitly tap the arrival button. There is zero background location tracking and no coordinates are written to your visit log.')}</p>
          </details>
          <details class="app-faq-item">
            <summary>${bi('支援哪些社群平台的連結？', 'Which social platforms are supported?')}</summary>
            <p>${bi('支援 Instagram、小紅書、Threads、抖音與一般網頁文章連結；透過 iOS 分享選單即可直接傳進 Savvy，也可以手動貼上連結。', 'Instagram, Xiaohongshu, Threads, Douyin, and standard web links. Send links straight from the iOS Share Sheet or paste them directly inside Savvy.')}</p>
          </details>
          <details class="app-faq-item">
            <summary>${bi('免費版 50 個地點存滿後會刪掉我的資料嗎？', 'What happens when I reach the 50-place Free limit?')}</summary>
            <p>${bi('不會。所有已收藏的地點、筆記與去過印章都會完整保留，你隨時可以檢視、整理或選擇升級 Pro 解除上限。', 'Your saved places, notes, and visit stamps stay completely intact. You can browse or organize them anytime, or upgrade to Pro whenever you want unlimited capacity.')}</p>
          </details>
          <details class="app-faq-item">
            <summary>${bi('如何加入 iOS TestFlight 早期測試？', 'How do I join iOS TestFlight early access?')}</summary>
            <p>${bi('點選頁面上的「加入測試名單」留下 Email，開放新一批名額時我們會直接寄送 TestFlight 邀請連結給你。', 'Click Get early access on this page and leave your email. We send TestFlight invitations directly as each new batch opens.')}</p>
          </details>
        </div>
      </section>
    </article>`;

    const stage = root.querySelector('[data-wf-stage]');
    const wfTabs = [...root.querySelectorAll('[data-wf-step]')];
    const screens = {
      wall: {
        src: '/trips/assets/app/v9-saved-wall.webp',
        alt: 'Savvy 收藏照片牆實機畫面',
        captionZh: '美觀園、福州世祖胡椒餅、阜杭豆漿、阿宗麵線一目了然',
        captionEn: 'Your saved spots organized on a clean photo wall'
      },
      detail: {
        src: '/trips/assets/app/v9-place-detail.webp',
        alt: 'Savvy 店家詳情、社群原文與給司機看實機畫面',
        captionZh: '保留社群原文、一鍵導航與「給司機看」放大地址卡',
        captionEn: 'Original social post, directions, and driver address card'
      },
      planner: {
        src: '/trips/assets/app/v9-trip-planner.webp',
        alt: 'Savvy 台北 2 天順路行程自動排序實機畫面',
        captionZh: '依生活圈自動排成 1–3 天順路行程，每站距離清清楚楚',
        captionEn: 'Auto-sorted 1–3 day itineraries grouped by neighborhood'
      },
      walk: {
        src: '/trips/assets/app/v9-memory-walk.webp',
        alt: 'Savvy 你的散步視覺足跡實機畫面',
        captionZh: '用時間軸與相框記錄你真實走過的城市散步記憶',
        captionEn: 'A visual timeline of the places you actually visited'
      }
    };
    const renderWf = step => {
      if (!stage) return;
      wfTabs.forEach(btn => btn.setAttribute('aria-selected', String(btn.dataset.wfStep === step)));
      const item = screens[step] || screens.wall;
      stage.innerHTML = `<figure class="app-wf-shot">
        <div class="app-wf-frame">
          <img src="${item.src}" width="640" height="1391" alt="${item.alt}">
        </div>
        <figcaption>${bi(item.captionZh, item.captionEn)}</figcaption>
      </figure>`;
    };
    renderWf('wall');
    wfTabs.forEach(btn => {
      btn.addEventListener('click', () => renderWf(btn.dataset.wfStep));
    });
  }
  const mobileNav = document.querySelector('.mobile-nav');
  const mobileTrigger = mobileNav.querySelector('summary');
  mobileNav.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    mobileNav.open = false;
    if (link.hash === location.hash) workspaceMain.focus({preventScroll:true});
  });
  mobileNav.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileNav.open) return;
    mobileNav.open = false;
    mobileTrigger.focus();
  });

  function render(){
    disposeFeature?.();
    disposeFeature = undefined;
    clearTimeout(clockTimer);
    const path=current(),[section,id]=path.split('/'),list=trips();
    const api={places:library,trips:list,linkPlace,linkGuide};
    const query=new URLSearchParams(location.hash.split('?')[1]||'');
    const from=query.get('from')?.split(/[/?]/)[0];
    const active=Object.hasOwn(tabs,section)?section:['guide','place'].includes(section)
      ? (Object.hasOwn(tabs,from) ? from : from === 'trip' ? 'trips' : 'collection') : 'trips';
    const navigation = document.querySelector('.workspace-tabs');
    const links = [...navigation.querySelectorAll('a')];
    const selected = links.findIndex(link => link.hash === '#' + active);
    const updateCurrent = link => {
      if (link.hash === '#' + active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    };
    mobileNav.querySelectorAll('a').forEach(updateCurrent);
    if (customElements.get('sakuga-tabs')) {
      if (navigation.selected !== selected) navigation.selected = selected;
    } else {
      links.forEach(updateCurrent);
    }
    document.title = active === 'trips' || active === 'app'
      ? 'Savvy 美食地圖收藏 App｜把想去的地方存成地圖'
      : tabs[active]+' · Savvy';
    if(section==='atlas') {
      window.renderSavvyAtlas(root,api);
      return;
    }
    const isHomeRoute = !['collection', 'journey', 'app', 'new-trip'].includes(section) &&
      !(section==='trip'&&list.some(t=>t.id===id)) &&
      !(section==='place'&&byId.has(id)) &&
      !(section==='guide'&&window.savvyGuides.get(id));
    if (isHomeRoute && root.querySelector('.trip-dashboard[data-ssr-home="1"]') && isDefaultTrips(list)) {
      home(list, { hydrate: true });
      return;
    }
    root.replaceChildren();
    if(section==='collection')window.renderSavvyCollection(root,api);
    else if(section==='journey')window.renderSavvyJourney(root,api);
    else if(section==='app')aboutApp();
    else if(section==='new-trip')newTrip();
    else if(section==='trip'&&list.some(t=>t.id===id))itinerary(list.find(t=>t.id===id));
    else if(section==='place'&&byId.has(id))placeDetail(byId.get(id),list);
    else if(section==='guide'&&window.savvyGuides.get(id))guideDetail(window.savvyGuides.get(id),list,query);
    else home(list);
  }
  document.querySelector('.skip').addEventListener('click', event => {
    event.preventDefault();
    workspaceMain.focus();
    workspaceMain.scrollIntoView({block:'start'});
  });
  window.addEventListener('hashchange',()=>{
    const viewLink = document.activeElement?.closest('.atlas-ws-views a');
    mobileNav.open=false;
    render();
    window.scrollTo(0,0);
    if (!viewLink?.isConnected) workspaceMain.focus({preventScroll:true});
  });
  render();
})();
