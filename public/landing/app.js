// Shared by the standalone poster and the Early Access page.
function mountSavvyPoster(options = {}) {
  const { signal, onLanguageChange } = options;
  function listen(target, event, handler, settings) {
    target.addEventListener(event, handler, { ...settings, signal });
  }

  const params = new URLSearchParams(window.location.search);
  const isScreenshot = !signal && params.get('screenshot') === '1';
  const LEGACY_WORKSPACE_HASH_RE =
    /^#(?:trips|new-trip|trip\/[^?\s]+|collection|atlas|journey)(?:\?.*)?$/i;
  if (!signal && !isScreenshot && LEGACY_WORKSPACE_HASH_RE.test(window.location.hash)) {
    params.set('tab', 'planner');
    window.location.replace(`/explore?${params.toString()}${window.location.hash}`);
    return;
  }
  const forceReduced = params.get('reducedMotion') === '1';
  const paramP = params.has('p') ? clamp01(parseFloat(params.get('p'))) : null;

  const prefersReduced =
    forceReduced ||
    (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const isCoarsePointer =
    window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  const I18N = {
    zh: {
      docTitle: 'Savvy 美食地圖收藏 App｜把想去的地方存成地圖',
      toggleLabel: 'EN',
      navInfo: '方案與問答',
      navCta: '免費預購',
      navExplore: '探索地圖',
      navMetro: '捷運美食',
      navTravel: '旅行攻略',
      navPosts: '城市貼文',
      navPlanner: '行程工作台',
      navGuidesMenu: '攻略',
      coverSub: '把刷到的好店，變成真的去過。',
      coverScroll: '向下探索五幕體驗',
      b2Title: '刷到的好店，\n一鍵收成照片牆',
      b2Body: '從 IG、小紅書、Threads 到抖音，分享連結就由 AI 免費辨識正確分店並保留原創作者出處。台北、上海到全球好店排成實景照片牆，想去與去過一眼分辨。',
      b3Title: '實景圓形圖釘，\n自動排好順路散步',
      b3Body: '地圖上直接看見店面與招牌菜圖釘，不必對著愛心猜店名。依生活圈自動排好 1 到 3 天步行路線，台灣、大陸到全球 73 城都能與旅伴共享。',
      tabMap: '實景圖釘',
      tabPlan: '順路行程',
      ch0: '封面',
      ch1: '照片牆',
      ch2: '圓釘地圖',
      ch3: '真實共識',
      ch4: '散步護照',
      b4Title: '跨平台真實共識，\n好評踩雷一次看',
      b4Body: '不收店家買榜、不混入灌水星等。Savvy 彙整跨平台創作者真實評價、缺點提醒與必點菜單並保留原文出處，進大陸更內建外卡實測與打車卡。',
      b5Title: '把每次造訪，\n收成你的散步護照',
      b5Body: '清楚分開想去與去過，每一次真實造訪都留下專屬花邊郵票與跨城足跡。繁簡英日韓五語支援，免費版存滿 15 處後所有收藏與印章永久保留。',
      ctaPreorder: 'App Store 免費預購',
      ctaTestflight: 'TestFlight 搶先試用',
      ctaPlans: '方案與常見問題',
      linkExplore: '逛全球 73 城無業配地圖',
      mDlTitle: '下載與預購 Savvy iOS',
      btnClose: '關閉',
      mDlLead: '目前提供 App Store 免費預購（上架日自動下載），也可以立刻加入 TestFlight 搶先版開始整理你的城市口袋名單。',
      mDlAppTitle: 'App Store 免費預購',
      mDlAppDesc: '上架當天自動安裝，免費存 15 處確認地點＋每日 10 次 Savvy AI，Pro 年訂享 7 天免費試用。',
      mDlAppCta: '前往 App Store 預購',
      mDlTfTitle: 'TestFlight 搶先試用',
      mDlTfDesc: '今天就在 iPhone 上體驗照片牆、實景圓形圖釘、跨平台真實共識與散步護照。',
      mDlTfCta: '開啟 TestFlight 邀請',
      mFootExplore: '免下載逛全球 73 城美食地圖',
      mInfoTitle: '透明方案與常見問題',
      planFreeTitle: 'Free 免費使用',
      free1: '最多收藏 15 處已確認地點＋每日 10 次 Savvy AI，存滿後資料永久保留',
      free2: 'IG、小紅書、Threads、抖音與網頁 AI 連結擷取完全免費',
      free3: '照片牆、實景圓形圖釘地圖、跨平台真實共識與散步郵票',
      free4: '繁中、簡中、英、日、韓五語支援，零業配廣告',
      pro1: '無上限地點收藏與跨城市完整散步護照檔案',
      pro2: '1 到 3 天多日順路步行排程與營業時段標註',
      pro3: '朋友共享清單與共同排行程',
      pro4: '年訂享 7 天免費試用（到期前提醒、隨時可取消），價格依 App Store 當地顯示為準',
      faqTitle: '常見問題',
      q1: '跟一般地圖 App 收藏清單有什麼差別？',
      a1: '一般導航地圖存了兩百個愛心之後往往忘記誰推薦、必點什麼。Savvy 永久保留原始貼文與創作者出處，彙整跨平台無業配好評與踩雷提醒，並用實景圖釘與散步郵票留住每次造訪。',
      q2: '支援台灣、大陸與海外城市嗎？',
      a2: '完整支援全球城市，特別針對台灣與大陸（IG、小紅書、Threads、抖音貼文解析、外卡付款實測與中文打車卡）做深度體驗優化。',
      q3: '免費版存滿 15 處地點後資料會被刪掉嗎？',
      a3: '完全不會。你所有的收藏店家、原文連結與去過印章都會永久完整保留，隨時可檢視整理，需要無上限空間時再升級即可。',
      footPrivacy: '隱私權政策',
      footSupport: '支援中心',
      mFootPlanner: '開啟網頁版行程工作台',
      footExplore: '73 城探索地圖',
      footMetro: '台北捷運美食',
      footShanghai: '上海地鐵美食',
      footTravel: '旅行攻略',
      footPosts: '城市貼文',
      footGuides: '收藏教學',
      footPlanner: '行程工作台',
      screens: {
        s2: '/landing/assets/app/b253-wall-zh.webp',
        s3Map: '/landing/assets/app/map-pins-zh.webp',
        s3Plan: '/landing/assets/app/trip-planner-zh.webp',
        s4: '/landing/assets/app/place-detail-zh.webp',
        s5: '/landing/assets/app/memory-walk-zh.webp',
      },
    },
    en: {
      docTitle: 'Savvy saved-place app: Keep food and travel finds on your map',
      toggleLabel: '繁中',
      navInfo: 'Plans & FAQ',
      navCta: 'Pre-Order Free',
      navExplore: 'Explore',
      navMetro: 'Metro Food',
      navTravel: 'Travel Guides',
      navPosts: 'City Posts',
      navPlanner: 'Planner',
      navGuidesMenu: 'Guides',
      coverSub: 'Turn saved links into places you actually walk.',
      coverScroll: 'Scroll through 5 scenes',
      b2Title: 'Save posts into one visual photo wall',
      b2Body: 'Share links from Instagram, Xiaohongshu, Threads, or Douyin. Free AI resolves the exact branch and keeps the creator link right beside every Taipei, Shanghai, or global spot.',
      b3Title: 'Real photo pins, grouped into walkable routes',
      b3Body: 'Spot storefronts and signature dishes right on your map instead of guessing between two hundred generic hearts. Auto-group 1 to 3 day walking loops across 73 global cities.',
      tabMap: 'Photo Pins',
      tabPlan: 'Walk Route',
      ch0: 'Cover',
      ch1: 'Photo Wall',
      ch2: 'Photo Pins',
      ch3: 'Consensus',
      ch4: 'Passport',
      b4Title: 'Unbiased social consensus, with real caveats',
      b4Body: 'Zero paid placements and zero inflated stars. Savvy distills cross-platform highlights, real caveats, must-order dishes, and original posts, plus China foreign-card notes and taxi cards.',
      b5Title: 'Collect every real visit in your walk passport',
      b5Body: 'Keep Want-to-Go separate from Visited, earning scalloped city stamps with every real stop. Available in 5 languages, with 15 free confirmed spots kept forever.',
      ctaPreorder: 'Pre-Order on App Store',
      ctaTestflight: 'Join TestFlight Beta',
      ctaPlans: 'Plans & FAQ',
      linkExplore: 'Explore 73 ad-free city maps',
      mDlTitle: 'Get Savvy for iOS',
      btnClose: 'Close',
      mDlLead: 'Pre-order free on the App Store for automatic launch-day download, or join TestFlight today to start building your pocket map.',
      mDlAppTitle: 'App Store Free Pre-Order',
      mDlAppDesc: 'Auto-installs on release day. Free for 15 confirmed places + 10 daily Savvy AI requests, with a 7-day free trial on Pro Annual.',
      mDlAppCta: 'Open App Store Pre-Order',
      mDlTfTitle: 'TestFlight Early Access',
      mDlTfDesc: 'Try the photo wall, circular photo pins, unbiased consensus, and walk passport on iPhone today.',
      mDlTfCta: 'Open TestFlight Invite',
      mFootExplore: 'Browse 73 ad-free city maps on the web',
      mInfoTitle: 'Transparent Plans & FAQ',
      planFreeTitle: 'Free Forever',
      free1: 'Save up to 15 confirmed places + 10 daily Savvy AI requests, kept permanently even when full',
      free2: 'Free AI link extraction for IG, Xiaohongshu, Threads, Douyin, and web',
      free3: 'Photo wall, real photo-pin map, unbiased consensus, and walk stamps',
      free4: '5 languages supported (ZH-Hant, ZH-Hans, EN, JA, KO) with zero ads',
      pro1: 'Unlimited saved places and full multi-city walk passport archive',
      pro2: 'Multi-day 1 to 3 day walkable route planner with opening-hour checks',
      pro3: 'Shared friend lists and collaborative route planning',
      pro4: '7-day free trial on Annual ($39.99/yr or $6.99/mo US base; localized in App Store) · cancel anytime',
      faqTitle: 'Frequently Asked Questions',
      q1: 'How is Savvy different from standard map saved lists?',
      a1: 'Standard navigation maps leave you with two hundred generic hearts and no memory of who recommended each place or what to order. Savvy keeps the original creator post attached, distills unbiased highlights and caveats, and marks every real visit with a scalloped city stamp.',
      q2: 'Does Savvy work in Taiwan, Mainland China, and worldwide?',
      a2: 'Yes. Savvy covers 73 curated cities and works worldwide, with deep optimization for Taiwan and Mainland China including Xiaohongshu, Douyin, Instagram, Threads extraction, foreign-card payment notes, and full-screen taxi cards.',
      q3: 'What happens when I reach 15 confirmed places on the Free plan?',
      a3: 'Nothing is ever deleted. All 15 saved places, original creator links, and visited city stamps stay permanently accessible; upgrade to Savvy Pro (with a 7-day free trial on Annual) only if you want unlimited capacity.',
      footPrivacy: 'Privacy Policy',
      footSupport: 'Support',
      mFootPlanner: 'Open web trip planner',
      footExplore: '73 City Maps',
      footMetro: 'Taipei MRT Food',
      footShanghai: 'Shanghai Metro Food',
      footTravel: 'Travel Guides',
      footPosts: 'City Posts',
      footGuides: 'Saving Guides',
      footPlanner: 'Trip Planner',
      screens: {
        s2: '/landing/assets/app/b253-wall-en.webp',
        s3Map: '/landing/assets/app/map-pins-en.webp',
        s3Plan: '/landing/assets/app/trip-planner-en.webp',
        s4: '/landing/assets/app/place-detail-en.webp',
        s5: '/landing/assets/app/memory-walk-en.webp',
      },
    },
  };

  function resolveInitialLang() {
    const q = (params.get('lang') || '').toLowerCase();
    if (q === 'en' || q.startsWith('en-')) return 'en';
    if (q === 'zh' || q.startsWith('zh-')) return 'zh';
    try {
      const saved = window.localStorage.getItem('savvy-parallax-lang');
      if (saved === 'en' || saved === 'zh') return saved;
    } catch (_) {}
    return 'zh';
  }

  let currentLang = options.language || resolveInitialLang();
  let currentApp3Tab = 'map';

  const header = document.getElementById('corner-header');
  const scrubber = document.getElementById('story-scrubber');
  const scrubPill = document.getElementById('scrub-pill');
  const scrubBtns = Array.from(document.querySelectorAll('#story-scrubber [data-chapter]'));
  const chapterTriggers = Array.from(document.querySelectorAll('[data-chapter]'));
  const coverActions = document.getElementById('cover-actions');
  const coverScrollCue = document.getElementById('cover-scroll-cue');
  const app3Switch = document.getElementById('app3-switch');
  const app3Pill = document.getElementById('app3-pill');
  const app3Btns = Array.from(document.querySelectorAll('[data-app3-tab]'));
  const CHAPTER_STOPS = [0, 0.28, 0.50, 0.72, 0.96];
  const loader = document.getElementById('stage-loader');
  const track = document.getElementById('top');

  function syncSlidingPill(container, pill, activeBtn) {
    if (!container || !pill || !activeBtn) return;
    const x = activeBtn.offsetLeft;
    const w = activeBtn.offsetWidth;
    if (w <= 0) return;
    pill.style.width = `${w}px`;
    pill.style.transform = `translate3d(${x}px, 0, 0)`;
    pill.classList.add('is-ready');
  }

  const scenes = {
    1: document.getElementById('scene-1'),
    2: document.getElementById('scene-2'),
    3: document.getElementById('scene-3'),
    4: document.getElementById('scene-4'),
    5: document.getElementById('scene-5'),
  };

  const layers = {
    s1Scene: document.getElementById('s1-scene'),
    coverPlane: document.getElementById('cover-title-plane'),
    s1Mid: document.getElementById('s1-mid'),
    s1Near: document.getElementById('s1-near'),

    s2Scene: document.getElementById('s2-scene'),
    s2Mid: document.getElementById('s2-mid'),
    s2Near: document.getElementById('s2-near'),

    s3Scene: document.getElementById('s3-scene'),
    s3Mid: document.getElementById('s3-mid'),
    s3Near: document.getElementById('s3-near'),

    s4Scene: document.getElementById('s4-scene'),
    s4Mid: document.getElementById('s4-mid'),
    s4Near: document.getElementById('s4-near'),

    s5Scene: document.getElementById('s5-scene'),
    s5Mid: document.getElementById('s5-mid'),
    s5Near: document.getElementById('s5-near'),

    w12: document.getElementById('wipe-12'),
    w23: document.getElementById('wipe-23'),
    w34: document.getElementById('wipe-34'),
    w45L: document.getElementById('wipe-45-left'),
    w45R: document.getElementById('wipe-45-right'),
  };

  const beats = {
    2: document.getElementById('beat-2'),
    3: document.getElementById('beat-3'),
    4: document.getElementById('beat-4'),
    5: document.getElementById('beat-5'),
  };

  const appStages = {
    2: document.getElementById('app-2'),
    3: document.getElementById('app-3'),
    4: document.getElementById('app-4'),
    5: document.getElementById('app-5'),
  };

  const appImgs = {
    2: document.getElementById('app-2-img'),
    3: document.getElementById('app-3-img'),
    4: document.getElementById('app-4-img'),
    5: document.getElementById('app-5-img'),
  };

  const tiltFrames = Array.from(document.querySelectorAll('[data-tilt-frame]'));

  const T12 = [0.14, 0.21];
  const T23 = [0.36, 0.43];
  const T34 = [0.58, 0.65];
  const T45 = [0.80, 0.88];

  let targetP = 0;
  let currentP = 0;
  let ptrX = 0;
  let ptrY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;
  let rafId = 0;

  function clamp01(v) {
    if (!Number.isFinite(v)) return 0;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function prog(p, a, b) {
    if (b <= a) return p >= b ? 1 : 0;
    return clamp01((p - a) / (b - a));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function setTransform(el, txPct, tyPct, scale = 1, blurPx = 0) {
    if (!el) return;
    el.style.transform = `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`;
    el.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
  }

  function setActive(sceneEl, active) {
    if (!sceneEl) return;
    sceneEl.classList.toggle('is-active', active);
    sceneEl.setAttribute('aria-hidden', active ? 'false' : 'true');
  }

  function setLayerVisible(el, visible) {
    if (!el) return;
    el.style.visibility = visible ? 'visible' : 'hidden';
  }

  function setBeat(el, opacity, tyPx, interactive) {
    if (!el) return;
    const vis = opacity > 0.02;
    el.classList.toggle('is-visible', vis);
    el.classList.toggle('is-interactive', vis && interactive);
    el.setAttribute('aria-hidden', vis ? 'false' : 'true');
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = `translate3d(0, ${tyPx.toFixed(1)}px, 0)`;
  }

  function setAppStage(el, opacity, txPx, tyPx, interactive) {
    if (!el) return;
    const vis = opacity > 0.02;
    el.classList.toggle('is-visible', vis);
    el.classList.toggle('is-interactive', vis && interactive);
    el.setAttribute('aria-hidden', vis ? 'false' : 'true');
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = `translate3d(${txPx.toFixed(1)}px, ${tyPx.toFixed(1)}px, 0)`;
  }

  function applyLanguage(lang) {
    const dict = I18N[lang] || I18N.zh;
    currentLang = lang === 'en' ? 'en' : 'zh';
    if (!onLanguageChange) {
      document.documentElement.lang = currentLang === 'en' ? 'en' : 'zh-Hant';
      document.title = dict.docTitle;
    }

    const toggleBtn = document.getElementById('lang-toggle');
    if (toggleBtn) toggleBtn.textContent = dict.toggleLabel;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && dict[key] !== undefined) {
        el.textContent = dict[key];
      }
    });

    const guideHrefs = currentLang === 'en'
      ? {
          explore: '/explore?lang=en',
          metro: '/metro?lang=en',
          shanghai: '/shanghai?lang=en',
          travel: '/en/travel',
          posts: '/zh-tw/posts?lang=en',
          guides: '/zh-tw/guides',
          planner: '/explore?tab=planner&lang=en',
        }
      : {
          explore: '/explore',
          metro: '/metro',
          shanghai: '/shanghai',
          travel: '/zh-tw/travel',
          posts: '/zh-tw/posts',
          guides: '/zh-tw/guides',
          planner: '/explore?tab=planner',
        };
    document.querySelectorAll('[data-guide-link]').forEach((link) => {
      const k = link.getAttribute('data-guide-link');
      if (k && guideHrefs[k]) link.setAttribute('href', guideHrefs[k]);
    });

    if (appImgs[2]) appImgs[2].src = dict.screens.s2;
    if (appImgs[3]) {
      appImgs[3].src = currentApp3Tab === 'plan' ? dict.screens.s3Plan : dict.screens.s3Map;
    }
    if (appImgs[4]) appImgs[4].src = dict.screens.s4;
    if (appImgs[5]) appImgs[5].src = dict.screens.s5;

    try {
      window.localStorage.setItem('savvy-parallax-lang', currentLang);
    } catch (_) {}

    requestAnimationFrame(() => {
      syncSlidingPill(scrubber, scrubPill, scrubber && scrubber.querySelector('.scrub-btn.is-active'));
      syncSlidingPill(app3Switch, app3Pill, app3Switch && app3Switch.querySelector('.app-switch-btn.is-active'));
    });
  }

  function render(p, mouseX, mouseY) {
    const motion = prefersReduced ? 0 : 1;
    const mx = motion * mouseX;
    const my = motion * mouseY;

    if (motion && !isCoarsePointer && !isScreenshot) {
      const rotY = (mx * 5.2).toFixed(2);
      const rotX = (-my * 3.8).toFixed(2);
      const tf = `perspective(1200px) rotateY(${rotY}deg) rotateX(${rotX}deg)`;
      for (const fr of tiltFrames) fr.style.transform = tf;
    } else {
      for (const fr of tiltFrames) fr.style.transform = 'none';
    }

    const showScrubber = p > 0.035;
    const isDarkTheme = p >= (T34[0] + T34[1]) * 0.5;
    const theme = isDarkTheme ? 'dark' : 'light';
    header.setAttribute('data-theme', theme);

    if (scrubber) {
      scrubber.classList.toggle('is-visible', showScrubber);
      scrubber.setAttribute('data-theme', theme);
      if (showScrubber) {
        scrubber.removeAttribute('inert');
      } else {
        scrubber.setAttribute('inert', '');
      }
      const activeChapter =
        p >= 0.841 ? 4 : p >= 0.615 ? 3 : p >= 0.395 ? 2 : p >= 0.175 ? 1 : 0;
      scrubBtns.forEach((b, i) => b.classList.toggle('is-active', i === activeChapter));
      syncSlidingPill(scrubber, scrubPill, scrubBtns[activeChapter]);
    }
    syncSlidingPill(app3Switch, app3Pill, app3Switch && app3Switch.querySelector('.app-switch-btn.is-active'));

    const t12 = prog(p, T12[0], T12[1]);
    const t23 = prog(p, T23[0], T23[1]);
    const t34 = prog(p, T34[0], T34[1]);
    const t45 = prog(p, T45[0], T45[1]);

    const inT12 = p >= T12[0] && p < T12[1];
    const inT23 = p >= T23[0] && p < T23[1];
    const inT34 = p >= T34[0] && p < T34[1];
    const inT45 = p >= T45[0] && p < T45[1];

    const s1Active = p < T12[1];
    const s2Active = p >= T12[0] && p < T23[1];
    const s3Active = p >= T23[0] && p < T34[1];
    const s4Active = p >= T34[0] && p < 0.841;
    const s5Active = p >= 0.841;

    setActive(scenes[1], s1Active);
    setActive(scenes[2], s2Active);
    setActive(scenes[3], s3Active);
    setActive(scenes[4], s4Active);
    setActive(scenes[5], s5Active);

    // Scene 1: Screenprint East Asian arcade & lane cover
    if (s1Active) {
      const sp = prog(p, 0, T12[1]);
      scenes[1].style.zIndex = '1';
      scenes[1].style.clipPath = 'none';

      setTransform(
        layers.s1Scene,
        lerp(0, -1.6 * motion, sp) + mx * 0.65,
        lerp(0, -0.8 * motion, sp) + my * 0.45,
        lerp(1.02, 1.07 * motion + (1 - motion) * 1.02, sp)
      );

      const titleFade = 1 - easeOut(prog(p, 0.012, 0.052));
      const titleTy = lerp(0, -6.5 * motion, prog(p, 0, 0.06));
      layers.coverPlane.style.opacity = titleFade.toFixed(3);
      layers.coverPlane.style.visibility = titleFade > 0.01 ? 'visible' : 'hidden';
      layers.coverPlane.style.transform = `translate3d(${(mx * -0.9).toFixed(3)}%, ${(titleTy + my * -0.6).toFixed(3)}%, 0)`;
      const coverInteractive = titleFade > 0.45;
      if (coverActions) coverActions.style.pointerEvents = coverInteractive ? 'auto' : 'none';
      if (coverScrollCue) coverScrollCue.style.pointerEvents = coverInteractive ? 'auto' : 'none';

      // s1-mid counter & lantern anchored tightly into bottom-right bleed
      const midTx = Math.max(2.6, lerp(2.8, 12.8 * motion + 2.8, sp) - mx * 1.4);
      const midTy = Math.max(2.4, lerp(2.6, 10.5 * motion + 2.6, sp) - my * 1.0);
      setLayerVisible(layers.s1Mid, !(inT12 && t12 > 0.55));
      setTransform(layers.s1Mid, midTx, midTy, lerp(1.03, 1.08, sp * motion));

      // s1-near striped vermilion awning: shifted slightly up & scaled so rod bleeds off top/sides
      const nearLift = easeInOut(prog(p, 0.02, 0.145));
      const nearTx = Math.min(0, lerp(0, -16 * motion, nearLift) - mx * 2.1);
      const nearTy = Math.min(-3.4, lerp(-3.6, -34 * motion - 3.6, nearLift) - my * 1.5);
      const nearBlur = nearLift > 0.15 && nearLift < 0.95 ? nearLift * 2.4 : 0;
      setLayerVisible(layers.s1Near, !inT12);
      setTransform(layers.s1Near, nearTx, nearTy, 1.08, nearBlur);
    }

    // Scene 2: Sunlit morning cafe interior
    if (s2Active) {
      const sp = prog(p, T12[0], T23[1]);
      scenes[2].style.zIndex = inT12 ? '2' : '1';
      if (inT12) {
        const w12Tx = lerp(60, -60, easeInOut(t12));
        const wipePct = Math.max(0, Math.min(100, 50 + w12Tx));
        scenes[2].style.clipPath = `inset(0 0 0 ${wipePct.toFixed(2)}%)`;
      } else {
        scenes[2].style.clipPath = 'none';
      }

      setTransform(
        layers.s2Scene,
        lerp(1.4 * motion, -1.6 * motion, sp) + mx * 0.65,
        lerp(0.5 * motion, -0.6 * motion, sp) + my * 0.45,
        lerp(1.04, 1.09, sp * motion)
      );

      // s2-mid ceramic olive vase grounded at lower-left foreground
      const s2MidTx = lerp(-1.2 - 2.5 * motion, -1.2, prog(p, T12[1], 0.34)) - mx * 1.4;
      const s2MidTy = Math.max(4.5, lerp(8.5 * motion + 4.8, 5.2, prog(p, T12[1], 0.34)) - my * 0.9);
      setLayerVisible(layers.s2Mid, !(inT23 && t23 > 0.55));
      setTransform(layers.s2Mid, s2MidTx, s2MidTy, 1.02);

      const s2NearTx = lerp(2.6 * motion, -2.0 * motion, sp) - mx * 2.0;
      const s2NearTy = Math.max(0, lerp(2.2 * motion, 0.2, sp) - my * 1.3);
      setLayerVisible(layers.s2Near, !inT12 && !inT23);
      setTransform(layers.s2Near, s2NearTx, s2NearTy, 1.04);
    }

    // Scene 3: Elevated terracotta rooftops & walking boulevards
    if (s3Active) {
      const sp = prog(p, T23[0], T34[1]);
      scenes[3].style.zIndex = inT23 ? '2' : '1';
      if (inT23) {
        const w23Tx = lerp(64, -64, easeInOut(t23));
        const wipePct = Math.max(0, Math.min(100, 50 + w23Tx));
        scenes[3].style.clipPath = `inset(0 0 0 ${wipePct.toFixed(2)}%)`;
      } else {
        scenes[3].style.clipPath = 'none';
      }

      setTransform(
        layers.s3Scene,
        lerp(1.2 * motion, -1.4 * motion, sp) + mx * 0.65,
        lerp(-0.4 * motion, 1.4 * motion, sp) + my * 0.45,
        lerp(1.03, 1.08, sp * motion)
      );

      const s3MidTx = Math.min(0, lerp(-5.5 * motion, -0.5, prog(p, T23[1], 0.56)) - mx * 1.5);
      const s3MidTy = Math.max(0, lerp(5.0 * motion, 0.5, prog(p, T23[1], 0.56)) - my * 1.0);
      setLayerVisible(layers.s3Mid, !(inT34 && t34 > 0.55));
      setTransform(layers.s3Mid, s3MidTx, s3MidTy, 1.02);

      // s3-near wrought-iron balcony & sycamore foliage anchored flush off top-left
      const s3NearTx = Math.min(-2.4, lerp(-2.8, -10.5 * motion - 2.8, sp) - mx * 2.2);
      const s3NearTy = Math.min(-3.2, lerp(-3.6, -10 * motion - 3.6, sp) - my * 1.4);
      setLayerVisible(layers.s3Near, !inT23 && !inT34);
      setTransform(layers.s3Near, s3NearTx, s3NearTy, 1.07);
    }

    // Scene 4: Dusk night-market stalls through screenprint car window
    if (s4Active) {
      const sp = prog(p, T34[0], T45[0]);
      scenes[4].style.zIndex = inT34 ? '2' : '1';
      if (inT34) {
        const w34Ty = lerp(70, -70, easeInOut(t34));
        const wipePct = Math.max(0, Math.min(100, 50 + w34Ty));
        scenes[4].style.clipPath = `inset(${wipePct.toFixed(2)}% 0 0 0)`;
      } else {
        scenes[4].style.clipPath = 'none';
      }

      setTransform(
        layers.s4Scene,
        lerp(2.2 * motion, -2.2 * motion, sp) + mx * 0.75,
        lerp(0.4 * motion, -0.4 * motion, sp) + my * 0.45,
        lerp(1.05, 1.1, sp * motion)
      );

      const s4MidTx = Math.min(0, lerp(-4.0 * motion, -0.4, prog(p, T34[1], 0.78)) - mx * 1.4);
      const s4MidTy = Math.max(0, lerp(3.5 * motion, 0.4, prog(p, T34[1], 0.78)) - my * 0.9);
      setLayerVisible(layers.s4Mid, !inT45);
      setTransform(layers.s4Mid, s4MidTx, s4MidTy, 1.02);

      setLayerVisible(layers.s4Near, !inT34);
      setTransform(layers.s4Near, -mx * 1.6, -my * 1.1, 1.04);
    }

    // Scene 5: Late-night screenprint tea-bar & stamp passport finale
    if (s5Active) {
      const sp = prog(p, 0.841, 1.0);
      scenes[5].style.zIndex = '1';
      scenes[5].style.clipPath = 'none';

      setTransform(
        layers.s5Scene,
        lerp(-0.8 * motion, 0.6 * motion, sp) + mx * 0.55,
        lerp(0.6 * motion, -0.4 * motion, sp) + my * 0.35,
        lerp(1.04, 1.01, sp * motion)
      );

      // s5-mid passport desk shifted right/down so outer cream bleed stays off-viewport
      const s5MidTx = Math.max(3.0, lerp(7.5 * motion + 3.2, 3.2, easeOut(sp)) - mx * 1.3);
      const s5MidTy = Math.max(3.2, lerp(6.8 * motion + 3.4, 3.4, easeOut(sp)) - my * 0.9);
      setLayerVisible(layers.s5Mid, true);
      setTransform(layers.s5Mid, s5MidTx, s5MidTy, 1.05);

      setLayerVisible(layers.s5Near, !inT45);
      setTransform(layers.s5Near, lerp(2.2 * motion, 0, easeOut(sp)) - mx * 1.9, -1.5 - my * 1.2, 1.04);
    }

    // Physical Transition Wipes
    if (inT12) {
      const wt = easeInOut(t12);
      setLayerVisible(layers.w12, true);
      setTransform(layers.w12, lerp(60, -60, wt), 0, 1.16);
    } else {
      setLayerVisible(layers.w12, false);
    }

    if (inT23) {
      const wt = easeInOut(t23);
      setLayerVisible(layers.w23, true);
      setTransform(layers.w23, lerp(64, -64, wt), 0, 1.06);
    } else {
      setLayerVisible(layers.w23, false);
    }

    if (inT34) {
      const wt = easeInOut(t34);
      setLayerVisible(layers.w34, true);
      setTransform(layers.w34, 0, lerp(70, -70, wt), 1.06);
    } else {
      setLayerVisible(layers.w34, false);
    }

    if (inT45) {
      let doorOpen = 1;
      if (p < 0.838) {
        doorOpen = 1 - easeInOut(prog(p, 0.80, 0.838));
      } else if (p <= 0.844) {
        doorOpen = 0;
      } else {
        doorOpen = easeInOut(prog(p, 0.844, 0.88));
      }
      // Left 0..51.17% & Right 48.80..99.97% already overlap 2.37% at 0%
      const shiftPct = lerp(-0.5, 56, doorOpen);
      setLayerVisible(layers.w45L, true);
      setLayerVisible(layers.w45R, true);
      setTransform(layers.w45L, -shiftPct, 0, 1.06);
      setTransform(layers.w45R, shiftPct, 0, 1.06);
    } else {
      setLayerVisible(layers.w45L, false);
      setLayerVisible(layers.w45R, false);
    }

    // Story Beats & Real Savvy iOS App Floating Showcases
    const b2In = easeOut(prog(p, 0.215, 0.245));
    const b2Out = 1 - easeOut(prog(p, 0.33, 0.358));
    const b2Op = Math.min(b2In, b2Out);
    setBeat(beats[2], b2Op, lerp(18, 0, b2In) + lerp(0, -14, 1 - b2Out), false);
    setAppStage(appStages[2], b2Op, -mx * 16, lerp(28, -10, prog(p, 0.215, 0.358)) - my * 12, false);

    const b3In = easeOut(prog(p, 0.435, 0.465));
    const b3Out = 1 - easeOut(prog(p, 0.55, 0.578));
    const b3Op = Math.min(b3In, b3Out);
    setBeat(beats[3], b3Op, lerp(18, 0, b3In) + lerp(0, -14, 1 - b3Out), false);
    setAppStage(appStages[3], b3Op, -mx * 16, lerp(28, -10, prog(p, 0.435, 0.578)) - my * 12, true);

    const b4In = easeOut(prog(p, 0.655, 0.685));
    const b4Out = 1 - easeOut(prog(p, 0.77, 0.798));
    const b4Op = Math.min(b4In, b4Out);
    setBeat(beats[4], b4Op, lerp(18, 0, b4In) + lerp(0, -14, 1 - b4Out), false);
    setAppStage(appStages[4], b4Op, -mx * 16, lerp(28, -10, prog(p, 0.655, 0.798)) - my * 12, false);

    const b5In = easeOut(prog(p, 0.885, 0.925));
    setBeat(beats[5], b5In, lerp(20, 0, b5In), true);
    setAppStage(appStages[5], b5In, -mx * 14, lerp(26, 0, b5In) - my * 10, false);
  }

  function readScrollP() {
    const maxScroll = Math.max(1, (track ? track.offsetHeight : document.body.scrollHeight) - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function tick() {
    rafId = 0;
    const lerpRate = prefersReduced ? 1 : 0.14;
    currentP += (targetP - currentP) * lerpRate;
    smoothPtrX += (ptrX - smoothPtrX) * 0.08;
    smoothPtrY += (ptrY - smoothPtrY) * 0.08;

    if (Math.abs(targetP - currentP) < 0.00015) currentP = targetP;
    if (Math.abs(ptrX - smoothPtrX) < 0.0005) smoothPtrX = ptrX;
    if (Math.abs(ptrY - smoothPtrY) < 0.0005) smoothPtrY = ptrY;

    render(currentP, smoothPtrX, smoothPtrY);

    if (
      Math.abs(targetP - currentP) > 0.00015 ||
      Math.abs(ptrX - smoothPtrX) > 0.0005 ||
      Math.abs(ptrY - smoothPtrY) > 0.0005
    ) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function scheduleTick() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function setupInteractions() {
    const navMenu = document.getElementById('nav-menu');
    document.querySelectorAll('[data-open-modal]').forEach((btn) => {
      listen(btn, 'click', () => {
        if (navMenu) navMenu.open = false;
        const id = btn.getAttribute('data-open-modal');
        const dlg = id && document.getElementById(id);
        if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
          dlg.showModal();
        }
      });
    });

    if (navMenu) {
      listen(document, 'click', (ev) => {
        if (navMenu.open && !navMenu.contains(ev.target)) navMenu.open = false;
      });
      listen(document, 'keydown', (ev) => {
        if (ev.key === 'Escape' && navMenu.open) navMenu.open = false;
      });
    }

    document.querySelectorAll('dialog.savvy-dialog').forEach((dlg) => {
      dlg.querySelectorAll('[data-close-modal]').forEach((closeBtn) => {
        listen(closeBtn, 'click', () => dlg.close());
      });
      listen(dlg, 'click', (ev) => {
        if (ev.target === dlg) dlg.close();
      });
    });

    document.querySelectorAll('[data-scroll-top]').forEach((link) => {
      listen(link, 'click', (ev) => {
        ev.preventDefault();
        window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
      });
    });

    const langBtn = document.getElementById('lang-toggle');
    if (langBtn) {
      listen(langBtn, 'click', () => {
        const next = currentLang === 'zh' ? 'en' : 'zh';
        if (onLanguageChange) onLanguageChange(next);
        applyLanguage(next);
      });
    }

    app3Btns.forEach((btn) => {
      listen(btn, 'click', () => {
        currentApp3Tab = btn.getAttribute('data-app3-tab') || 'map';
        app3Btns.forEach((b) => b.classList.toggle('is-active', b === btn));
        syncSlidingPill(app3Switch, app3Pill, btn);
        applyLanguage(currentLang);
      });
    });

    chapterTriggers.forEach((btn) => {
      listen(btn, 'click', () => {
        const idx = parseInt(btn.getAttribute('data-chapter') || '0', 10);
        const stopP = CHAPTER_STOPS[idx] ?? 0;
        const maxScroll = Math.max(1, (track ? track.offsetHeight : document.body.scrollHeight) - window.innerHeight);
        window.scrollTo({ top: Math.round(stopP * maxScroll), behavior: prefersReduced ? 'auto' : 'smooth' });
      });
    });
  }

  function waitForImages(imgList, timeoutMs = 6000) {
    const waits = imgList.filter(Boolean).map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    });
    return Promise.race([
      Promise.all(waits),
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  }

  function warmDecodeRemaining() {
    const offscreen = Array.from(document.querySelectorAll('img.layer, img.wipe-layer')).filter(
      (img) => !img.closest('#scene-1')
    );
    let idx = 0;
    function next() {
      if (signal?.aborted || idx >= offscreen.length) return;
      const img = offscreen[idx++];
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => setTimeout(next, 60));
      } else {
        setTimeout(next, 60);
      }
    }
    setTimeout(next, 200);
  }

  async function boot() {
    applyLanguage(currentLang);
    setupInteractions();

    if (isScreenshot) {
      document.body.classList.add('screenshot-mode');
      const pVal = paramP !== null ? paramP : 0;
      currentP = pVal;
      targetP = pVal;
      render(pVal, 0, 0);

      const visibleImgs = Array.from(document.querySelectorAll('img')).filter((img) => {
        if (img.closest('dialog:not([open])')) return false;
        const cs = getComputedStyle(img);
        if (cs.visibility === 'hidden' || cs.display === 'none') return false;
        const sc = img.closest('.scene');
        if (sc && !sc.classList.contains('is-active')) return false;
        const fig = img.closest('.app-stage');
        if (fig && !fig.classList.contains('is-visible')) return false;
        return true;
      });
      await Promise.all([
        waitForImages(visibleImgs, 15000),
        document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve(),
      ]);
      render(pVal, 0, 0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = 'screenshot-ready';
        });
      });
      return;
    }

    const syncRestoredScroll = () => {
      if (paramP !== null) return;
      const restoredP = readScrollP();
      currentP = restoredP;
      targetP = restoredP;
      render(currentP, smoothPtrX, smoothPtrY);
    };

    if (paramP !== null) {
      const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
      window.scrollTo(0, Math.round(paramP * maxScroll));
      currentP = paramP;
      targetP = paramP;
      render(currentP, 0, 0);
    } else {
      syncRestoredScroll();
    }

    listen(window,
      'scroll',
      () => {
        targetP = readScrollP();
        scheduleTick();
      },
      { passive: true }
    );

    listen(window, 'pageshow', (ev) => {
      if (ev.persisted) syncRestoredScroll();
    });

    await waitForImages([layers.s1Scene, layers.s1Mid, layers.s1Near], 5500);
    if (signal?.aborted) return;
    syncRestoredScroll();
    if (loader) loader.classList.add('is-hidden');
    warmDecodeRemaining();

    listen(window, 'resize', () => {
      targetP = readScrollP();
      currentP = targetP;
      render(currentP, smoothPtrX, smoothPtrY);
      syncSlidingPill(scrubber, scrubPill, scrubber && scrubber.querySelector('.scrub-btn.is-active'));
      syncSlidingPill(app3Switch, app3Pill, app3Switch && app3Switch.querySelector('.app-switch-btn.is-active'));
    });

    if (!prefersReduced && !isCoarsePointer) {
      listen(window,
        'pointermove',
        (ev) => {
          ptrX = (ev.clientX / window.innerWidth - 0.5) * 2;
          ptrY = (ev.clientY / window.innerHeight - 0.5) * 2;
          scheduleTick();
        },
        { passive: true }
      );
      listen(window, 'pointerleave', () => {
        ptrX = 0;
        ptrY = 0;
        scheduleTick();
      });
    }
  }

  signal?.addEventListener('abort', () => cancelAnimationFrame(rafId), { once: true });
  boot();
}

// Keep the original <script defer> entry point without mounting during a Next import.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = mountSavvyPoster;
} else {
  mountSavvyPoster();
}
