(() => {
  const select = document.querySelector('#workspace-language');
  const key = 'savvy.workspace.locale';
  const roots = ['title', '.skip', '.appbar', '#workspace', '.shellfoot', '.waitlist-dialog'].map(selector => document.querySelector(selector));
  const validLangs = new Set(['zh-Hant', 'zh-Hans', 'en', 'ja', 'ko']);
  const langParamPaths = new Set(['/explore', '/metro', '/shanghai', '/privacy', '/support', '/about', '/contact', '/docs']);

  function normalizeLanguage(raw) {
    if (!raw) return null;
    const trimmed = String(raw).trim();
    if (validLangs.has(trimmed)) return trimmed;
    const lower = trimmed.toLowerCase().replace(/_/g, '-');
    if (lower === 'zh-hant' || lower === 'zh-tw' || lower === 'zh-hk' || lower === 'zh-mo') return 'zh-Hant';
    if (lower === 'zh-hans' || lower === 'zh-cn' || lower === 'zh-sg') return 'zh-Hans';
    if (lower === 'en' || lower.startsWith('en-')) return 'en';
    if (lower === 'ja' || lower === 'jp' || lower.startsWith('ja-')) return 'ja';
    if (lower === 'ko' || lower === 'kr' || lower.startsWith('ko-')) return 'ko';
    return null;
  }

  // Columns: zh-Hant|zh-Hans|en|ja|ko
  const copy = new Map();
  for (const line of `
指南與支援|指南与支持|Guides and support|ガイドとサポート|가이드 및 지원
創作者地圖|创作者地图|Creator map|クリエイターマップ|크리에이터 지도
無業配創作者地圖 →|无广创作者地图 →|Ad-free creator map →|PRなしのクリエイターマップ →|광고 없는 크리에이터 지도 →
旅行攻略|旅行攻略|Travel guides|旅行ガイド|여행 가이드
城市貼文|城市帖子|City posts|街の投稿|도시 포스트
收藏整理|收藏整理|Saving places|保存の整理|장소 정리
捷運美食|地铁美食|Metro food|駅グルメ|지하철 맛집
圖鑑檢視|图鉴视图|Atlas views|図鑑ビュー|도감 보기
城市|城市|Cities|都市|도시
Savvy 美食地圖收藏 App｜把想去的地方存成地圖|Savvy 美食地图收藏 App｜把想去的地方存成地图|Savvy saved-place app — Keep food and travel finds on your map|Savvy グルメマップ保存アプリ｜行きたいお店を地図に保存|Savvy 맛집 지도 저장 앱｜가고 싶은 곳을 지도로 저장
Savvy 美食地圖收藏 App|Savvy 美食地图收藏 App|Savvy saved-place app|Savvy グルメマップ保存アプリ|Savvy 맛집 지도 저장 앱
捷運美食地圖|地铁美食地图|Metro food map|駅グルメマップ|지하철 맛집 지도
這座城市目前沒有捷運美食攻略。|这座城市目前没有地铁美食攻略。|There are no metro food guides for this city yet.|この都市の駅グルメガイドはまだありません。|이 도시에는 아직 지하철 맛집 가이드가 없습니다.
查看全部捷運美食攻略 →|查看全部地铁美食攻略 →|Browse all metro food guides →|すべての駅グルメガイドを見る →|모든 지하철 맛집 가이드 보기 →
查看全部上海地鐵美食攻略 →|查看全部上海地铁美食攻略 →|Browse all Shanghai metro food guides →|上海地下鉄グルメガイドをすべて見る →|상하이 지하철 맛집 가이드 모두 보기 →
台北捷運美食站點目錄|台北捷运美食站点目录|Taipei Metro food station directory|台北MRT駅グルメ一覧|타이베이 MRT 맛집 역 목록
上海地鐵美食站點目錄|上海地铁美食站点目录|Shanghai Metro food station directory|上海地下鉄駅グルメ一覧|상하이 지하철 맛집 역 목록
隱私|隐私|Privacy|プライバシー|개인정보
支援|支持|Support|サポート|지원
攻略與原文|攻略与原文|Guides & original posts|ガイドと元投稿|가이드 및 원문
攻略索引|攻略索引|Guide index|ガイド一覧|가이드 목록
原文索引|原文索引|Posts index|投稿一覧|원문 목록
依內容類型篩選|按内容类型筛选|Filter by content type|コンテンツ種別で絞り込む|콘텐츠 유형별 필터
Threads 原文 ↗|Threads 原文 ↗|Original on Threads ↗|Threads の元投稿 ↗|Threads 원문 ↗
跳到內容|跳到内容|Skip to content|コンテンツへスキップ|본문으로 건너뛰기
Savvy 首頁|Savvy 首页|Savvy home|Savvy ホーム|Savvy 홈
主導覽|主导航|Main navigation|メインナビゲーション|주 메뉴
選單|菜单|Menu|メニュー|메뉴
深色模式|深色模式|Dark mode|ダークモード|다크 모드
日夜|日夜|Theme|テーマ|테마
語言|语言|Language|言語|언어
Savvy 社群|Savvy 社交账号|Savvy on social media|Savvy 公式SNS|Savvy 공식 SNS
小紅書|小红书|RedNote|RED（小紅書）|샤오홍슈
預購 iOS App|预订 iOS App|Pre-Order App|Appを予約|앱 사전 예약
加入 Savvy TestFlight 搶先測試|加入 Savvy TestFlight 抢先测试|Join Savvy TestFlight & Pre-Order|Savvy TestFlight・先行予約|Savvy TestFlight & 사전 예약
取得 TestFlight 連結|获取 TestFlight 链接|Get TestFlight Link|TestFlight リンクを受け取る|TestFlight 링크 받기
加入測試名單|加入测试名单|Get early access|先行アクセスに登録|얼리 액세스 신청
把想去的地方，排進下一趟行程。|把想去的地方，排进下一趟行程。|Turn places you save into places you go.|保存した場所を、次の旅プランへ。|저장한 장소를 다음 여행 일정으로.
滑到一家想吃的店？把貼文連結分享給 Savvy，確認是哪一家，再存到自己的地圖。免費版可保存 15 個地點且 AI 地點擷取免費開放，Pro 版無上限（年訂享 7 天試用）。|刷到一家想吃的店？把帖子链接分享给 Savvy，确认是哪一家，再存到自己的地图。免费版可保存 15 个地点且 AI 地点提取免费开放，Pro 版无上限（年订享 7 天试用）。|Found somewhere you want to eat? Share the post with Savvy, confirm the spot, and save it to your map. Free keeps 15 saved places with free AI place extraction; Pro unlocks unlimited places with a 7-day annual free trial.|気になるお店を見つけたら、投稿リンクを Savvy に共有してお店を確認し、自分の地図に保存。無料版は15か所まで保存可能で AI 場所抽出も無料、Pro 版は無制限（年額7日間無料試用）です。|가고 싶은 가게를 발견했다면 게시물 링크를 Savvy에 공유해 지점을 확인하고 내 지도에 저장하세요. 무료 플랜은 15곳 저장과 AI 장소 추출을 무료로 제공하며, Pro는 무제한(연간 7일 무료 체험)입니다.
前往 App Store 下載 Savvy|前往 App Store 下载 Savvy|Download Savvy on the App Store|App Store で Savvy をダウンロード|App Store에서 Savvy 다운로드
2026 美食地圖 App 比較|2026 美食地图 App 对比|2026 food-map app comparison|2026年 グルメマップアプリ比較|2026 맛집 지도 앱 비교
App 介面示意|App 界面预览|App preview|アプリ画面プレビュー|앱 미리보기
Savvy 收藏清單：把美食與旅行地點集中收藏。|Savvy 收藏列表：把美食与旅行地点集中收藏。|Savvy Saved: collect your food and travel finds in one place.|Savvy 保存リスト：グルメや旅先スポットをまとめて管理。|Savvy 저장 목록: 맛집과 여행 장소를 한곳에 모으세요.
Savvy Pocket City 地圖：在台北城市地圖上探索收藏的地點。|Savvy Pocket City 地图：在台北城市地图上探索收藏的地点。|Savvy Pocket City map: explore saved places on a city map of Taipei.|Savvy Pocket City マップ：台北の街マップで保存スポットを探索。|Savvy Pocket City 지도: 타이베이 도시 지도에서 저장한 장소를 탐색하세요.
探索|探索|Explore|探索|탐색
我的行程|我的行程|My Trip|マイトリップ|내 여행
收藏|收藏|Collection|コレクション|컬렉션
遊記|游记|Journey|旅ノート|여행기
加入 Savvy 測試名單|加入 Savvy 测试名单|Savvy early access|Savvy 先行アクセス|Savvy 얼리 액세스
開放試用時，我們會寄信給你，附上加入方式。|开放试用时，我们会发邮件给你，附上加入方式。|We’ll email you how to join when the beta opens.|ベータ開始時に参加方法をメールでお送りします。|베타가 열리면 참여 방법을 이메일로 보내드립니다.
本機預覽，Email 不會送出。|本地预览，Email 不会发送。|Local preview. Your email will not be sent.|ローカルプレビューです。メールは送信されません。|로컬 미리보기입니다. 이메일은 전송되지 않습니다.
已完成試填，Email 沒有送出。|已完成试填，Email 没有发送。|Preview complete. Your email was not sent.|プレビュー完了。メールは送信されていません。|미리보기 완료. 이메일은 전송되지 않았습니다.
關閉|关闭|Close|閉じる|닫기
目的地|目的地|Destination|目的地|목적지
天數|天数|Days|日数|일수
相關攻略|相关攻略|Related guides|関連ガイド|관련 가이드
行程地點|行程地点|Trip stops|立ち寄りスポット|일정 장소
行程封面|行程封面|Trip covers|旅程カバー|일정 커버
最新消息與活動|最新消息与活动|Latest news and events|最新ニュース・イベント|최신 소식 및 이벤트
最新消息快捷連結|最新消息快捷链接|Latest news quick links|最新ニュースのクイックリンク|최신 소식 바로가기
台北咖啡節 10 家必喝|台北咖啡节 10 家必喝|Taipei Coffee Festival: 10 Must-Try Cafes|台北コーヒーフェス必飲カフェ10選|타이베이 커피 페스티벌 꼭 마셔볼 10곳
12 月台北 6 大特展|12 月台北 6 大特展|6 Must-See Taipei Exhibitions (Dec 2026)|12月の台北・注目特別展6選|12월 타이베이 꼭 가볼 6대 특별전
12 月台北 6 大話題特展 早鳥預售先買起來|12 月台北 6 大话题特展 早鸟预售先买起来|6 Must-See Taipei Exhibitions (Dec 2026)|12月の台北・話題の特別展6選|12월 타이베이 화제의 6대 특별전
莫內到馬諦斯、藥師少女、膽大黨海外首展、排球少年與幾米沉浸展，板南線一線逛完。|莫奈到马蒂斯、药屋少女、胆大党海外首展、排球少年与几米沉浸展，板南线一线逛完。|Monet to Matisse, Apothecary Diaries, DAN DA DAN, Haikyu!! & Jimmy Liao along the MRT Blue Line.|モネからマティス、薬屋のひとりごと、ダンダダン海外初展、ハイキュー!!、ジミー没入展まで板南線で巡れます。|모네부터 마티스, 약사의 혼잣말, 단다단 해외 첫 전시, 하이큐!!, 지미 몰입전까지 반난선 한 노선으로 둘러보세요.
本月強檔|本月强档|December spotlight|今月の注目|이달의 추천
2026.12.12 起|2026.12.12 起|From Dec 12, 2026|2026.12.12〜|2026.12.12부터
冬季特展|冬季特展|Winter exhibitions|冬の特別展|겨울 특별전
主要展館|主要展馆|Venues|主な会場|주요 전시장
台北 4 館|台北 4 馆|4 Taipei venues|台北 4 会場|타이베이 4곳
精選檔期|精选档期|Exhibitions|厳選展覧会|엄선 전시
檔|档|shows|件|편
看攻略 ↗|看攻略 ↗|Read guide ↗|ガイドを見る ↗|가이드 보기 ↗
12 月台北 6 大特展 →|12 月台北 6 大特展 →|Taipei Dec Exhibitions →|12月の台北特別展6選 →|12월 타이베이 6대 특별전 →
台北咖啡節 10 家必喝先存起來|台北咖啡节 10 家必喝先存起来|Taipei Coffee Festival: 10 Must-Try Cafes|台北コーヒーフェス必飲10店を保存|타이베이 커피 페스티벌 꼭 가볼 10곳 저장
圓山花博 60+ 精品品牌齊聚，13 家海外名店首度來台，出發前先存好必喝清單。|圆山花博 60+ 精品品牌齐聚，13 家海外名店首度来台，出发前先存好必喝清单。|60+ specialty coffee brands at Taipei Expo Park, including 13 overseas roasters debuting in Taiwan.|圓山花博に60以上のスペシャルティコーヒーが集結、海外名店13店が台湾初上陸。出発前にリストを保存しよう。|위안산 화보 공원에 60여 개 스페셜티 브랜드가 모이고 해외 명점 13곳이 대만 첫 상륙. 출발 전 리스트를 저장해 두세요.
活動類型|活动类型|Category|カテゴリ|유형
最新活動|最新活动|Featured event|注目イベント|주요 이벤트
活動地點|活动地点|Venue|会場|장소
圓山花博|圆山花博|Taipei Expo Park|台北花博公園|위안산 화보 공원
精選名單|精选名单|Curated picks|厳選リスト|엄선 리스트
家|家|cafes|店|곳
立即前往|立即前往|Action|今すぐ見る|바로가기
查看 Top 10 ↗|查看 Top 10 ↗|View Top 10 ↗|Top 10 を見る ↗|Top 10 보기 ↗
台北咖啡節 Top 10 →|台北咖啡节 Top 10 →|Taipei Coffee Festival Top 10 →|台北コーヒーフェス Top 10 →|타이베이 커피 페스티벌 Top 10 →
全部城市貼文 →|全部城市帖子 →|All city posts →|すべての街の投稿 →|모든 도시 포스트 →
海外旅行攻略 →|海外旅行攻略 →|Travel guides →|海外旅行ガイド →|해외 여행 가이드 →
海外攻略|海外攻略|Travel guides|海外ガイド|해외 가이드
日韓歐澳|日韩欧澳|Overseas|海外|해외
海外自由行路線與訂票指南|海外自由行路线与订票指南|Overseas Travel Routes & Ticket Guides|海外個人旅のルート＆チケットガイド|해외 자유여행 동선 & 티켓 가이드
釜山膠囊列車、福岡機場直達交通與巴黎鐵塔選票，出發前一次看懂。|釜山胶囊列车、福冈机场直达交通与巴黎铁塔选票，出发前一次看懂。|Busan Capsule Train, Fukuoka Airport transit, and Paris Eiffel Tower ticket picks in one place.|釜山スカイカプセル、福岡空港アクセス、エッフェル塔チケット選びを出発前にまとめてチェック。|부산 스카이캡슐, 후쿠오카 공항 직행 교통, 파리 에펠탑 티켓 선택까지 출발 전 한눈에 확인하세요.
攻略主題|攻略主题|Topic|テーマ|주제
自由行路線|自由行路线|DIY itineraries|個人旅ルート|자유여행 루트
涵蓋地區|涵盖地区|Regions|対象エリア|대상 지역
最新更新|最新更新|Updated|最新更新|최신 업데이트
閱讀攻略 ↗|阅读攻略 ↗|Read guides ↗|ガイドを読む ↗|가이드 읽기 ↗
城市地圖|城市地图|City map|都市マップ|도시 지도
上海地鐵|上海地铁|Shanghai Metro|上海地下鉄|상하이 지하철
上海地鐵美食地圖上線|上海地铁美食地图上线|Shanghai Metro Food Map Live|上海地下鉄グルメマップ公開|상하이 지하철 맛집 지도 오픈
本幫菜、武康路散步與地鐵沿線站點美食攻略，照站點直接收藏。|本帮菜、武康路散步与地铁沿线站点美食攻略，按站点直接收藏。|Benbang classics, Wukang Road walks, and station-by-station Shanghai Metro food stops.|上海料理の名店や武康路の街歩き、地下鉄沿線グルメを駅ごとに保存できます。|상하이 본방요리, 우캉루 산책, 지하철 노선별 역세권 맛집을 역 단위로 바로 저장하세요.
地圖類型|地图类型|Map type|マップ種別|지도 유형
城市美食|城市美食|City food|街グルメ|도시 맛집
收錄城市|收录城市|City|収録都市|수록 도시
站點導覽|站点导览|Coverage|収録エリア|수록 범위
地鐵沿線|地铁沿线|Along Metro lines|地下鉄沿線|지하철 노선별
探索地圖 ↗|探索地图 ↗|Explore map ↗|マップを見る ↗|지도 탐색 ↗
城市與攻略總覽|城市与攻略总览|City and guide hubs|都市とガイド一覧|도시 및 가이드 허브
核心攻略入口|核心攻略入口|Core guide hubs|主要ガイド入口|핵심 가이드 바로가기
本週必看與捷運美食入口|本周必看与地铁美食入口|Weekly picks and metro food maps|今週のおすすめと駅グルメ|이번 주 추천 & 지하철 맛집
本週必看|本周必看|Weekly picks|今週のおすすめ|이번 주 추천
全部攻略 →|全部攻略 →|All guides →|すべてのガイド →|전체 가이드 →
咖啡活動|咖啡活动|Coffee event|コーヒーイベント|커피 이벤트
傳統早餐|传统早餐|Traditional breakfast|伝統朝食|전통 아침식사
必比登|必比登|Bib Gourmand|ビブグルマン|빕 구르망
釜山|釜山|Busan|釜山|부산
福岡|福冈|Fukuoka|福岡|후쿠오카
巴黎|巴黎|Paris|パリ|파리
親子特展|亲子特展|Family & events|親子・特別展|가족 & 특별전
散步路線|散步路线|City walks|街歩きルート|산책 코스
台北咖啡節 10 家必喝 先存起來|台北咖啡节 10 家必喝 先存起来|Taipei Coffee Festival: 10 Must-Try Cafes|台北コーヒーフェス必飲10店 先に保存|타이베이 커피 페스티벌 꼭 마셔볼 10곳 저장
台北傳統早餐攻略｜阜杭豆漿到廟口|台北传统早餐攻略｜阜杭豆浆到庙口|Taipei Traditional Breakfast: Soy Milk & Danbing|台北の伝統朝食ガイド｜阜杭豆漿から廟口まで|타이베이 전통 아침식사 가이드｜푸항또우장부터 먀오커우까지
台北傳統早餐攻略|台北传统早餐攻略|Taipei Traditional Breakfast Guide|台北の伝統朝食ガイド|타이베이 전통 아침식사 가이드
上海必比登美食｜本幫菜與生煎排法|上海必比登美食｜本帮菜与生煎排法|Shanghai Bib Gourmand: Benbang & Shengjian|上海ビブグルマン｜上海料理と焼き小籠包の巡り方|상하이 빕 구르망 맛집｜본방요리 & 성젠바오 동선
上海必比登美食攻略|上海必比登美食攻略|Shanghai Bib Gourmand Food Guide|上海ビブグルマングルメガイド|상하이 빕 구르망 맛집 가이드
釜山海雲台膠囊列車與海岸列車選票|釜山海云台胶囊列车与海岸列车选票|Busan Haeundae: Sky Capsule vs. Beach Train|釜山・海雲台スカイカプセル＆海辺列車チケット比較|부산 해운대 스카이캡슐 vs 해변열차 티켓 비교
捷運美食地圖快捷入口|地铁美食地图快捷入口|Metro food map quick links|駅グルメマップへのショートカット|지하철 맛집 지도 바로가기
台北捷運|台北捷运|Taipei Metro|台北MRT|타이베이 MRT
Savvy 簡介與站內規模|Savvy 简介与站内规模|About Savvy and library stats|Savvy 概要と収録数|Savvy 소개 및 수록 현황
存下 IG、Threads 與小紅書美食貼文並核對分店；免登入即可在瀏覽器試排行程，免費版可存 15 處地點且 AI 擷取免費不鎖 Pro。|存下 IG、Threads 与小红书美食帖子并核对分店；免登录即可在浏览器试排行程，免费版可存 15 处地点且 AI 提取免费不锁 Pro。|Save IG, Threads & RedNote food links with branch checks; plan in the browser with no login, and save up to 15 places free with free AI extraction.|IG・Threads・RED のグルメ投稿を保存して支店を確認。ログイン不要でブラウザから旅程作成でき、無料版は15か所保存・AI抽出も無料です。|IG·Threads·샤오홍슈 맛집 게시물을 저장하고 지점을 확인하세요. 로그인 없이 브라우저에서 일정을 짜고, 무료로 15곳 저장과 AI 추출을 이용할 수 있습니다.
全站收錄規模|全站收录规模|Site library scale|サイト全体の収録数|사이트 수록 규모
捷運站美食|地铁站美食|Metro stations|駅グルメ|지하철역 맛집
整理指南|整理指南|Saving guides|整理ガイド|정리 가이드
探索城市貼文與攻略|探索城市帖子与攻略|Explore city posts and guides|街の投稿とガイドを探索|도시 포스트 & 가이드 탐색
探索城市靈感|探索城市灵感|Explore city finds|街のインスピレーションを探す|도시 영감 탐색
搜尋全站貼文、特展、餐廳或捷運站|搜索全站帖子、特展、餐厅或地铁站|Search all posts, exhibitions, food, or stations|記事・特別展・お店・駅を検索|포스트, 특별전, 맛집, 지하철역 검색
搜尋全站攻略、咖啡、莫內、龍山寺、釜山…|搜索全站攻略、咖啡、莫奈、龙山寺、釜山…|Search guides, coffee, Monet, Longshan, Busan…|ガイド・コーヒー・モネ・龍山寺・釜山などを検索…|가이드, 커피, 모네, 용산사, 부산 등 검색…
探索分類篩選|探索分类筛选|Filter explore picks|カテゴリで絞り込む|카테고리 필터
最新精選|最新精选|Featured|最新おすすめ|최신 엄선
特展活動|特展活动|Exhibitions|特別展・イベント|특별전·이벤트
美食清單|美食清单|Food lists|グルメリスト|맛집 리스트
12 月台北 6 大話題特展攻略|12 月台北 6 大话题特展攻略|6 Must-See Taipei Exhibitions (Dec 2026)|12月の台北・注目特別展6選ガイド|12월 타이베이 화제의 6대 특별전 가이드
莫內、藥師少女、膽大黨、排球少年與幾米，板南線一線逛完。|莫奈、药屋少女、胆大党、排球少年与几米，板南线一线逛完。|Monet, Apothecary Diaries, DAN DA DAN, Haikyu!! & Jimmy Liao along the MRT Blue Line.|モネ、薬屋のひとりごと、ダンダダン、ハイキュー!!、ジミーを板南線で一気巡り。|모네, 약사의 혼잣말, 단다단, 하이큐!!, 지미까지 반난선 한 노선으로 완주하세요.
圓山花博 60+ 精品品牌齊聚，13 家海外名店首度來台。|圆山花博 60+ 精品品牌齐聚，13 家海外名店首度来台。|60+ specialty coffee brands at Taipei Expo Park, including 13 overseas roasters.|台北花博公園に60以上のロースターが集結、海外13店が台湾初上陸。|위안산 화보 공원에 60여 개 브랜드가 모이고 해외 명점 13곳이 대만 첫 상륙.
6 家代表性台式早午餐，附捷運出口與實際收攤時間。|6 家代表性台式早午餐，附捷运出口与实际收摊时间。|6 iconic Taiwanese breakfast spots with MRT exits and real closing times.|定番の台湾朝ごはん6店をMRT出口と実際の閉店時間つきで紹介。|대표 대만식 아침 맛집 6곳을 MRT 출구와 실제 마감 시간까지 정리했습니다.
地鐵 1、2、8、10 號線 6 家必比登與經典小館錯峰路線。|地铁 1、2、8、10 号线 6 家必比登与经典小馆错峰路线。|6 Bib Gourmand & classic eateries along Shanghai Metro lines 1, 2, 8 & 10.|地下鉄1・2・8・10号線沿いのビブグルマン＆名店6軒の混雑回避ルート。|지하철 1·2·8·10호선 빕 구르망 & 노포 맛집 6곳의 한산한 방문 동선.
上海散步街道＋上海迪士尼攻略|上海散步街道＋上海迪士尼攻略|Shanghai Street Walks & Disneyland Guide|上海街歩き＋上海ディズニーランド攻略|상하이 산책 거리 + 상하이 디즈니랜드 가이드
地鐵 11 號線串聯武康路、安福路與迪士尼一日動線。|地铁 11 号线串联武康路、安福路与迪士尼一日动线。|Connect Wukang Road, Anfu Road, and Shanghai Disney along Metro Line 11.|地下鉄11号線で武康路・安福路とディズニーをつなぐ1日ルート。|지하철 11호선으로 우캉루·안푸루와 디즈니랜드를 잇는 하루 동선.
上海本幫菜推薦 7 家｜蘭心到小紹興|上海本帮菜推荐 7 家｜兰心到小绍兴|7 Classic Shanghai Benbang Restaurants|上海料理のおすすめ7店｜蘭心から小紹興まで|상하이 본방요리 추천 7곳｜란신부터 샤오샤오싱까지
進賢路老牌小館到經典本幫名店，招牌菜與地圖一次收。|进贤路老牌小馆到经典本帮名店，招牌菜与地图一次收。|From Jinxian Road staples to Benbang classics, with signature dishes and map pins.|進賢路の老舗食堂から名店まで、看板メニューと地図をまとめて収録。|진셴루 노포 식당부터 대표 본방요리 명점까지 시그니처 메뉴와 지도를 한 번에.
尾浦搭膠囊、青沙浦轉海岸列車，獨旅與雙人票一次比。|尾浦搭胶囊、青沙浦转海岸列车，独旅与双人票一次比。|Mipo Sky Capsule vs. Cheongsapo Beach Train compared for solo and pair trips.|尾浦発カプセルと青沙浦乗換の海辺列車を、一人旅・二人旅で比較。|미포 스카이캡슐과 청사포 해변열차 환승, 1인·2인 티켓을 한 번에 비교.
福岡機場到博多直達巴士與地鐵攻略|福冈机场到博多直达巴士与地铁攻略|Fukuoka Airport to Hakata: Bus vs. Subway|福岡空港から博多へ：直行バスと地下鉄を比較|후쿠오카 공항에서 하카타까지 직행버스 vs 지하철 가이드
國際線入境搭直達巴士省搬行李，或轉國內線 5 分鐘進博多。|国际线入境搭直达巴士省搬行李，或转国内线 5 分钟进博多。|Direct airport bus with luggage vs. 5-minute subway ride from domestic terminal.|国際線から荷物ラクな直行バスか、国内線経由5分の地下鉄かを徹底比較。|국제선에서 짐 부담 적은 직행버스 vs 국내선 환승 5분 지하철 비교.
台灣｜牛肉麵必吃榜 10 家|台湾｜牛肉面必吃榜 10 家|Taiwan Top 10 Beef Noodle Shops|台湾｜必食牛肉麺10選|대만｜우육면 필수 맛집 10곳
紅燒、清燉與台北排隊名店一次整理，出門直接照單吃。|红烧、清炖与台北排队名店一次整理，出门直接照单吃。|Braised, clear-broth, and cult-favorite Taipei beef noodle bowls in one list.|紅焼・清燉から台北の行列店まで一覧整理、そのまま巡れます。|홍샤오·칭둔부터 타이베이 웨이팅 명점까지 한눈에 정리한 리스트.
巴黎艾菲爾鐵塔門票二樓與登頂選票|巴黎埃菲尔铁塔门票二楼与登顶选票|Paris Eiffel Tower Tickets: 2nd Floor vs. Summit|エッフェル塔チケット：第2展望台と最上階の選び方|파리 에펠탑 티켓 2층 vs 정상 비교 가이드
二樓、登頂、樓梯與電梯票差，出發前避開現場排隊。|二楼、登顶、楼梯与电梯票差，出发前避开现场排队。|Compare 2nd floor, summit, stairs, and lift tickets before you go.|第2展望台・最上階・階段・エレベーターの違いを比較して行列を回避。|2층·정상·계단·엘리베이터 티켓 차이를 미리 비교해 현장 대기를 줄이세요.
木柵動物園企鵝遊行半日路線|木栅动物园企鹅游行半日路线|Taipei Zoo Penguin Walk Half-Day Route|台北市立動物園ペンギンパレード半日ルート|타이베이 동물원 펭귄 퍼레이드 반나절 코스
搭文湖線看企鵝散步與園區動線安排，週末半日就能走完。|搭文湖线看企鹅散步与园区动线安排，周末半日就能走完。|Easy half-day Brown Line route for the penguin walk and zoo highlights.|文湖線で行くペンギン散歩と園内ルート、週末の半日で無理なく回れます。|원후선 타고 즐기는 펭귄 산책과 원내 동선, 주말 반나절이면 충분합니다.
台北｜火鍋必吃榜 10 家|台北｜火锅必吃榜 10 家|Taipei Top 10 Hot Pot Picks|台北｜必食鍋・火鍋10選|타이베이｜훠궈 필수 맛집 10곳
冬季聚餐、麻辣鍋與在地必收人氣名店清單。|冬季聚餐、麻辣锅与在地必收人气名店清单。|Winter gatherings, spicy mala broths, and local favorite hot pot spots.|冬に食べたい麻辣鍋から地元で人気の名店まで厳選リスト。|겨울 모임, 마라훠궈, 현지인 단골 인기 맛집을 모았습니다.
台灣｜滷肉飯必吃榜 10 家|台湾｜卤肉饭必吃榜 10 家|Taiwan Top 10 Braised Pork Rice|台湾｜必食魯肉飯10選|대만｜루러우판 필수 맛집 10곳
黃記、一甲子、今大與北中南必比登滷肉飯名店一次收齊。|黄记、一甲子、今大与北中南必比登卤肉饭名店一次收齐。|10 beloved luroufan spots from Taipei’s Huang Ji & Yijiazi to Bib Gourmand picks down south.|黄記・一甲子・今大から台湾各地のビブグルマン魯肉飯まで10店を網羅。|황지·이쟈즈·진다부터 대만 전역 빕 구르망 루러우판 명점 10곳 총정리.
釜山 · 海雲台|釜山 · 海云台|Busan · Haeundae|釜山・海雲台|부산 · 해운대
尾浦 ── 青沙浦 ── 松亭|尾浦 ── 青沙浦 ── 松亭|Mipo — Cheongsapo — Songjeong|尾浦 ── 青沙浦 ── 松亭|미포 ── 청사포 ── 송정
膠囊列車 · 海岸列車|胶囊列车 · 海岸列车|Sky Capsule · Beach Train|スカイカプセル・海辺列車|스카이캡슐 · 해변열차
福岡 · 博多|福冈 · 博多|Fukuoka · Hakata|福岡・博多|후쿠오카 · 하카타
國際線航廈 ── 博多站|国际线航站楼 ── 博多站|Intl Terminal — Hakata Station|国際線ターミナル ── 博多駅|국제선 터미널 ── 하카타역
直達巴士 · 地鐵空港線|直达巴士 · 地铁空港线|Direct Bus · Airport Subway|直行バス・地下鉄空港線|직행버스 · 지하철 공항선
巴黎 · 戰神廣場|巴黎 · 战神广场|Paris · Champ de Mars|パリ・シャン・ド・マルス|파리 · 샹 드 마르스
二樓觀景台 ── 頂樓登頂|二楼观景台 ── 顶楼登顶|2nd Floor — Summit|第2展望台 ── 最上階|2층 전망대 ── 정상
電梯票 · 樓梯票比較|电梯票 · 楼梯票比较|Lift vs. Stairs Tickets|エレベーター・階段チケット比較|엘리베이터 · 계단 티켓 비교
台北 · 木柵動物園|台北 · 木栅动物园|Taipei · Muzha Zoo|台北・木柵動物園|타이베이 · 무자 동물원
文湖線動物園站 ── 企鵝館|文湖线动物园站 ── 企鹅馆|Taipei Zoo MRT — Penguin House|文湖線動物園駅 ── ペンギン館|원후선 동물원역 ── 펭귄관
週末半日路線 · 遊行時刻|周末半日路线 · 游行时刻|Half-Day Route · Walk Times|週末半日ルート・パレード時刻|주말 반나절 코스 · 퍼레이드 시간
閱讀內容 →|阅读内容 →|Read guide →|記事を読む →|내용 보기 →
全站更多符合結果|全站更多匹配结果|More matches across Savvy|サイト内のその他の一致結果|Savvy 전체 추가 검색 결과
貼文|帖子|Post|投稿|포스트
攻略|攻略|Guide|ガイド|가이드
正在搜尋全站內容…|正在搜索全站内容…|Searching all guides and posts…|全ガイドと投稿を検索中…|전체 가이드와 포스트 검색 중…
沒有符合此分類的精選內容。|没有符合此分类的精选内容。|No curated picks in this category yet.|このカテゴリの厳選記事はまだありません。|이 카테고리의 엄선 콘텐츠가 아직 없습니다.
沒有符合的內容|没有符合的内容|No matches found|一致する結果がありません|일치하는 결과가 없습니다
瀏覽全部 51 篇城市貼文 →|浏览全部 51 篇城市帖子 →|Browse all 51 city posts →|全51件の街の投稿を見る →|전체 51편 도시 포스트 보기 →
全部 11 篇旅行攻略 →|全部 11 篇旅行攻略 →|All 11 travel guides →|全11件の旅行ガイド →|전체 11편 여행 가이드 →
2026 美食地圖 App 比較 →|2026 美食地图 App 对比 →|2026 food-map app comparison →|2026年 グルメマップアプリ比較 →|2026 맛집 지도 앱 비교 →
Google Maps 整理指南 →|Google Maps 整理指南 →|Google Maps organizing guides →|Google Maps 整理ガイド →|Google Maps 정리 가이드 →
捷運站美食地圖|地铁站美食地图|Metro Station Food Maps|駅別グルメマップ|지하철역 맛집 지도
出站就開吃，點選熱門站點直接看周邊精選店家。|出站就开吃，点选热门站点直接看周边精选店家。|Step out and eat—tap a station for curated nearby restaurants.|駅を出たらすぐグルメ。人気駅をタップして周辺の名店をチェック。|역에서 나오자마자 맛집 탐방. 인기 역을 눌러 주변 엄선 가게를 바로 확인하세요.
台北捷運美食地圖|台北捷运美食地图|Taipei Metro Food Map|台北MRTグルメマップ|타이베이 MRT 맛집 지도
涵蓋台北捷運紅、藍、綠、橘、文湖五大主線共 109 站周邊口碑好店、出口與步行距離。|涵盖台北捷运红、蓝、绿、橘、文湖五大主线共 109 站周边口碑好店、出口与步行距离。|109 Taipei MRT stations across all 5 main lines (Red, Blue, Green, Orange, Brown) with curated eats, exits, and walking distances.|台北MRTの赤・青・緑・オレンジ・文湖の5路線109駅を網羅。評判のお店・出口・徒歩分数つき。|타이베이 MRT 레드·블루·그린·오렌지·원후 5대 노선 109개 역 주변 맛집, 출구, 도보 거리를 담았습니다.
台北捷運熱門站點|台北捷运热门站点|Popular Taipei MRT stations|台北MRTの人気駅|타이베이 MRT 인기 역
東門|东门|Dongmen|東門|둥먼
雙連|双连|Shuanglian|雙連|솽롄
龍山寺|龙山寺|Longshan Temple|龍山寺|용산사
中山|中山|Zhongshan|中山|중산
大安|大安|Daan|大安|다안
西門|西门|Ximen|西門|시먼
開啟完整台北捷運地圖 →|打开完整台北捷运地图 →|Open full Taipei MRT map →|台北MRTマップ全体を開く →|전체 타이베이 MRT 지도 열기 →
上海地鐵美食地圖|上海地铁美食地图|Shanghai Metro Food Map|上海地下鉄グルメマップ|상하이 지하철 맛집 지도
串聯本幫菜老館、武康路散步與地鐵沿線 8 大人氣站點，出門直接照站點吃透上海。|串联本帮菜老馆、武康路散步与地铁沿线 8 大人气站点，出门直接按站点吃透上海。|8 key Shanghai Metro stations linking Benbang classics, Wukang Road, and local noodles.|上海料理の老舗や武康路の散策、地下鉄の人気8駅をつなぎ、駅ごとに上海グルメを満喫。|상하이 본방요리 노포, 우캉루 산책, 지하철 인기 8개 역을 연결해 역마다 상하이 미식을 즐기세요.
上海地鐵熱門站點|上海地铁热门站点|Popular Shanghai Metro stations|上海地下鉄の人気駅|상하이 지하철 인기 역
豫園|豫园|Yuyuan|豫園|예원
靜安寺|静安寺|Jing’an Temple|静安寺|징안쓰
交通大學・武康路|交通大学・武康路|Jiaotong Univ. / Wukang Rd|交通大学・武康路|자오퉁대학·우캉루
陸家嘴|陆家嘴|Lujiazui|陸家嘴|루자쭈이
黃陂南路|黄陂南路|South Huangpi Rd|黄陂南路|황피난루
開啟完整上海地鐵地圖 →|打开完整上海地铁地图 →|Open full Shanghai Metro map →|上海地下鉄マップ全体を開く →|전체 상하이 지하철 지도 열기 →
旅行小工具：即時換匯・城市時間|旅行小工具：实时换汇・城市时间|Travel tools: Currency converter & world clocks|旅ツール：通貨換算・世界時計|여행 도구: 실시간 환율 · 세계 시간
投影片|幻灯片|Slide|スライド|슬라이드
輪播|轮播|Carousel|カルーセル|캐러셀
上一則消息|上一则消息|Previous slide|前のスライド|이전 슬라이드
下一則消息|下一则消息|Next slide|次のスライド|다음 슬라이드
選擇輪播消息|选择轮播消息|Choose a slide|スライドを選択|슬라이드 선택
行程總覽|行程总览|Trip overview|旅程概要|일정 요약
目的地城市|目的地城市|Cities|都市|도시
全部行程|全部行程|All trips|すべての旅程|전체 일정
行程天數|行程天数|Trip days|日数|일정 일수
收錄地點|收录地点|Saved places|保存スポット|저장 장소
旅行換匯|旅行换汇|Currency converter|通貨換算|환율 계산기
換算金額|换算金额|Amount|金額|금액
來源幣別|来源币别|From currency|換算元の通貨|기준 통화
交換幣別|交换币别|Swap currencies|通貨を入れ替え|통화 바꾸기
換算結果|换算结果|Converted amount|換算結果|환산 결과
目標幣別|目标币别|To currency|換算先の通貨|대상 통화
攻略收藏|攻略收藏|Saved guides|保存ガイド|저장된 가이드
城市時間|城市时间|Local time|現地時刻|현지 시간
美東時間|美东时间|Eastern Time|米国東部時間|미국 동부 시간
每日第一站|每日第一站|First stop each day|各日の最初のスポット|매일 첫 번째 장소
搜尋行程或地點|搜索行程或地点|Search trips or places|旅程や場所を検索|일정 또는 장소 검색
列表|列表|List view|リスト表示|목록 보기
新增行程|新增行程|New trip|新しい旅程|새 일정
旅行工具|旅行工具|Travel tools|旅ツール|여행 도구
座|座|cities|都市|개 도시
趟|趟|trips|件|개 일정
天|天|days|日間|일
處|处|places|か所|곳
篇|篇|guides|件|편
站|站|stops|スポット|곳
沒有符合的行程。|没有符合的行程。|No matching trips.|一致する旅程がありません。|일치하는 일정이 없습니다.
行程名稱|行程名称|Trip name|旅程名|일정 이름
例如：春天的東京與台北|例如：春天的东京与台北|e.g. Spring in Tokyo and Taipei|例：春の東京と台北|예: 봄의 도쿄와 타이베이
城市或國家|城市或国家|City or country|都市または国|도시 또는 국가
建立行程|创建行程|Create trip|旅程を作成|일정 만들기
城市圖鑑|城市图鉴|Atlas|都市図鑑|도시 도감
已造訪的城市比例|已造访的城市比例|Share of cities visited|訪問済み都市の割合|방문한 도시 비율
座城市去過|座城市去过|cities visited|都市を訪問済み|개 도시 방문
展開街區 ↗|展开街区 ↗|Open city model ↗|街並みモデルを開く ↗|거리 모델 열기 ↗
城市索引|城市索引|City index|都市インデックス|도시 목록
篩選城市|筛选城市|Filter cities|都市を絞り込む|도시 필터
全部|全部|All|すべて|전체
去過|去过|Visited|訪問済み|방문함
還沒有造訪紀錄。選擇城市後，點「我去過」即可加入。|还没有造访记录。选择城市后，点“我去过”即可添加。|No cities visited yet. Pick a city and mark it as visited.|まだ訪問記録がありません。都市を選んで「訪問済み」にすると追加されます。|아직 방문 기록이 없습니다. 도시를 선택한 뒤 ‘방문함’을 눌러 추가하세요.
✓ 已去過|✓ 已去过|✓ Visited|✓ 訪問済み|✓ 방문 완료
＋ 我去過|＋ 我去过|＋ Mark as visited|＋ 訪問済みにする|＋ 방문 표시
未分類|未分类|Uncategorized|未分類|미분류
全部收藏|全部收藏|All collections|すべてのコレクション|전체 컬렉션
＋ 收藏連結|＋ 收藏链接|＋ Save a link|＋ リンクを保存|＋ 링크 저장
連結網址|链接网址|Link URL|リンクURL|링크 URL
標題（選填）|标题（选填）|Title (optional)|タイトル（任意）|제목(선택)
城市（選填）|城市（选填）|City (optional)|都市（任意）|도시(선택)
關聯地點（選填）|关联地点（选填）|Related place (optional)|関連スポット（任意）|관련 장소(선택)
不指定地點|不指定地点|No specific place|場所を指定しない|장소 지정 안 함
收藏集|收藏集|Collection|コレクション|컬렉션
儲存在這個瀏覽器|存储在这个浏览器|Saved in this browser|このブラウザに保存|이 브라우저에 저장됨
取消|取消|Cancel|キャンセル|취소
儲存|保存|Save|保存|저장
未歸入收藏集|未归入收藏集|No collection|コレクション未設定|컬렉션 미지정
依城市篩選收藏|按城市筛选收藏|Filter collections by city|都市でコレクションを絞り込む|도시별 컬렉션 필터
我的收藏集|我的收藏集|My collections|マイコレクション|내 컬렉션
＋ 建立收藏集|＋ 创建收藏集|＋ New collection|＋ コレクションを作成|＋ 새 컬렉션
收藏集名稱|收藏集名称|Collection name|コレクション名|컬렉션 이름
建立|创建|Create|作成|만들기
無法儲存收藏集。|无法保存收藏集。|Could not save the collection.|コレクションを保存できませんでした。|컬렉션을 저장할 수 없습니다.
選擇要加入收藏集的地點|选择要加入收藏集的地点|Choose a place to add|追加する場所を選択|추가할 장소 선택
加入地點|添加地点|Add place|場所を追加|장소 추가
已加入地點。|已添加地点。|Place added.|場所を追加しました。|장소가 추가되었습니다.
無法儲存地點。|无法保存地点。|Could not save the place.|場所を保存できませんでした。|장소를 저장할 수 없습니다.
已更新連結的收藏集。|已更新链接的收藏集。|Collection updated.|コレクションを更新しました。|컬렉션이 업데이트되었습니다.
無法移動連結。|无法移动链接。|Could not move the link.|リンクを移動できませんでした。|링크를 이동할 수 없습니다.
選一個地點|选一个地点|Choose a place|場所を選択|장소 선택
全部城市|全部城市|All cities|すべての都市|모든 도시
我的連結|我的链接|My links|マイリンク|내 링크
地點攻略|地点攻略|Place guides|スポットガイド|장소 가이드
這裡還沒有收藏。|这里还没有收藏。|Nothing saved here yet.|ここにはまだ保存がありません。|아직 저장된 항목이 없습니다.
瀏覽器無法儲存，請確認儲存空間後再試。|浏览器无法保存，请确认存储空间后再试。|Your browser could not save this. Check available storage and try again.|ブラウザに保存できませんでした。空き容量を確認して再試行してください。|브라우저에 저장할 수 없습니다. 저장 공간을 확인한 후 다시 시도해 주세요.
把幾趟行程，寫成一本遊記。|把几趟行程，写成一本游记。|Bring several trips together in one journal.|いくつかの旅を、1冊の旅ノートに。|여러 여행을 한 권의 여행기로 묶어보세요.
前往 My Trip 建立行程 →|前往 My Trip 创建行程 →|Create a trip in My Trip →|マイトリップで旅程を作成 →|내 여행에서 일정 만들기 →
無法讀取此瀏覽器儲存的遊記。|无法读取此浏览器保存的游记。|Could not open the journals saved in this browser.|このブラウザに保存された旅ノートを開けませんでした。|이 브라우저에 저장된 여행기를 불러올 수 없습니다.
＋ 建立遊記|＋ 创建游记|＋ New journal|＋ 旅ノートを作成|＋ 새 여행기
例如：江南散步手記|例如：江南散步手记|e.g. Walks in Jiangnan|例：江南さんぽノート|예: 강남 산책 기록
收錄行程|收录行程|Included trips|収録する旅程|포함할 일정
儲存遊記|保存游记|Save journal|旅ノートを保存|여행기 저장
編輯遊記|编辑游记|Edit journal|旅ノートを編集|여행기 편집
建立遊記|创建游记|New journal|新しい旅ノート|새 여행기
遊記名稱|游记名称|Journal name|旅ノート名|여행기 이름
請填寫遊記名稱。|请填写游记名称。|Enter a journal name.|旅ノート名を入力してください。|여행기 이름을 입력해 주세요.
請選擇至少一趟行程。|请选择至少一趟行程。|Select at least one trip.|旅程を1つ以上選択してください。|최소 한 개 이상의 일정을 선택해 주세요.
無法儲存遊記，請檢查瀏覽器儲存空間。|无法保存游记，请检查浏览器存储空间。|Could not save your journal. Check browser storage.|旅ノートを保存できませんでした。ブラウザの空き容量を確認してください。|여행기를 저장할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.
選擇遊記|选择游记|Choose a journal|旅ノートを選択|여행기 선택
全部紀錄|全部记录|All entries|すべての記録|전체 기록
旅行手記|旅行手记|Travel journal|旅ノート|여행 노트
無法讀取旅途紀錄。|无法读取旅途记录。|Could not open your journal entries.|旅の記録を読み込めませんでした。|여행 기록을 불러올 수 없습니다.
旅途紀錄|旅途记录|Journal entries|旅の記録|여행 기록
還沒有紀錄。選一個行程中的地點，寫下第一則見聞。|还没有记录。选一个行程中的地点，写下第一则见闻。|No entries yet. Pick a place on a trip and add your first note.|まだ記録がありません。旅程のスポットを選んで最初のメモを書きましょう。|아직 기록이 없습니다. 일정 속 장소를 선택해 첫 기록을 남겨보세요.
閱讀攻略|阅读攻略|Read guide|ガイドを読む|가이드 읽기
寫一則紀錄|写一则记录|Write an entry|記録を書く|기록 작성
行程|行程|Trip|旅程|일정
日期|日期|Date|日付|날짜
在這裡發現了什麼？|在这里发现了什么？|What did you discover here?|ここで何を見つけましたか？|이곳에서 무엇을 발견했나요?
儲存紀錄|保存记录|Save entry|記録を保存|기록 저장
旅途見聞|旅途见闻|Notes|旅メモ|여행 메모
紀錄儲存在此瀏覽器。|记录存储在此浏览器。|Entries are saved in this browser.|記録はこのブラウザに保存されます。|기록은 이 브라우저에 저장됩니다.
先在行程中加入地點。|先在行程中添加地点。|Add a place to the trip first.|先に旅程へ場所を追加してください。|먼저 일정에 장소를 추가해 주세요.
儲存失敗，請檢查瀏覽器儲存空間或權限。|保存失败，请检查浏览器存储空间或权限。|Could not save. Check browser storage or permissions.|保存に失敗しました。ブラウザの空き容量や権限を確認してください。|저장에 실패했습니다. 브라우저 저장 공간이나 권한을 확인해 주세요.
已儲存至此瀏覽器。|已保存至此浏览器。|Saved in this browser.|このブラウザに保存しました。|이 브라우저에 저장되었습니다.
這趟行程尚無街區地圖|这趟行程尚无街区地图|This trip has no neighborhood map yet|この旅程にはまだ街マップがありません|이 일정에는 아직 거리 지도가 없습니다
上海街區地圖與攻略連結|上海街区地图与攻略链接|Shanghai neighborhood map and guide links|上海の街マップとガイドリンク|상하이 거리 지도 및 가이드 링크
全程街圖|全程街图|Full route|全ルート|전체 루트
街區模型 ↗|街区模型 ↗|City model ↗|街並みモデル ↗|거리 모델 ↗
放大街圖|放大街图|Zoom in|拡大|확대
縮小街圖|缩小街图|Zoom out|縮小|축소
看街圖|看街图|View map|マップを見る|지도 보기
尚未加入地點|尚未添加地点|No places added yet|まだ場所が追加されていません|아직 추가된 장소가 없습니다
編輯行程|编辑行程|Edit trip|旅程を編集|일정 편집
移出|移出|Remove|削除|제거
選擇地點|选择地点|Choose a place|場所を選択|장소 선택
加入|添加|Add|追加|추가
＋ 新增一天|＋ 新增一天|＋ Add a day|＋ 1日追加|＋ 하루 추가
加入地點後，就能從這裡讀攻略。|添加地点后，就能从这里读攻略。|Add a place to find its guide here.|場所を追加すると、ここからガイドを読めます。|장소를 추가하면 여기에서 가이드를 볼 수 있습니다.
每日路線|每日路线|Daily route|日別ルート|일별 동선
行程街區|行程街区|Trip map|旅程マップ|일정 지도
上海街區圖|上海街区图|Shanghai map|上海マップ|상하이 지도
閱讀內容|阅读内容|Reader view|リーダー表示|읽기 보기
隨行攻略|随行攻略|Trip guides|同行ガイド|동행 가이드
地點|地点|Places|スポット|장소
地點清單|地点清单|Places|スポット一覧|장소 목록
看地點|看地点|View place|スポットを見る|장소 보기
看起點地圖 ↗|看起点地图 ↗|Map of the starting point ↗|出発地の地図を見る ↗|출발지 지도 보기 ↗
原版圖卡|原版图卡|Original guide card|オリジナルカード|원본 카드
完整原文 ↗|完整原文 ↗|Full original guide ↗|元ガイド全文 ↗|전체 원문 보기 ↗
回到攻略收藏|回到攻略收藏|Back to collections|コレクションに戻る|컬렉션으로 돌아가기
上海|上海|Shanghai|上海|상하이
台北|台北|Taipei|台北|타이베이
北京|北京|Beijing|北京|베이징
東京|东京|Tokyo|東京|도쿄
京都|京都|Kyoto|京都|교토
重慶|重庆|Chongqing|重慶|충칭
首爾|首尔|Seoul|ソウル|서울
洛杉磯|洛杉矶|Los Angeles|ロサンゼルス|로스앤젤레스
紐約|纽约|New York|ニューヨーク|뉴욕
`.trim().split('\n')) {
    const [zhHant, zhHans, en, ja, ko] = line.split('|');
    copy.set(zhHant, { 'zh-Hans': zhHans, en, ja, ko });
  }

  let language = 'zh-Hant';
  try {
    const stored = normalizeLanguage(localStorage.getItem(key));
    if (stored) language = stored;
  } catch {}
  const queryLang = normalizeLanguage(new URLSearchParams(location.search).get('lang'));
  if (queryLang) language = queryLang;

  const remembered = new WeakMap();
  const attributes = ['placeholder', 'aria-label', 'aria-roledescription', 'title', 'label', 'alt', 'text'];
  const authored = '.trip-mini strong, .col-ws-card-title, .col-ws-place, .ws-place h1, .reader-head h1, .reader-article h3, .journey-ws-entry p, .guide-original';

  function buildLocalizedHref(baseHref, lang) {
    if (!baseHref) return baseHref;
    if (baseHref === '/zh-tw/travel') {
      if (lang === 'zh-Hant') return '/zh-tw/travel';
      if (lang === 'en') return '/en/travel';
      if (lang === 'zh-Hans') return '/zh-tw/travel?lang=zh-Hans';
      return '/en/travel?lang=' + lang;
    }
    if (baseHref === '/zh-tw/posts' || baseHref === '/zh-tw/guides') {
      return lang === 'zh-Hant' ? baseHref : baseHref + '?lang=' + lang;
    }
    if (langParamPaths.has(baseHref)) {
      return lang === 'zh-Hant' ? baseHref : baseHref + '?lang=' + lang;
    }
    return baseHref;
  }

  function translate(value, lang = language) {
    if (lang === 'zh-Hant') return value;
    const entry = copy.get(value);
    if (entry && entry[lang]) return entry[lang];

    const patterns = [
      [/^第 (\d+) 天$/, (_, n) => ({
        'zh-Hans': '第 ' + n + ' 天',
        en: 'Day ' + n,
        ja: n + '日目',
        ko: n + '일차',
      })[lang]],
      [/^第 (\d+) 則$/, (_, n) => ({
        'zh-Hans': '第 ' + n + ' 则',
        en: 'Slide ' + n,
        ja: 'スライド ' + n,
        ko: '슬라이드 ' + n,
      })[lang]],
      [/^第 (\d+) 張，共 (\d+) 張$/, (_, n, total) => ({
        'zh-Hans': '第 ' + n + ' 张，共 ' + total + ' 张',
        en: 'Slide ' + n + ' of ' + total,
        ja: n + ' / ' + total + ' 枚目',
        ko: total + '장 중 ' + n + '번째',
      })[lang]],
      [/^(\d+) 天 · (\d+) 個地點$/, (_, days, places) => ({
        'zh-Hans': days + ' 天 · ' + places + ' 个地点',
        en: days + (days === '1' ? ' day' : ' days') + ' · ' + places + (places === '1' ? ' place' : ' places'),
        ja: days + '日間 · ' + places + 'スポット',
        ko: days + '일 · ' + places + '곳',
      })[lang]],
      [/^(.*?)(\d+) 個地點$/, (_, prefix, n) => {
        const localizedPrefix = prefix.replace(/^(.+?) · $/, (_, city) => translate(city, lang) + ' · ');
        return localizedPrefix + ({
          'zh-Hans': n + ' 个地点',
          en: n + (n === '1' ? ' place' : ' places'),
          ja: n + 'スポット',
          ko: n + '곳',
        })[lang];
      }],
      [/^(\d+) 處$/, (_, n) => ({
        'zh-Hans': n + ' 处',
        en: n + (n === '1' ? ' place' : ' places'),
        ja: n + 'か所',
        ko: n + '곳',
      })[lang]],
      [/^精選 (\d+) 篇$/, (_, n) => ({
        'zh-Hans': '精选 ' + n + ' 篇',
        en: n + ' curated picks',
        ja: '厳選 ' + n + ' 件',
        ko: '추천 ' + n + '편',
      })[lang]],
      [/^找到 (\d+) 筆結果$/, (_, n) => ({
        'zh-Hans': '找到 ' + n + ' 条结果',
        en: n + (n === '1' ? ' result' : ' results'),
        ja: n + '件の結果',
        ko: '검색 결과 ' + n + '건',
      })[lang]],
      [/^(\d+) 篇全站收錄$/, (_, n) => ({
        'zh-Hans': n + ' 篇全站收录',
        en: n + ' more across Savvy',
        ja: 'Savvy内の他 ' + n + ' 件',
        ko: 'Savvy 전체 ' + n + '건 더 보기',
      })[lang]],
      [/^(\d+) 站精選$/, (_, n) => ({
        'zh-Hans': n + ' 站精选',
        en: n + ' stations',
        ja: n + '駅を厳選',
        ko: n + '개 역 추천',
      })[lang]],
      [/^(\d+) 站 →$/, (_, n) => ({
        'zh-Hans': n + ' 站 →',
        en: n + ' stops →',
        ja: n + '駅 →',
        ko: n + '개 역 →',
      })[lang]],
      [/^(\d+) 站攻略$/, (_, n) => ({
        'zh-Hans': n + ' 站攻略',
        en: n + ' stations',
        ja: n + '駅ガイド',
        ko: n + '개 역 가이드',
      })[lang]],
      [/^(\d+) 站收錄$/, (_, n) => ({
        'zh-Hans': n + ' 站收录',
        en: n + ' stations',
        ja: n + '駅収録',
        ko: n + '개 역 수록',
      })[lang]],
      [/^找不到「(.+)」的相關貼文或攻略，試試看「咖啡」、「莫內」、「龍山寺」或「釜山」。$/, (_, q) => ({
        'zh-Hans': '找不到“' + q + '”的相关帖子或攻略，试试“咖啡”、“莫奈”、“龙山寺”或“釜山”。',
        en: 'No matches for “' + q + '”. Try “coffee”, “Monet”, “Longshan”, or “Busan”.',
        ja: '「' + q + '」に一致する記事やガイドはありません。「コーヒー」「モネ」「龍山寺」「釜山」などを試してみてください。',
        ko: '‘' + q + '’에 대한 포스트나 가이드가 없습니다. ‘커피’, ‘모네’, ‘용산사’, ‘부산’으로 검색해 보세요.',
      })[lang]],
      [/^參考匯率(.*)$/, (_, rest) => ({
        'zh-Hans': '参考汇率' + rest,
        en: 'Reference rates' + rest,
        ja: '参考レート' + rest,
        ko: '참고 환율' + rest,
      })[lang]],
      [/^我去過(.+)$/, (_, city) => {
        const c = translate(city, lang);
        return ({
          'zh-Hans': '我去过' + c,
          en: 'Mark ' + c + ' as visited',
          ja: c + 'を訪問済みにする',
          ko: c + ' 방문 표시',
        })[lang];
      }],
      [/^在新分頁展開(.+)$/, (_, name) => {
        const n = translate(name, lang);
        return ({
          'zh-Hans': '在新标签页打开' + n,
          en: 'Open ' + n + ' in a new tab',
          ja: n + 'を新しいタブで開く',
          ko: '새 탭에서 ' + n + ' 열기',
        })[lang];
      }],
      [/^(.+)互動街景$/, (_, name) => {
        const n = translate(name, lang);
        return ({
          'zh-Hans': n + '互动街景',
          en: n + ' interactive city model',
          ja: n + 'インタラクティブ街並みモデル',
          ko: n + ' 인터랙티브 거리 모델',
        })[lang];
      }],
      [/^(.+)地點與攻略$/, (_, city) => {
        const c = translate(city, lang);
        return ({
          'zh-Hans': c + '地点与攻略',
          en: c + ' places and guides',
          ja: c + 'のスポット＆ガイド',
          ko: c + ' 장소 및 가이드',
        })[lang];
      }],
      [/^(.+?)(捷運|地鐵)美食$/, (_, city, transit) => {
        const c = translate(city, lang);
        return ({
          'zh-Hans': c + (transit === '捷運' ? '捷运' : '地铁') + '美食',
          en: c + ' metro food',
          ja: c + '駅グルメ',
          ko: c + ' 지하철 맛집',
        })[lang];
      }],
      [/^← (.+)$/, (_, title) => '← ' + translate(title, lang)],
      [/^已收藏「(.+)」。$/, (_, title) => ({
        'zh-Hans': '已收藏“' + title + '”。',
        en: 'Saved “' + title + '”.',
        ja: '「' + title + '」を保存しました。',
        ko: '‘' + title + '’ 저장 완료.',
      })[lang]],
    ];

    for (const [pattern, replace] of patterns) {
      if (pattern.test(value)) return value.replace(pattern, replace);
    }
    const parts = value.split(' · ');
    return parts.length > 1 ? parts.map(part => translate(part, lang)).join(' · ') : value;
  }

  function update(node, property, value, write) {
    const memory = remembered.get(node) || new Map();
    const previous = memory.get(property);
    const original = previous?.rendered === value ? previous.original : value;
    const translated = language === 'zh-Hant'
      ? original
      : original.replace(/\S(?:[\s\S]*\S)?/, text => translate(text, language));
    if (translated !== original) {
      memory.set(property, { original, rendered: translated });
      remembered.set(node, memory);
    } else {
      memory.delete(property);
    }
    if (translated !== value) write(translated);
  }

  function updateLinkHref(node, baseHref) {
    const nextHref = buildLocalizedHref(baseHref, language);
    if (nextHref && node.getAttribute('href') !== nextHref) {
      node.setAttribute('href', nextHref);
    }
  }

  function localize(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.parentElement?.closest(authored)) update(node, 'data', node.data, v => { node.data = v; });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script,style,[lang]:not(html),[data-lang-switcher]') || node.closest(authored)) return;
    if (node.matches('img[data-src-zh][data-src-en]')) {
      const source = language === 'zh-Hant' || language === 'zh-Hans' ? node.dataset.srcZh : node.dataset.srcEn;
      if (node.getAttribute('src') !== source) node.setAttribute('src', source);
    }
    if (node.matches('a[data-href-zh][data-href-en]')) {
      updateLinkHref(node, node.dataset.hrefZh);
    } else if (node.matches('.shell-resources a[href], .waitlist-dialog a[href]')) {
      const memory = remembered.get(node) || new Map();
      const baseHref = memory.get('baseHref') || node.getAttribute('href');
      if (!memory.has('baseHref')) {
        memory.set('baseHref', baseHref);
        remembered.set(node, memory);
      }
      updateLinkHref(node, baseHref);
    }
    if (node.matches('[data-label-zh][data-label-en]')) {
      const labelByLang = {
        'zh-Hant': node.dataset.labelZh,
        'zh-Hans': node.dataset.labelZhHans || translate(node.dataset.labelZh, 'zh-Hans'),
        en: node.dataset.labelEn,
        ja: node.dataset.labelJa || translate(node.dataset.labelZh, 'ja'),
        ko: node.dataset.labelKo || translate(node.dataset.labelZh, 'ko'),
      };
      const label = labelByLang[language] || node.dataset.labelZh;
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
    if (language === 'zh-Hant') return;
    for (const root of roots) {
      if (root) observer.observe(root, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: attributes });
    }
  }

  const langOptionsMeta = {
    'zh-Hant': { label: '繁體中文', shortLabel: '繁中', ariaPrefix: '語言' },
    'zh-Hans': { label: '简体中文', shortLabel: '简中', ariaPrefix: '语言' },
    en: { label: 'English', shortLabel: 'EN', ariaPrefix: 'Language' },
    ja: { label: '日本語', shortLabel: '日本語', ariaPrefix: '言語' },
    ko: { label: '한국어', shortLabel: '한국어', ariaPrefix: '언어' },
  };
  const langSwitcher = document.querySelector('[data-lang-switcher]');
  const langTrigger = langSwitcher?.querySelector('[data-lang-trigger]');
  const langMenu = langSwitcher?.querySelector('.lang-menu');
  const langOptionButtons = langMenu ? [...langMenu.querySelectorAll('.lang-option')] : [];

  function setLangMenuOpen(open) {
    if (!langTrigger || !langMenu) return;
    langTrigger.setAttribute('aria-expanded', String(open));
    langMenu.hidden = !open;
  }

  function syncLangSwitcher() {
    if (!langSwitcher || !langTrigger || !langMenu) return;
    const meta = langOptionsMeta[language] || langOptionsMeta['zh-Hant'];
    const full = langTrigger.querySelector('.lang-label-full');
    const short = langTrigger.querySelector('.lang-label-short');
    if (full) full.textContent = meta.label;
    if (short) short.textContent = meta.shortLabel;
    langTrigger.setAttribute('aria-label', meta.ariaPrefix + ': ' + meta.label);
    langMenu.setAttribute('aria-label', meta.ariaPrefix);
    for (const btn of langOptionButtons) {
      const active = btn.dataset.lang === language;
      btn.setAttribute('aria-selected', String(active));
      let check = btn.querySelector('.lang-check');
      if (active && !check) {
        check = document.createElement('span');
        check.className = 'lang-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '✓';
        btn.append(check);
      } else if (!active && check) {
        check.remove();
      }
    }
  }

  function commitLanguage(nextLang) {
    language = normalizeLanguage(nextLang) || 'zh-Hant';
    try { localStorage.setItem(key, language); } catch {}
    try {
      const url = new URL(location.href);
      if (language === 'zh-Hant') url.searchParams.delete('lang');
      else url.searchParams.set('lang', language);
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    } catch {}
    apply();
  }

  function apply() {
    observer.disconnect();
    if (select) select.value = language;
    syncLangSwitcher();
    document.documentElement.lang = language;
    for (const root of roots) if (root) localize(root);
    observe();
  }

  window.savvySearchText = value => language === 'zh-Hant' ? String(value || '') : translate(String(value || ''), language);

  if (select) {
    select.addEventListener('change', () => commitLanguage(select.value));
  }

  if (langSwitcher && langTrigger && langMenu) {
    langTrigger.addEventListener('click', () => {
      setLangMenuOpen(langMenu.hidden);
    });
    langTrigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setLangMenuOpen(true);
        const activeIdx = langOptionButtons.findIndex(btn => btn.dataset.lang === language);
        langOptionButtons[activeIdx >= 0 ? activeIdx : 0]?.focus();
      }
    });
    langOptionButtons.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        setLangMenuOpen(false);
        commitLanguage(btn.dataset.lang);
        langTrigger.focus();
      });
      btn.addEventListener('keydown', event => {
        const count = langOptionButtons.length;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          langOptionButtons[(index + 1) % count]?.focus();
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          langOptionButtons[(index - 1 + count) % count]?.focus();
        } else if (event.key === 'Home') {
          event.preventDefault();
          langOptionButtons[0]?.focus();
        } else if (event.key === 'End') {
          event.preventDefault();
          langOptionButtons[count - 1]?.focus();
        }
      });
    });
    document.addEventListener('pointerdown', event => {
      if (langMenu.hidden) return;
      if (event.target instanceof Node && langSwitcher.contains(event.target)) return;
      setLangMenuOpen(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !langMenu.hidden) {
        setLangMenuOpen(false);
        langTrigger.focus();
      }
    });
  }

  apply();
})();
