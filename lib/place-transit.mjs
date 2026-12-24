/**
 * Deterministic haversine-verified transit validation & resolution for Savvy places.
 *
 * Pure ES module (zero Node fs imports) shared by:
 * - build-time pack sanitization (`lib/social-places-filter.mjs`, `scripts/build-social-pack.mjs`)
 * - SSR metadata/FAQ/Markdown builders (`lib/place-seo.mjs`, `app/place/[slug]/page.tsx`)
 * - 92k Tier-3 directory hydration (`lib/places-directory.ts`)
 * - unit & property tests (`tests/unit/*.test.mjs`)
 *
 * Eliminates four systematic upstream POI transit bug classes:
 *   A. Wrong-city / wrong-station / haversine-violating walk-time claims
 *      (e.g. Yilan City shop claiming "羅東車站步行約 5 分鐘" 8 km away, or
 *       Taitung City shop claiming "太麻裡火車站步行約 5 分鐘" 21 km away).
 *   B. Non-station, defunct, or troll POIs masquerading as transit stations
 *      (e.g. "張ㄏ襪車站", "花蓮7號鬆餅站", "花蓮高鐵站", "鹿港車站", "多良火車站").
 *   C. Stationless bare exit labels ("地鐵 D口（步行約 12 分鐘）", "B（步行約 3 分鐘）").
 *   D. Malformed/duplicate suffixes & simplified-char glitches ("Station站", "駅站", "太麻裡").
 */

const EARTH_RADIUS_M = 6_371_000;
const DEG_TO_RAD = Math.PI / 180;

/** Urban walking pace used for realistic walk-time calculation (~4.8 km/h). */
export const WALK_METERS_PER_MINUTE = 80;

/** Maximum haversine distance (meters) allowed for any walking-time claim (~15 min). */
export const MAX_WALK_CLAIM_METERS = 1_200;

/** Maximum haversine distance (meters) allowed for short walk claims (<= 6 min, e.g. "步行約 5 分鐘"). */
export const MAX_SHORT_WALK_CLAIM_METERS = 650;

/** Maximum haversine distance (meters) for linking a Taipei MRT station guide. */
export const MAX_METRO_LINK_METERS = 1_000;

/** Maximum haversine distance (meters) to show driving/scooter distance guidance to a rail station. */
export const MAX_TRANSIT_REFERENCE_METERS = 8_000;

/**
 * Great-circle distance in meters between two WGS-84 coordinates.
 * Returns `Infinity` if any coordinate is non-finite or out of range.
 */
export function haversineMeters(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== "number" ||
    typeof lng1 !== "number" ||
    typeof lat2 !== "number" ||
    typeof lng2 !== "number" ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2) ||
    lat1 < -90 ||
    lat1 > 90 ||
    lat2 < -90 ||
    lat2 > 90 ||
    lng1 < -180 ||
    lng1 > 180 ||
    lng2 < -180 ||
    lng2 > 180
  ) {
    return Number.POSITIVE_INFINITY;
  }
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isValidCoord(lat, lng) {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Verified operating Taiwan rail / HSR / MRT station gazetteer (WGS-84).
 * Fields: [id, nameZh, city, lat, lng, kind, metroSlug, aliases]
 */
const RAW_TAIWAN_STATIONS = [
  // ── THSR 高鐵 (12 stations) ──
  ["thsr_nangang", "高鐵南港站", "taipei", 25.0532, 121.6070, "thsr", "nangang", ["南港高鐵站"]],
  ["thsr_taipei", "高鐵台北站", "taipei", 25.0478, 121.5170, "thsr", "taipei-main-station", ["台北高鐵站", "臺北高鐵站"]],
  ["thsr_banqiao", "高鐵板橋站", "new_taipei", 25.0143, 121.4638, "thsr", "banqiao", ["板橋高鐵站"]],
  ["thsr_taoyuan", "高鐵桃園站", "taoyuan", 25.0132, 121.2150, "thsr", null, ["桃園高鐵站", "捷運高鐵桃園站"]],
  ["thsr_hsinchu", "高鐵新竹站", "hsinchu", 24.8084, 121.0402, "thsr", null, ["新竹高鐵站", "六家車站"]],
  ["thsr_miaoli", "高鐵苗栗站", "miaoli", 24.6054, 120.8254, "thsr", null, ["苗栗高鐵站", "豐富車站"]],
  ["thsr_taichung", "高鐵台中站", "taichung", 24.1119, 120.6157, "thsr", null, ["台中高鐵站", "臺中高鐵站", "捷運高鐵台中站", "新烏日車站", "新烏日火車站", "新烏日站", "台鐵新烏日站"]],
  ["thsr_changhua", "高鐵彰化站", "changhua", 23.8743, 120.5745, "thsr", null, ["彰化高鐵站"]],
  ["thsr_yunlin", "高鐵雲林站", "yunlin", 23.7363, 120.4165, "thsr", null, ["雲林高鐵站", "雲林站"]],
  ["thsr_chiayi", "高鐵嘉義站", "chiayi", 23.4595, 120.3233, "thsr", null, ["嘉義高鐵站"]],
  ["thsr_tainan", "高鐵台南站", "tainan", 22.9248, 120.2857, "thsr", null, ["台南高鐵站", "臺南高鐵站", "台南市高鐵站", "歸仁高鐵站", "沙崙車站"]],
  ["thsr_zuoying", "高鐵左營站", "kaohsiung", 22.6873, 120.3075, "thsr", null, ["高雄高鐵左營站", "左營高鐵站", "新左營車站", "新左營火車站", "捷運左營站"]],

  // ── Taipei MRT (R / BL / G / O / BR / Y) with metroSlug ──
  ["mrt_guangci", "捷運廣慈／奉天宮站", "taipei", 25.0365, 121.5844, "mrt", "guangci-fengtian-temple", ["廣慈／奉天宮站", "廣慈奉天宮站"]],
  ["mrt_xiangshan", "捷運象山站", "taipei", 25.0328, 121.5701, "mrt", "xiangshan", ["象山站"]],
  ["mrt_101", "捷運台北101／世貿站", "taipei", 25.0331, 121.5637, "mrt", "taipei-101-world-trade-center", ["台北101/世貿站", "捷運台北101/世貿站", "台北101世貿站", "世貿站"]],
  ["mrt_xinyi_anhe", "捷運信義安和站", "taipei", 25.0333, 121.5535, "mrt", "xinyi-anhe", ["信義安和站", "MRT Xinyi Anhe"]],
  ["mrt_daan", "捷運大安站", "taipei", 25.0330, 121.5435, "mrt", "daan", ["大安站"]],
  ["mrt_daan_park", "捷運大安森林公園站", "taipei", 25.0334, 121.5349, "mrt", "daan-park", ["大安森林公園站"]],
  ["mrt_dongmen", "捷運東門站", "taipei", 25.0338, 121.5287, "mrt", "dongmen", ["東門站"]],
  ["mrt_cks", "捷運中正紀念堂站", "taipei", 25.0327, 121.5183, "mrt", "chiang-kai-shek-memorial-hall", ["中正紀念堂站"]],
  ["mrt_ntu_hosp", "捷運台大醫院站", "taipei", 25.0413, 121.5162, "mrt", "ntu-hospital", ["台大醫院站", "臺大醫院站"]],
  ["mrt_taipei_main", "台北車站", "taipei", 25.0478, 121.5170, "mrt", "taipei-main-station", ["台北火車站", "臺北車站", "臺北火車站", "捷運台北車站", "台北駅前"]],
  ["mrt_zhongshan", "捷運中山站", "taipei", 25.0527, 121.5204, "mrt", "zhongshan", ["中山站"]],
  ["mrt_shuanglian", "捷運雙連站", "taipei", 25.0578, 121.5206, "mrt", "shuanglian", ["雙連站"]],
  ["mrt_minquan_w", "捷運民權西路站", "taipei", 25.0629, 121.5193, "mrt", "minquan-west-road", ["民權西路站"]],
  ["mrt_yuanshan", "捷運圓山站", "taipei", 25.0713, 121.5201, "mrt", "yuanshan", ["圓山站", "MRT Yuanshan"]],
  ["mrt_jiantan", "捷運劍潭站", "taipei", 25.0849, 121.5251, "mrt", "jiantan", ["劍潭站"]],
  ["mrt_shilin", "捷運士林站", "taipei", 25.0935, 121.5262, "mrt", "shilin", ["士林站"]],
  ["mrt_zhishan", "捷運芝山站", "taipei", 25.1030, 121.5225, "mrt", "zhishan", ["芝山站"]],
  ["mrt_mingde", "捷運明德站", "taipei", 25.1097, 121.5188, "mrt", "mingde", ["明德站"]],
  ["mrt_shipai", "捷運石牌站", "taipei", 25.1145, 121.5156, "mrt", "shipai", ["石牌站"]],
  ["mrt_qilian", "捷運唭哩岸站", "taipei", 25.1209, 121.5063, "mrt", "qilian", ["唭哩岸站"]],
  ["mrt_qiyan", "捷運奇岩站", "taipei", 25.1255, 121.5011, "mrt", "qiyan", ["奇岩站"]],
  ["mrt_beitou", "捷運北投站", "taipei", 25.1318, 121.4986, "mrt", "beitou", ["北投站"]],
  ["mrt_xinbeitou", "捷運新北投站", "taipei", 25.1369, 121.5025, "mrt", "xinbeitou", ["新北投站"]],
  ["mrt_fuxinggang", "捷運復興崗站", "taipei", 25.1375, 121.4854, "mrt", "fuxinggang", ["復興崗站"]],
  ["mrt_zhongyi", "捷運忠義站", "taipei", 25.1309, 121.4734, "mrt", "zhongyi", ["忠義站"]],
  ["mrt_guandu", "捷運關渡站", "taipei", 25.1256, 121.4671, "mrt", "guandu", ["關渡站"]],
  ["mrt_zhuwei", "捷運竹圍站", "new_taipei", 25.1369, 121.4595, "mrt", "zhuwei", ["竹圍站", "竹圍車站"]],
  ["mrt_hongshulin", "捷運紅樹林站", "new_taipei", 25.1540, 121.4589, "mrt", "hongshulin", ["紅樹林站"]],
  ["mrt_tamsui", "捷運淡水站", "new_taipei", 25.1678, 121.4456, "mrt", "tamsui", ["淡水站", "淡水捷運站"]],
  ["mrt_dingpu", "捷運頂埔站", "new_taipei", 24.9601, 121.4184, "mrt", "dingpu", ["頂埔站"]],
  ["mrt_yongning", "捷運永寧站", "new_taipei", 24.9667, 121.4361, "mrt", "yongning", ["永寧站"]],
  ["mrt_tucheng", "捷運土城站", "new_taipei", 24.9731, 121.4443, "mrt", "tucheng", ["土城站"]],
  ["mrt_haishan", "捷運海山站", "new_taipei", 24.9853, 121.4488, "mrt", "haishan", ["海山站"]],
  ["mrt_far_eastern", "捷運亞東醫院站", "new_taipei", 24.9980, 121.4525, "mrt", "far-eastern-hospital", ["亞東醫院站"]],
  ["mrt_fuzhong", "捷運府中站", "new_taipei", 25.0086, 121.4594, "mrt", "fuzhong", ["府中站"]],
  ["mrt_banqiao", "捷運板橋站", "new_taipei", 25.0143, 121.4638, "mrt", "banqiao", ["板橋站", "板橋車站", "板橋火車站"]],
  ["mrt_xinpu", "捷運新埔站", "new_taipei", 25.0237, 121.4684, "mrt", "xinpu", ["新埔站"]],
  ["mrt_jiangzicui", "捷運江子翠站", "new_taipei", 25.0300, 121.4724, "mrt", "jiangzicui", ["江子翠站"]],
  ["mrt_longshan", "捷運龍山寺站", "taipei", 25.0353, 121.4998, "mrt", "longshan-temple", ["龍山寺站"]],
  ["mrt_ximen", "捷運西門站", "taipei", 25.0421, 121.5083, "mrt", "ximen", ["西門站", "西門六號出口"]],
  ["mrt_shandao", "捷運善導寺站", "taipei", 25.0448, 121.5232, "mrt", "shandao-temple", ["善導寺站"]],
  ["mrt_zx_xinsheng", "捷運忠孝新生站", "taipei", 25.0424, 121.5329, "mrt", "zhongxiao-xinsheng", ["忠孝新生站", "MRT Zhongxiao Xinsheng"]],
  ["mrt_zx_fuxing", "捷運忠孝復興站", "taipei", 25.0416, 121.5438, "mrt", "zhongxiao-fuxing", ["忠孝復興站"]],
  ["mrt_zx_dunhua", "捷運忠孝敦化站", "taipei", 25.0415, 121.5511, "mrt", "zhongxiao-dunhua", ["忠孝敦化站", "MRT Zhongxiao Dunhua"]],
  ["mrt_sys_hall", "捷運國父紀念館站", "taipei", 25.0413, 121.5578, "mrt", "sun-yat-sen-memorial-hall", ["國父紀念館站"]],
  ["mrt_city_hall", "捷運市政府站", "taipei", 25.0412, 121.5652, "mrt", "taipei-city-hall", ["市政府站", "市府站"]],
  ["mrt_yongchun", "捷運永春站", "taipei", 25.0409, 121.5763, "mrt", "yongchun", ["永春站"]],
  ["mrt_houshanpi", "捷運後山埤站", "taipei", 25.0444, 121.5825, "mrt", "houshanpi", ["後山埤站"]],
  ["mrt_kunyang", "捷運昆陽站", "taipei", 25.0505, 121.5933, "mrt", "kunyang", ["昆陽站"]],
  ["mrt_nangang", "捷運南港站", "taipei", 25.0521, 121.6067, "mrt", "nangang", ["南港站", "南港車站", "南港火車站"]],
  ["mrt_nangang_ex", "捷運南港展覽館站", "taipei", 25.0553, 121.6175, "mrt", "nangang-exhibition-center", ["南港展覽館站"]],
  ["mrt_xindian", "捷運新店站", "new_taipei", 24.9579, 121.5376, "mrt", "xindian", ["新店站"]],
  ["mrt_xindian_office", "捷運新店區公所站", "new_taipei", 24.9673, 121.5413, "mrt", "xindian-district-office", ["新店區公所站"]],
  ["mrt_qizhang", "捷運七張站", "new_taipei", 24.9752, 121.5430, "mrt", "qizhang", ["七張站"]],
  ["mrt_xiaobitan", "捷運小碧潭站", "new_taipei", 24.9718, 121.5305, "mrt", "xiaobitan", ["小碧潭站"]],
  ["mrt_dapinglin", "捷運大坪林站", "new_taipei", 24.9829, 121.5414, "mrt", "dapinglin", ["大坪林站"]],
  ["mrt_jingmei", "捷運景美站", "taipei", 24.9932, 121.5410, "mrt", "jingmei", ["景美站"]],
  ["mrt_wanlong", "捷運萬隆站", "taipei", 25.0019, 121.5390, "mrt", "wanlong", ["萬隆站"]],
  ["mrt_gongguan", "捷運公館站", "taipei", 25.0149, 121.5342, "mrt", "gongguan", ["公館站"]],
  ["mrt_taipower", "捷運台電大樓站", "taipei", 25.0207, 121.5282, "mrt", "taipower-building", ["台電大樓站", "臺電大樓站"]],
  ["mrt_guting", "捷運古亭站", "taipei", 25.0264, 121.5229, "mrt", "guting", ["古亭站", "MRT Guting"]],
  ["mrt_xiaonanmen", "捷運小南門站", "taipei", 25.0355, 121.5105, "mrt", "xiaonanmen", ["小南門站", "MRT Xiaonanmen"]],
  ["mrt_beimen", "捷運北門站", "taipei", 25.0496, 121.5102, "mrt", "beimen", ["北門站"]],
  ["mrt_sj_nanjing", "捷運松江南京站", "taipei", 25.0520, 121.5331, "mrt", "songjiang-nanjing", ["松江南京站"]],
  ["mrt_nj_fuxing", "捷運南京復興站", "taipei", 25.0523, 121.5440, "mrt", "nanjing-fuxing", ["南京復興站"]],
  ["mrt_arena", "捷運台北小巨蛋站", "taipei", 25.0520, 121.5517, "mrt", "xiaojudan", ["台北小巨蛋站", "小巨蛋站"]],
  ["mrt_nj_sanmin", "捷運南京三民站", "taipei", 25.0517, 121.5637, "mrt", "nanjing-sanmin", ["南京三民站", "MRT Nanjing Sanmin"]],
  ["mrt_songshan", "捷運松山站", "taipei", 25.0501, 121.5777, "mrt", "raohe-songshan", ["松山站", "松山車站", "松山火車站"]],
  ["mrt_nanshijiao", "捷運南勢角站", "new_taipei", 24.9901, 121.5092, "mrt", "nanshijiao", ["南勢角站"]],
  ["mrt_jingan", "捷運景安站", "new_taipei", 24.9939, 121.5050, "mrt", "jingan", ["景安站"]],
  ["mrt_yongan", "捷運永安市場站", "new_taipei", 25.0029, 121.5112, "mrt", "yongan-market", ["永安市場站"]],
  ["mrt_dingxi", "捷運頂溪站", "new_taipei", 25.0138, 121.5155, "mrt", "dingxi", ["頂溪站"]],
  ["mrt_xingtian", "捷運行天宮站", "taipei", 25.0597, 121.5332, "mrt", "xingtian-temple", ["行天宮站"]],
  ["mrt_zs_elem", "捷運中山國小站", "taipei", 25.0627, 121.5264, "mrt", "zhongshan-elementary-school", ["中山國小站"]],
  ["mrt_daqiaotou", "捷運大橋頭站", "taipei", 25.0630, 121.5129, "mrt", "daqiaotou", ["大橋頭站"]],
  ["mrt_tpe_bridge", "捷運台北橋站", "new_taipei", 25.0632, 121.5003, "mrt", "taipei-bridge", ["台北橋站", "臺北橋站"]],
  ["mrt_cailiao", "捷運菜寮站", "new_taipei", 25.0602, 121.4922, "mrt", "cailiao", ["菜寮站", "三重區菜寮站"]],
  ["mrt_sanchong", "捷運三重站", "new_taipei", 25.0558, 121.4847, "mrt", "sanchong", ["三重站"]],
  ["mrt_xianse", "捷運先嗇宮站", "new_taipei", 25.0465, 121.4719, "mrt", "xianse-temple", ["先嗇宮站"]],
  ["mrt_touqianzhuang", "捷運頭前庄站", "new_taipei", 25.0397, 121.4617, "mrt", "touqianzhuang", ["頭前庄站"]],
  ["mrt_xinzhuang", "捷運新莊站", "new_taipei", 25.0361, 121.4525, "mrt", "xinzhuang", ["新莊站"]],
  ["mrt_fujen", "捷運輔大站", "new_taipei", 25.0327, 121.4355, "mrt", "fu-jen-university", ["輔大站"]],
  ["mrt_danfeng", "捷運丹鳳站", "new_taipei", 25.0289, 121.4227, "mrt", "danfeng", ["丹鳳站"]],
  ["mrt_huilong", "捷運迴龍站", "new_taipei", 25.0218, 121.4119, "mrt", "huilong", ["迴龍站"]],
  ["mrt_sc_elem", "捷運三重國小站", "new_taipei", 25.0703, 121.4968, "mrt", "sanchong-elementary-school", ["三重國小站"]],
  ["mrt_sanhe_jh", "捷運三和國中站", "new_taipei", 25.0767, 121.4864, "mrt", "sanhe-junior-high-school", ["三和國中站"]],
  ["mrt_ignatius", "捷運徐匯中學站", "new_taipei", 25.0808, 121.4796, "mrt", "st-ignatius-high-school", ["徐匯中學站"]],
  ["mrt_sanmin_hs", "捷運三民高中站", "new_taipei", 25.0856, 121.4733, "mrt", "sanmin-senior-high-school", ["三民高中站"]],
  ["mrt_luzhou", "捷運蘆洲站", "new_taipei", 25.0915, 121.4645, "mrt", "luzhou", ["蘆洲站"]],
  ["mrt_zoo", "捷運動物園站", "taipei", 24.9982, 121.5793, "mrt", "taipei-zoo", ["動物園站"]],
  ["mrt_muzha", "捷運木柵站", "taipei", 24.9982, 121.5732, "mrt", "muzha", ["木柵站"]],
  ["mrt_wanfang_comm", "捷運萬芳社區站", "taipei", 24.9986, 121.5681, "mrt", "wanfang-community", ["萬芳社區站"]],
  ["mrt_wanfang_hosp", "捷運萬芳醫院站", "taipei", 24.9994, 121.5581, "mrt", "wanfang-hospital", ["萬芳醫院站"]],
  ["mrt_xinhai", "捷運辛亥站", "taipei", 25.0055, 121.5571, "mrt", "xinhai", ["辛亥站"]],
  ["mrt_linguang", "捷運麟光站", "taipei", 25.0185, 121.5588, "mrt", "linguang", ["麟光站"]],
  ["mrt_liuzhangli", "捷運六張犁站", "taipei", 25.0238, 121.5531, "mrt", "liuzhangli", ["六張犁站"]],
  ["mrt_tech_bldg", "捷運科技大樓站", "taipei", 25.0261, 121.5435, "mrt", "technology-building", ["科技大樓站"]],
  ["mrt_zs_jh", "捷運中山國中站", "taipei", 25.0608, 121.5442, "mrt", "zhongshan-junior-high-school", ["中山國中站"]],
  ["mrt_tsa", "捷運松山機場站", "taipei", 25.0630, 121.5519, "mrt", "songshan-airport", ["松山機場站"]],
  ["mrt_dazhi", "捷運大直站", "taipei", 25.0795, 121.5469, "mrt", "dazhi", ["大直站"]],
  ["mrt_jiannan", "捷運劍南路站", "taipei", 25.0848, 121.5556, "mrt", "jiannan-road", ["劍南路站"]],
  ["mrt_xihu", "捷運西湖站", "taipei", 25.0821, 121.5672, "mrt", "xihu", ["西湖站"]],
  ["mrt_gangqian", "捷運港墘站", "taipei", 25.0800, 121.5751, "mrt", "gangqian", ["港墘站"]],
  ["mrt_wende", "捷運文德站", "taipei", 25.0785, 121.5848, "mrt", "wende", ["文德站"]],
  ["mrt_neihu", "捷運內湖站", "taipei", 25.0837, 121.5944, "mrt", "neihu", ["內湖站"]],
  ["mrt_dahu", "捷運大湖公園站", "taipei", 25.0838, 121.6021, "mrt", "dahu-park", ["大湖公園站"]],
  ["mrt_huzhou", "捷運葫洲站", "taipei", 25.0727, 121.6072, "mrt", "huzhou", ["葫洲站"]],
  ["mrt_donghu", "捷運東湖站", "taipei", 25.0672, 121.6115, "mrt", "donghu", ["東湖站"]],
  ["mrt_nangang_sp", "捷運南港軟體園區站", "taipei", 25.0599, 121.6159, "mrt", "nangang-software-park", ["南港軟體園區站"]],
  ["mrt_shisizhang", "捷運十四張站", "new_taipei", 24.9844, 121.5280, "mrt", null, ["十四張站"]],
  ["mrt_xiulang", "捷運秀朗橋站", "new_taipei", 24.9906, 121.5250, "mrt", null, ["秀朗橋站"]],
  ["mrt_jingping", "捷運景平站", "new_taipei", 24.9919, 121.5162, "mrt", null, ["景平站"]],
  ["mrt_zhonghe", "捷運中和站", "new_taipei", 25.0019, 121.4961, "mrt", null, ["中和站"]],
  ["mrt_qiaohe", "捷運橋和站", "new_taipei", 25.0044, 121.4903, "mrt", null, ["橋和站"]],
  ["mrt_zhongyuan", "捷運中原站", "new_taipei", 25.0084, 121.4840, "mrt", null, ["中原站"]],
  ["mrt_banxin", "捷運板新站", "new_taipei", 25.0144, 121.4723, "mrt", null, ["板新站"]],
  ["mrt_xinpu_ms", "捷運新埔民生站", "new_taipei", 25.0261, 121.4669, "mrt", null, ["新埔民生站"]],
  ["mrt_xingfu", "捷運幸福站", "new_taipei", 25.0499, 121.4601, "mrt", null, ["幸福站"]],
  ["mrt_nt_ind", "捷運新北產業園區站", "new_taipei", 25.0615, 121.4599, "mrt", null, ["新北產業園區站"]],

  // ── Taichung MRT Green Line (18 stations) ──
  ["tcmrt_beitun", "台中捷運北屯總站", "taichung", 24.1869, 120.7082, "mrt", null, ["捷運北屯總站"]],
  ["tcmrt_jiushe", "台中捷運舊社站", "taichung", 24.1822, 120.7073, "mrt", null, ["捷運舊社站"]],
  ["tcmrt_songzhu", "台中捷運松竹站", "taichung", 24.1804, 120.7019, "mrt", null, ["捷運松竹站", "台鐵松竹站", "松竹車站"]],
  ["tcmrt_siwei", "台中捷運四維國小站", "taichung", 24.1707, 120.6928, "mrt", null, ["捷運四維國小站"]],
  ["tcmrt_wx_chongde", "台中捷運文心崇德站", "taichung", 24.1721, 120.6848, "mrt", null, ["捷運文心崇德站", "文心崇德站"]],
  ["tcmrt_wx_zhongqing", "台中捷運文心中清站", "taichung", 24.1736, 120.6725, "mrt", null, ["捷運文心中清站", "文心中清站"]],
  ["tcmrt_wh_hs", "台中捷運文華高中站", "taichung", 24.1718, 120.6602, "mrt", null, ["捷運文華高中站", "文華高中站"]],
  ["tcmrt_wx_yinghua", "台中捷運文心櫻花站", "taichung", 24.1674, 120.6524, "mrt", null, ["捷運文心櫻花站", "文心櫻花站"]],
  ["tcmrt_city_hall", "台中捷運市政府站", "taichung", 24.1621, 120.6495, "mrt", null, ["台中市政府站"]],
  ["tcmrt_shuian", "台中捷運水安宮站", "taichung", 24.1526, 120.6468, "mrt", null, ["捷運水安宮站", "水安宮站"]],
  ["tcmrt_wx_park", "台中捷運文心森林公園站", "taichung", 24.1456, 120.6465, "mrt", null, ["捷運文心森林公園站", "文心森林公園站"]],
  ["tcmrt_nantun", "台中捷運南屯站", "taichung", 24.1407, 120.6465, "mrt", null, ["捷運南屯站", "南屯站"]],
  ["tcmrt_fengle", "台中捷運豐樂公園站", "taichung", 24.1322, 120.6465, "mrt", null, ["捷運豐樂公園站", "豐樂公園站"]],
  ["tcmrt_daqing", "台中捷運大慶站", "taichung", 24.1190, 120.6479, "mrt", null, ["捷運大慶站", "大慶車站"]],
  ["tcmrt_jiuzhangli", "台中捷運九張犁站", "taichung", 24.1112, 120.6378, "mrt", null, ["捷運九張犁站"]],
  ["tcmrt_jiude", "台中捷運九德站", "taichung", 24.1095, 120.6305, "mrt", null, ["捷運九德站"]],
  ["tcmrt_wuri", "台中捷運烏日站", "taichung", 24.1086, 120.6227, "mrt", null, ["捷運烏日站", "烏日車站"]],

  // ── Kaohsiung MRT Red & Orange Lines (key stations) ──
  ["khmrt_gangshan", "高雄捷運岡山車站", "kaohsiung", 22.7924, 120.2999, "mrt", null, ["岡山車站", "岡山火車站"]],
  ["khmrt_gangshan_s", "高雄捷運岡山高醫站", "kaohsiung", 22.7806, 120.3016, "mrt", null, ["岡山高醫站", "南岡山站"]],
  ["khmrt_nanzih_sp", "高雄捷運楠梓科技園區站", "kaohsiung", 22.7186, 120.3072, "mrt", null, ["楠梓科技園區站", "楠梓加工區站"]],
  ["khmrt_world_games", "高雄捷運世運站", "kaohsiung", 22.7021, 120.3025, "mrt", null, ["捷運世運站"]],
  ["khmrt_eco", "高雄捷運生態園區站", "kaohsiung", 22.6768, 120.3065, "mrt", null, ["捷運生態園區站", "生態園區站"]],
  ["khmrt_arena", "高雄捷運巨蛋站", "kaohsiung", 22.6665, 120.3031, "mrt", null, ["捷運巨蛋站", "巨蛋站"]],
  ["khmrt_aouzihdi", "高雄捷運凹子底站", "kaohsiung", 22.6566, 120.3031, "mrt", null, ["捷運凹子底站", "凹子底站"]],
  ["khmrt_houyi", "高雄捷運後驛站", "kaohsiung", 22.6484, 120.3033, "mrt", null, ["捷運後驛站", "後驛站"]],
  ["khmrt_kh_main", "高雄車站", "kaohsiung", 22.6396, 120.3021, "tra", null, ["高雄火車站", "捷運高雄車站"]],
  ["khmrt_formosa", "高雄捷運美麗島站", "kaohsiung", 22.6314, 120.3019, "mrt", null, ["捷運美麗島站", "美麗島站"]],
  ["khmrt_central_park", "高雄捷運中央公園站", "kaohsiung", 22.6245, 120.3011, "mrt", null, ["捷運中央公園站", "中央公園站"]],
  ["khmrt_sanduo", "高雄捷運三多商圈站", "kaohsiung", 22.6138, 120.3047, "mrt", null, ["捷運三多商圈站", "三多商圈站"]],
  ["khmrt_shihjia", "高雄捷運獅甲站", "kaohsiung", 22.6058, 120.3077, "mrt", null, ["捷運獅甲站", "獅甲站"]],
  ["khmrt_kaisyuan", "高雄捷運凱旋站", "kaohsiung", 22.5968, 120.3152, "mrt", null, ["捷運凱旋站", "凱旋站"]],
  ["khmrt_ciaojhen", "高雄捷運前鎮高中站", "kaohsiung", 22.5885, 120.3219, "mrt", null, ["捷運前鎮高中站"]],
  ["khmrt_caoya", "高雄捷運草衙站", "kaohsiung", 22.5802, 120.3284, "mrt", null, ["捷運草衙站"]],
  ["khmrt_airport", "高雄捷運高雄國際機場站", "kaohsiung", 22.5701, 120.3419, "mrt", null, ["高雄國際機場站"]],
  ["khmrt_siaogang", "高雄捷運小港站", "kaohsiung", 22.5648, 120.3538, "mrt", null, ["捷運小港站", "小港站"]],
  ["khmrt_hamasen", "高雄捷運哈瑪星站", "kaohsiung", 22.6215, 120.2747, "mrt", null, ["捷運哈瑪星站", "哈瑪星站", "西子灣站", "捷運西子灣站"]],
  ["khmrt_yanchengpu", "高雄捷運鹽埕埔站", "kaohsiung", 22.6235, 120.2837, "mrt", null, ["捷運鹽埕埔站", "鹽埕埔站"]],
  ["khmrt_qianjin", "高雄捷運前金站", "kaohsiung", 22.6289, 120.2943, "mrt", null, ["捷運前金站", "市議會站", "捷運市議會站"]],
  ["khmrt_xinyi_elem", "高雄捷運信義國小站", "kaohsiung", 22.6309, 120.3119, "mrt", null, ["捷運信義國小站", "信義國小站"]],
  ["khmrt_cultural", "高雄捷運文化中心站", "kaohsiung", 22.6303, 120.3177, "mrt", null, ["捷運文化中心站", "文化中心站"]],
  ["khmrt_wukuaicuo", "高雄捷運五塊厝站", "kaohsiung", 22.6295, 120.3282, "mrt", null, ["捷運五塊厝站", "五塊厝站"]],
  ["khmrt_martial", "高雄捷運苓雅運動園區站", "kaohsiung", 22.6272, 120.3350, "mrt", null, ["捷運技擊館站", "技擊館站"]],
  ["khmrt_weiyuying", "高雄捷運衛武營站", "kaohsiung", 22.6242, 120.3414, "mrt", null, ["捷運衛武營站", "衛武營站"]],
  ["khmrt_fengshan_w", "高雄捷運鳳山西站", "kaohsiung", 22.6246, 120.3484, "mrt", null, ["捷運鳳山西站"]],
  ["khmrt_fengshan", "高雄捷運鳳山站", "kaohsiung", 22.6273, 120.3558, "mrt", null, ["捷運鳳山站", "鳳山車站", "鳳山火車站"]],
  ["khmrt_dadong", "高雄捷運大東站", "kaohsiung", 22.6253, 120.3632, "mrt", null, ["捷運大東站", "大東站"]],
  ["khmrt_fengshan_jh", "高雄捷運鳳山國中站", "kaohsiung", 22.6245, 120.3702, "mrt", null, ["捷運鳳山國中站"]],
  ["khmrt_daliao", "高雄捷運大寮站", "kaohsiung", 22.6229, 120.3902, "mrt", null, ["捷運大寮站"]],

  // ── Taoyuan Airport MRT (key stations) ──
  ["tymrt_a4", "機捷新莊副都心站", "new_taipei", 25.0593, 121.4459, "mrt", null, ["新莊副都心站"]],
  ["tymrt_a8", "機捷長庚醫院站", "taoyuan", 25.0608, 121.3704, "mrt", null, ["長庚醫院站"]],
  ["tymrt_a9", "機捷林口站", "new_taipei", 25.0658, 121.3616, "mrt", null, ["林口站"]],
  ["tymrt_a19", "機捷桃園體育園區站", "taoyuan", 25.0014, 121.2031, "mrt", null, ["桃園體育園區站"]],
  ["tymrt_a21", "機捷環北站", "taoyuan", 24.9675, 121.2194, "mrt", null, ["捷運環北站", "環北站"]],
  ["tymrt_a22", "機捷老街溪站", "taoyuan", 24.9569, 121.2189, "mrt", null, ["捷運老街溪站", "老街溪站", "捷運機場捷運a22車站"]],

  // ── Kaohsiung LRT Circular Line (popular food-hub stops) ──
  ["khlrt_c11", "輕軌真愛碼頭站", "kaohsiung", 22.6196, 120.2896, "mrt", null, ["捷運真愛碼頭站", "真愛碼頭站"]],
  ["khlrt_c12", "輕軌駁二大義站", "kaohsiung", 22.6194, 120.2842, "mrt", null, ["捷運駁二大義站", "駁二大義站"]],
  ["khlrt_c13", "輕軌駁二蓬萊站", "kaohsiung", 22.6203, 120.2797, "mrt", null, ["捷運駁二蓬萊站", "駁二蓬萊站"]],
  ["khlrt_c10", "輕軌光榮碼頭站", "kaohsiung", 22.6164, 120.2932, "mrt", null, ["捷運光榮碼頭站", "光榮碼頭站"]],
  ["khlrt_c15", "輕軌壽山公園站", "kaohsiung", 22.6263, 120.2768, "mrt", null, ["捷運高雄輕軌壽山公園站", "捷運壽山公園站", "壽山公園站"]],
  ["khlrt_c16", "輕軌文武聖殿站", "kaohsiung", 22.6309, 120.2810, "mrt", null, ["捷運文武聖殿站", "文武聖殿站"]],
  ["khlrt_c7", "輕軌軟體園區站", "kaohsiung", 22.6061, 120.3007, "mrt", null, ["捷運軟體園區站", "軟體園區站"]],
  ["khlrt_c25", "輕軌新上國小站", "kaohsiung", 22.6566, 120.3095, "mrt", null, ["捷運新上國小站", "新上國小站"]],
  ["khlrt_c34", "輕軌五權國小站", "kaohsiung", 22.6273, 120.3227, "mrt", null, ["捷運五權國小站", "五權國小站"]],

  // ── TRA 台鐵 (operating passenger stations across Taiwan) ──
  ["tra_keelung", "基隆車站", "keelung", 25.1318, 121.7389, "tra", null, ["基隆火車站", "台鐵基隆車站", "TRA Keelung", "基隆駅"]],
  ["tra_badu", "八堵車站", "keelung", 25.1084, 121.7290, "tra", null, ["八堵火車站"]],
  ["tra_qidu", "七堵車站", "keelung", 25.0928, 121.7141, "tra", null, ["七堵火車站"]],
  ["tra_xizhi", "汐止車站", "new_taipei", 25.0679, 121.6612, "tra", null, ["汐止火車站"]],
  ["tra_xike", "汐科車站", "new_taipei", 25.0626, 121.6464, "tra", null, ["汐科火車站"]],
  ["tra_wanhua", "萬華車站", "taipei", 25.0332, 121.5003, "tra", null, ["萬華火車站"]],
  ["tra_shulin", "樹林車站", "new_taipei", 24.9912, 121.4244, "tra", null, ["樹林火車站", "台鐵樹林車站", "Tra Shulin"]],
  ["tra_yingge", "鶯歌車站", "new_taipei", 24.9544, 121.3551, "tra", null, ["鶯歌火車站"]],
  ["tra_ruifang", "瑞芳車站", "new_taipei", 25.1089, 121.8062, "tra", null, ["瑞芳火車站"]],
  ["tra_shuangxi", "雙溪車站", "new_taipei", 25.0385, 121.8659, "tra", null, ["雙溪火車站"]],
  ["tra_fulong", "福隆車站", "new_taipei", 25.0160, 121.9447, "tra", null, ["福隆火車站"]],
  ["tra_taoyuan", "桃園車站", "taoyuan", 24.9892, 121.3135, "tra", null, ["桃園火車站", "台鐵桃園車站"]],
  ["tra_neili", "內壢車站", "taoyuan", 24.9728, 121.2583, "tra", null, ["內壢火車站", "內壢後火車站", "Neili Train Station"]],
  ["tra_zhongli", "中壢車站", "taoyuan", 24.9537, 121.2256, "tra", null, ["中壢火車站", "中壢後火車站", "台鐵中壢車站", "TRA Zhongli", "中壢站"]],
  ["tra_puxin", "埔心車站", "taoyuan", 24.9195, 121.1835, "tra", null, ["桃園埔心車站", "埔心火車站"]],
  ["tra_yangmei", "楊梅車站", "taoyuan", 24.9141, 121.1462, "tra", null, ["楊梅火車站"]],
  ["tra_hukou", "湖口車站", "hsinchu", 24.9028, 121.0442, "tra", null, ["湖口火車站"]],
  ["tra_xinfeng", "新豐車站", "hsinchu", 24.8695, 120.9967, "tra", null, ["新豐火車站"]],
  ["tra_zhubei", "竹北車站", "hsinchu", 24.8392, 121.0094, "tra", null, ["竹北火車站"]],
  ["tra_north_hsinchu", "北新竹車站", "hsinchu", 24.8087, 120.9838, "tra", null, ["北新竹火車站"]],
  ["tra_hsinchu", "新竹車站", "hsinchu", 24.8016, 120.9716, "tra", null, ["新竹火車站", "台鐵新竹車站", "TRA Hsinchu", "新竹站"]],
  ["tra_zhudong", "竹東車站", "hsinchu", 24.7383, 121.0947, "tra", null, ["新竹縣竹東火車站", "竹東火車站"]],
  ["tra_ronghua", "榮華車站", "hsinchu", 24.7484, 121.0835, "tra", null, ["榮華火車站"]],
  ["tra_zhunan", "竹南車站", "miaoli", 24.6865, 120.8808, "tra", null, ["竹南火車站"]],
  ["tra_miaoli", "苗栗車站", "miaoli", 24.5700, 120.8224, "tra", null, ["苗栗火車站"]],
  ["tra_yuanli", "苑裡車站", "miaoli", 24.4434, 120.6515, "tra", null, ["苑裡火車站", "苑里車站"]],
  ["tra_sanyi", "三義車站", "miaoli", 24.4207, 120.7739, "tra", null, ["三義火車站"]],
  ["tra_taian", "泰安車站", "taichung", 24.3313, 120.7420, "tra", null, ["泰安火車站"]],
  ["tra_houli", "后里車站", "taichung", 24.3095, 120.7329, "tra", null, ["后里火車站"]],
  ["tra_fengyuan", "豐原車站", "taichung", 24.2542, 120.7231, "tra", null, ["豐原火車站"]],
  ["tra_tanzi", "潭子車站", "taichung", 24.2127, 120.7054, "tra", null, ["潭子火車站"]],
  ["tra_taiyuan", "太原車站", "taichung", 24.1645, 120.7000, "tra", null, ["太原火車站"]],
  ["tra_taichung", "台中車站", "taichung", 24.1368, 120.6850, "tra", null, ["台中火車站", "臺中車站", "臺中火車站", "台中駅"]],
  ["tra_qingshui", "清水車站", "taichung", 24.2636, 120.5692, "tra", null, ["清水火車站"]],
  ["tra_shalu", "沙鹿車站", "taichung", 24.2371, 120.5575, "tra", null, ["沙鹿火車站"]],
  ["tra_dajia", "大甲車站", "taichung", 24.3444, 120.6271, "tra", null, ["大甲火車站"]],
  ["tra_changhua", "彰化車站", "changhua", 24.0816, 120.5385, "tra", null, ["彰化火車站", "台鐵彰化站"]],
  ["tra_yuanlin", "員林車站", "changhua", 23.9593, 120.5699, "tra", null, ["員林火車站"]],
  ["tra_tianzhong", "田中車站", "changhua", 23.8585, 120.5914, "tra", null, ["田中火車站"]],
  ["tra_douliu", "斗六車站", "yunlin", 23.7118, 120.5411, "tra", null, ["斗六火車站"]],
  ["tra_dounan", "斗南車站", "yunlin", 23.6730, 120.4809, "tra", null, ["斗南火車站"]],
  ["tra_minxiong", "民雄車站", "chiayi", 23.5551, 120.4316, "tra", null, ["民雄火車站"]],
  ["tra_jiabei", "嘉北車站", "chiayi", 23.4997, 120.4483, "tra", null, ["嘉北火車站"]],
  ["tra_chiayi", "嘉義車站", "chiayi", 23.4791, 120.4411, "tra", null, ["嘉義火車站", "台鐵嘉義車站"]],
  ["tra_alishan_beimen", "阿里山林鐵北門車站", "chiayi", 23.4875, 120.4596, "tra", null, ["阿里山森林鐵路", "阿裡山森林鐵路", "嘉義北門車站"]],
  ["tra_shuishang", "水上車站", "chiayi", 23.4337, 120.3994, "tra", null, ["水上火車站"]],
  ["tra_xinying", "新營車站", "tainan", 23.3067, 120.3231, "tra", null, ["新營火車站"]],
  ["tra_shanhua", "善化車站", "tainan", 23.1333, 120.3065, "tra", null, ["善化火車站"]],
  ["tra_xinshi", "新市車站", "tainan", 23.0681, 120.2901, "tra", null, ["新市站", "新市火車站"]],
  ["tra_yongkang", "永康車站", "tainan", 23.0384, 120.2535, "tra", null, ["永康火車站"]],
  ["tra_daqiao", "大橋車站", "tainan", 23.0193, 120.2244, "tra", null, ["大橋火車站"]],
  ["tra_tainan", "台南車站", "tainan", 22.9971, 120.2129, "tra", null, ["台南火車站", "臺南車站", "臺南火車站", "台南後火車站"]],
  ["tra_baoan", "保安車站", "tainan", 22.9330, 120.2316, "tra", null, ["保安火車站"]],
  ["tra_neiwei", "內惟車站", "kaohsiung", 22.6660, 120.2869, "tra", null, ["高雄市內惟車站"]],
  ["tra_museum", "美術館車站", "kaohsiung", 22.6540, 120.2815, "tra", null, ["台鐵美術館站"]],
  ["tra_pingtung", "屏東車站", "pingtung", 22.6693, 120.4862, "tra", null, ["屏東火車站", "Pingtung Station"]],
  ["tra_guilai", "歸來車站", "pingtung", 22.6524, 120.5034, "tra", null, ["台鐵歸來車站", "TRA Guilai"]],
  ["tra_chaozhou", "潮州車站", "pingtung", 22.5501, 120.5361, "tra", null, ["潮州火車站"]],
  ["tra_fangliao", "枋寮車站", "pingtung", 22.3680, 120.5951, "tra", null, ["枋寮火車站"]],
  ["tra_toucheng", "頭城車站", "yilan", 24.8589, 121.8226, "tra", null, ["頭城火車站"]],
  ["tra_waiao", "外澳車站", "yilan", 24.8837, 121.8458, "tra", null, ["外澳火車站"]],
  ["tra_jiaoxi", "礁溪車站", "yilan", 24.8270, 121.7753, "tra", null, ["礁溪火車站", "Jiaoxi Station"]],
  ["tra_yilan", "宜蘭車站", "yilan", 24.7544, 121.7582, "tra", null, ["宜蘭火車站", "台鐵宜蘭車站"]],
  ["tra_zhongli_yl", "中里車站", "yilan", 24.6976, 121.7672, "tra", null, ["中裡車站", "中里火車站"]],
  ["tra_luodong", "羅東車站", "yilan", 24.6778, 121.7745, "tra", null, ["羅東火車站", "宜蘭羅東車站", "Luodong Train Station"]],
  ["tra_dongshan", "冬山車站", "yilan", 24.6363, 121.7921, "tra", null, ["冬山火車站"]],
  ["tra_suao_new", "蘇澳新站", "yilan", 24.6090, 121.8271, "tra", null, ["蘇澳新車站"]],
  ["tra_suao", "蘇澳車站", "yilan", 24.5955, 121.8511, "tra", null, ["蘇澳火車站"]],
  ["tra_xincheng", "新城車站", "hualien", 24.1275, 121.6409, "tra", null, ["新城（太魯閣）車站", "新城火車站"]],
  ["tra_hualien", "花蓮車站", "hualien", 23.9933, 121.6012, "tra", null, ["花蓮火車站", "台鐵花蓮車站"]],
  ["tra_jian", "吉安車站", "hualien", 23.9681, 121.5825, "tra", null, ["吉安火車站"]],
  ["tra_shoufeng", "壽豐車站", "hualien", 23.8690, 121.5108, "tra", null, ["壽豐火車站"]],
  ["tra_fenglin", "鳳林車站", "hualien", 23.7463, 121.4470, "tra", null, ["鳳林火車站"]],
  ["tra_guangfu", "光復車站", "hualien", 23.6663, 121.4212, "tra", null, ["光復火車站"]],
  ["tra_ruisui", "瑞穗車站", "hualien", 23.4974, 121.3767, "tra", null, ["瑞穗火車站"]],
  ["tra_yuli", "玉里車站", "hualien", 23.3316, 121.3118, "tra", null, ["玉里火車站"]],
  ["tra_chishang", "池上車站", "taitung", 23.1262, 121.2194, "tra", null, ["池上火車站", "池上站", "池上駅"]],
  ["tra_guanshan", "關山車站", "taitung", 23.0457, 121.1644, "tra", null, ["關山火車站"]],
  ["tra_luye", "鹿野車站", "taitung", 22.9125, 121.1370, "tra", null, ["鹿野火車站"]],
  ["tra_taitung", "台東車站", "taitung", 22.7932, 121.1233, "tra", null, ["台東火車站", "臺東車站", "臺東火車站"]],
  ["tra_zhiben", "知本車站", "taitung", 22.7099, 121.0602, "tra", null, ["知本火車站"]],
  ["tra_taimali", "太麻里車站", "taitung", 22.6184, 121.0056, "tra", null, ["太麻里火車站", "太麻裡車站", "太麻裡火車站"]],
  ["tra_jinlun", "金崙車站", "taitung", 22.5315, 120.9672, "tra", null, ["金崙火車站"]],
  ["tra_dawu", "大武車站", "taitung", 22.3652, 120.9009, "tra", null, ["大武火車站"]],
  ["tra_jiji", "集集車站", "nantou", 23.8265, 120.7848, "tra", null, ["集集火車站"]],
  ["tra_shuili", "水里車站", "nantou", 23.8185, 120.8535, "tra", null, ["水里火車站"]],
  ["tra_checheng", "車埕車站", "nantou", 23.8325, 120.8655, "tra", null, ["車埕火車站"]],
];

export const TAIWAN_VERIFIED_STATIONS = Object.freeze(
  RAW_TAIWAN_STATIONS.map(([id, nameZh, city, lat, lng, kind, metroSlug, aliases]) =>
    Object.freeze({
      id,
      nameZh,
      city,
      lat,
      lng,
      kind,
      metroSlug,
      aliases: Object.freeze(aliases),
    }),
  ),
);

/**
 * Sorted match table (longest keyword first) so e.g. "高鐵台南站" matches THSR Tainan
 * instead of TRA "台南站", and "新北投站" matches Xinbeitou instead of "北投站".
 */
const STATION_MATCH_PATTERNS = (() => {
  const entries = [];
  for (const station of TAIWAN_VERIFIED_STATIONS) {
    const terms = [station.nameZh, ...station.aliases];
    for (const term of terms) {
      const norm = normalizeForStationMatch(term);
      if (norm.length >= 2) {
        entries.push({ term: norm, station });
      }
    }
  }
  entries.sort((a, b) => b.term.length - a.term.length);
  return entries;
})();

function normalizeForStationMatch(value) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/臺/g, "台")
    .replace(/裡/g, "里")
    .replace(/捷運([^\s步行]{1,12})捷運站/g, "捷運$1站")
    .replace(/捷運台北捷運/g, "捷運")
    .replace(/\s+/g, "");
}

/**
 * Bogus, defunct, non-station, or stationless transit strings that should NEVER
 * be shown as a nearest rail/MRT station.
 */
const BOGUS_OR_DEFUNCT_TRANSIT_RE =
  /花蓮高鐵|鹿港車站|多良火車站|多良車站|東港車站|竹林車站|華山車站|水源地車站|榮町車站|台汽北站|公路局.+站|襪車站|鬆餅站|EasyGo|You[Bb]ike|商店|新幹線大樓站|台北後車站商圈站|服務所站|白目宏|平交道站|二月台站|火車頭站|之Go台北|高鐵站前.+路|高架新站|高架橋下廣場|永保安康之保安|阿コウ駅|台灣新幹線|สถานีรถไฟ|大洲火車站|捷運中和新蘆線捷運站|勝興火車站|貓貍獨立建國車站|北港糖鐵驛站/;

const STATIONLESS_BARE_EXIT_RE =
  /^(?:(?:地鐵|地铁|捷運|地铁口|地鐵口)\s*[A-Za-z0-9]{1,3}口?|[A-Z0-9]{1,2}口?)\s*(?:[（(]\s*步行|步行[約约]?|$)|^\d+\s*號出口/;

const WALK_MINUTES_ZH_RE = /步行[約约]?\s*(\d{1,3})\s*(?:[-–~～]\s*\d{1,3}\s*)?分[鐘钟]?/;
const WALK_MINUTES_EN_RE = /\b(\d{1,3})\s*(?:-\s*\d{1,3}\s*)?min(?:ute)?s?\s*walk\b/i;
const EXPLICIT_METERS_RE = /(\d{2,5})\s*m\b/i;
const EXPLICIT_KM_RE = /(\d+(?:\.\d+)?)\s*(?:km|公里)/i;

export function isBogusOrDefunctTransitText(text) {
  if (typeof text !== "string") return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  return BOGUS_OR_DEFUNCT_TRANSIT_RE.test(trimmed) || STATIONLESS_BARE_EXIT_RE.test(trimmed);
}

export function parseTransitWalkMinutes(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  const mZh = text.match(WALK_MINUTES_ZH_RE);
  if (mZh) {
    const n = Number.parseInt(mZh[1], 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const mEn = text.match(WALK_MINUTES_EN_RE);
  if (mEn) {
    const n = Number.parseInt(mEn[1], 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

export function parseTransitDistanceMeters(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  const mKm = text.match(EXPLICIT_KM_RE);
  if (mKm) {
    const km = Number.parseFloat(mKm[1]);
    return Number.isFinite(km) && km > 0 ? Math.round(km * 1000) : null;
  }
  const mMeters = text.match(EXPLICIT_METERS_RE);
  if (mMeters) {
    const m = Number.parseInt(mMeters[1], 10);
    return Number.isFinite(m) && m > 0 ? m : null;
  }
  return null;
}

/**
 * Match a Taiwan transit text string against the verified Taiwan station gazetteer.
 * When `city` is provided and an ambiguous station name appears (e.g. "北門站" in Chiayi vs Taipei,
 * or "市政府站" in Taichung vs Taipei), prefers the matching city's station.
 */
export function matchKnownTaiwanStation(text, city = "") {
  if (typeof text !== "string" || !text.trim()) return null;
  const norm = normalizeForStationMatch(text);
  const cityNorm = typeof city === "string" ? city.trim().toLowerCase() : "";

  // Disambiguate shared station names across cities (市政府站, 北門站, 土城站).
  if (cityNorm === "taichung" && /市政府站/.test(norm) && !/台北/.test(norm)) {
    return TAIWAN_VERIFIED_STATIONS.find((s) => s.id === "tcmrt_city_hall") ?? null;
  }
  if (cityNorm === "chiayi" && /北門站/.test(norm) && !/捷運/.test(norm)) {
    return TAIWAN_VERIFIED_STATIONS.find((s) => s.id === "tra_alishan_beimen") ?? null;
  }

  for (const { term, station } of STATION_MATCH_PATTERNS) {
    if (norm.includes(term)) {
      return station;
    }
  }
  return null;
}

export function findNearestVerifiedTaiwanStation(lat, lng, options = {}) {
  if (!isValidCoord(lat, lng)) return null;
  const { maxMeters = MAX_TRANSIT_REFERENCE_METERS, onlyWithMetroSlug = false } = options;

  let best = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < TAIWAN_VERIFIED_STATIONS.length; i += 1) {
    const station = TAIWAN_VERIFIED_STATIONS[i];
    if (onlyWithMetroSlug && !station.metroSlug) continue;
    const d = haversineMeters(lat, lng, station.lat, station.lng);
    if (d < bestDist) {
      bestDist = d;
      best = station;
    }
  }

  if (!best || bestDist > maxMeters) return null;
  return { station: best, distanceMeters: Math.round(bestDist) };
}

/**
 * Format a verified Taiwan station + haversine distance into honest, concise transit guidance.
 * Never claims walking distance when distanceMeters > MAX_WALK_CLAIM_METERS (1,200 m).
 */
export function formatVerifiedTaiwanTransit(station, distanceMeters) {
  if (!station || !Number.isFinite(distanceMeters) || distanceMeters < 0) return null;
  if (distanceMeters > MAX_TRANSIT_REFERENCE_METERS) return null;
  if (distanceMeters <= MAX_WALK_CLAIM_METERS) {
    const mins = Math.max(1, Math.round(distanceMeters / WALK_METERS_PER_MINUTE));
    if (distanceMeters <= 600) {
      return `${station.nameZh}步行約 ${mins} 分鐘`;
    }
    const kmStr = (distanceMeters / 1000).toFixed(1);
    return `${station.nameZh}步行約 ${mins} 分鐘（約 ${kmStr} 公里）`;
  }
  const kmStr = (distanceMeters / 1000).toFixed(1);
  return `距${station.nameZh}約 ${kmStr} 公里（建議搭車／騎車）`;
}

/**
 * Clean cosmetic duplication/corruption on an ALREADY haversine-verified transit string
 * (preserving real exit numbers like "1號出口" when present).
 */
function cleanVerifiedTransitFormatting(raw, matchedStation) {
  let out = raw.trim();
  // If raw starts with English station name or "捷運MRT <English>" (no Chinese station name), replace with canonical station name
  if (
    matchedStation &&
    (/^(?:捷運\s*)?(?:MRT|TRA)\s+[A-Za-z]/i.test(out) || /^[A-Za-z][A-Za-z\s'-]+Station站/.test(out))
  ) {
    const suffix = out.replace(/^.*?(?=步行|（|\(|$)/, "").trim();
    return suffix ? `${matchedStation.nameZh}${suffix}` : matchedStation.nameZh;
  }
  // Remove redundant English + "Station站" or "駅站" artifacts (e.g. "捷運信義安和站 MRT Xinyi Anhe Station站")
  out = out
    .replace(/\s+(?:MRT|TRA)\s+[A-Za-z0-9\s'-]+(?:Station)?站/gi, "")
    .replace(/\s+[A-Za-z][A-Za-z\s'-]+Station站/g, "")
    .replace(/捷運台北捷運/g, "捷運")
    .replace(/捷運([^\s步行]{1,12})捷運站/g, "捷運$1站")
    .replace(/駅站/g, "車站")
    .replace(/太麻裡/g, "太麻里")
    .replace(/阿裡山/g, "阿里山")
    .replace(/玉裡/g, "玉里")
    .replace(/中裡車站/g, "中里車站")
    .replace(/站站/g, "站")
    .replace(/\s{2,}/g, " ")
    .trim();

  // If cleaning stripped the station name itself, fall back to canonical station name
  if (matchedStation && (out.length < 3 || /^捷運(?:MRT|TRA)?步行/i.test(out))) {
    const suffix = out.replace(/^.*?(?=步行|（|\(|$)/, "").trim();
    return suffix ? `${matchedStation.nameZh}${suffix}` : matchedStation.nameZh;
  }
  return out;
}

/**
 * Determine if a claimed walking time (minutes) is physically consistent with a true haversine distance (meters).
 */
export function isWalkClaimConsistentWithDistance(claimedMinutes, distanceMeters) {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return false;
  if (distanceMeters > MAX_WALK_CLAIM_METERS) return false;
  if (claimedMinutes === null || claimedMinutes === undefined) return true;
  if (!Number.isFinite(claimedMinutes) || claimedMinutes <= 0) return false;
  if (claimedMinutes <= 6 && distanceMeters > MAX_SHORT_WALK_CLAIM_METERS) return false;
  // At 80 m/min urban walking pace, disallow understating distance by > 50% (e.g. 1200m claimed as 6 min)
  const maxAllowedForClaim = Math.max(MAX_SHORT_WALK_CLAIM_METERS, claimedMinutes * 115);
  return distanceMeters <= maxAllowedForClaim;
}

const TAIWAN_CITY_PREFIX_CONFLICTS = [
  { token: "台北", allowedCities: new Set(["taipei", "new_taipei"]) },
  { token: "臺北", allowedCities: new Set(["taipei", "new_taipei"]) },
  { token: "基隆", allowedCities: new Set(["keelung", "new_taipei"]) },
  { token: "桃園", allowedCities: new Set(["taoyuan", "new_taipei"]) },
  { token: "新竹", allowedCities: new Set(["hsinchu", "miaoli"]) },
  { token: "台中", allowedCities: new Set(["taichung", "changhua"]) },
  { token: "臺中", allowedCities: new Set(["taichung", "changhua"]) },
  { token: "嘉義", allowedCities: new Set(["chiayi", "yunlin"]) },
  { token: "台南", allowedCities: new Set(["tainan"]) },
  { token: "臺南", allowedCities: new Set(["tainan"]) },
  { token: "高雄", allowedCities: new Set(["kaohsiung", "pingtung"]) },
  { token: "左營", allowedCities: new Set(["kaohsiung"]) },
  { token: "屏東", allowedCities: new Set(["pingtung", "kaohsiung"]) },
  { token: "宜蘭", allowedCities: new Set(["yilan"]) },
  { token: "羅東", allowedCities: new Set(["yilan"]) },
  { token: "花蓮", allowedCities: new Set(["hualien"]) },
  { token: "台東", allowedCities: new Set(["taitung"]) },
  { token: "臺東", allowedCities: new Set(["taitung"]) },
  { token: "太麻里", allowedCities: new Set(["taitung"]) },
  { token: "太麻裡", allowedCities: new Set(["taitung"]) },
  { token: "池上", allowedCities: new Set(["taitung"]) },
];

function hasTaiwanCrossCityConflict(text, city) {
  if (!text || !city) return false;
  const cityNorm = city.trim().toLowerCase();
  for (const rule of TAIWAN_CITY_PREFIX_CONFLICTS) {
    if (text.includes(rule.token) && !rule.allowedCities.has(cityNorm)) {
      return true;
    }
  }
  return false;
}

/**
 * Validate and resolve a place's `nearest_transit` field using haversine bounds,
 * bogus/defunct station filters, and verified station coordinates.
 */
export function validateAndResolvePlaceTransit(place) {
  const raw = typeof place?.nearest_transit === "string" ? place.nearest_transit.trim() : "";
  const city = typeof place?.city === "string" ? place.city.trim().toLowerCase() : "";
  const jur = place?.region_jurisdiction ?? "";
  const lat = place?.canonical_wgs84?.lat;
  const lng = place?.canonical_wgs84?.lng;
  const hasCoord = isValidCoord(lat, lng);

  // Nearby Taipei MRT guide link (only when truly within MAX_METRO_LINK_METERS)
  const nearestMetro =
    jur === "TW" && hasCoord
      ? findNearestVerifiedTaiwanStation(lat, lng, {
          maxMeters: MAX_METRO_LINK_METERS,
          onlyWithMetroSlug: true,
        })
      : null;
  const metroStation = nearestMetro?.station ?? null;
  const metroSlug = metroStation?.metroSlug ?? null;

  // ── Non-Taiwan jurisdictions (CN_MAINLAND, HK_MO, GLOBAL) ──
  if (jur !== "TW") {
    if (!raw) {
      return {
        transit: null,
        status: "empty",
        nearestStation: null,
        distanceMeters: null,
        walkMinutes: null,
        metroSlug: null,
        metroStation: null,
      };
    }
    if (isBogusOrDefunctTransitText(raw)) {
      return {
        transit: null,
        status: "stripped_bogus",
        nearestStation: null,
        distanceMeters: null,
        walkMinutes: null,
        metroSlug: null,
        metroStation: null,
        reason: "bogus_or_stationless_exit",
      };
    }
    const explicitMeters = parseTransitDistanceMeters(raw);
    const claimedMins = parseTransitWalkMinutes(raw);
    if (explicitMeters !== null && explicitMeters > MAX_WALK_CLAIM_METERS && claimedMins !== null) {
      const stationPart = raw.replace(/[（(][^）)]*步行[^）)]*[）)]/, "").trim();
      const kmStr = (explicitMeters / 1000).toFixed(1);
      const rewritten = stationPart ? `距${stationPart}約 ${kmStr} 公里` : null;
      return {
        transit: rewritten,
        status: rewritten ? "recomputed_distance" : "stripped_too_far",
        nearestStation: null,
        distanceMeters: explicitMeters,
        walkMinutes: null,
        metroSlug: null,
        metroStation: null,
        reason: "explicit_distance_exceeds_walk_limit",
      };
    }
    if (claimedMins !== null && claimedMins > 20) {
      return {
        transit: null,
        status: "stripped_too_far",
        nearestStation: null,
        distanceMeters: explicitMeters,
        walkMinutes: null,
        metroSlug: null,
        metroStation: null,
        reason: "walk_minutes_exceeds_20",
      };
    }
    return {
      transit: raw,
      status: "verified_kept",
      nearestStation: null,
      distanceMeters: explicitMeters,
      walkMinutes: claimedMins,
      metroSlug: null,
      metroStation: null,
    };
  }

  // ── Taiwan (TW) ──
  const nearestTw = hasCoord
    ? findNearestVerifiedTaiwanStation(lat, lng, { maxMeters: MAX_TRANSIT_REFERENCE_METERS })
    : null;

  if (!raw) {
    return {
      transit: null,
      status: "empty",
      nearestStation: nearestTw?.station ?? null,
      distanceMeters: nearestTw?.distanceMeters ?? null,
      walkMinutes:
        nearestTw && nearestTw.distanceMeters <= MAX_WALK_CLAIM_METERS
          ? Math.max(1, Math.round(nearestTw.distanceMeters / WALK_METERS_PER_MINUTE))
          : null,
      metroSlug,
      metroStation,
    };
  }

  const isBogus = isBogusOrDefunctTransitText(raw);
  const crossCityConflict = hasTaiwanCrossCityConflict(raw, city);
  const claimedStation = matchKnownTaiwanStation(raw, city);
  const claimedMins = parseTransitWalkMinutes(raw);

  // If raw claim matches a verified station and we have coordinates, verify haversine truth.
  if (!isBogus && !crossCityConflict && claimedStation && hasCoord) {
    const dClaimed = Math.round(haversineMeters(lat, lng, claimedStation.lat, claimedStation.lng));
    const walkOk =
      claimedMins !== null
        ? isWalkClaimConsistentWithDistance(claimedMins, dClaimed)
        : dClaimed <= MAX_WALK_CLAIM_METERS;

    if (walkOk) {
      const cleaned = cleanVerifiedTransitFormatting(raw, claimedStation);
      const linkedMetroStation =
        claimedStation.metroSlug && dClaimed <= MAX_METRO_LINK_METERS
          ? claimedStation
          : metroStation;
      return {
        transit: cleaned,
        status: cleaned !== raw ? "cleaned_format" : "verified_kept",
        nearestStation: claimedStation,
        distanceMeters: dClaimed,
        walkMinutes: claimedMins ?? Math.max(1, Math.round(dClaimed / WALK_METERS_PER_MINUTE)),
        metroSlug: linkedMetroStation?.metroSlug ?? null,
        metroStation: linkedMetroStation,
      };
    }
    // Failed haversine truth gate -> recompute from true nearest station below.
  } else if (!isBogus && !crossCityConflict && !claimedStation) {
    // Unrecognized Taiwan station name (not in gazetteer, not on bogus list).
    // Check if it looks like a real local station (MRT/LRT/TRA) and is not impossibly far from coords,
    // OR if it claims walk time without being a verified station.
    if (claimedMins !== null && claimedMins > 20) {
      // Fall through to recompute
    } else if (/^(?:捷運(?!\s*MRT\b)|輕軌|台鐵|高鐵|機捷|Exit\s+\d)/i.test(raw)) {
      const cleaned = cleanVerifiedTransitFormatting(raw, null);
      return {
        transit: cleaned,
        status: cleaned !== raw ? "cleaned_format" : "verified_kept",
        nearestStation: nearestTw?.station ?? null,
        distanceMeters: nearestTw?.distanceMeters ?? null,
        walkMinutes: claimedMins,
        metroSlug,
        metroStation,
      };
    }
    // Otherwise an unverified POI name (e.g. random bus stop / shop with "車站" in name) -> fall through to recompute!
  }

  // Recompute truthfully from verified Taiwan station gazetteer.
  if (!nearestTw) {
    return {
      transit: null,
      status: isBogus ? "stripped_bogus" : "stripped_too_far",
      nearestStation: null,
      distanceMeters: null,
      walkMinutes: null,
      metroSlug: null,
      metroStation: null,
      reason: isBogus
        ? "bogus_station_no_nearby_verified"
        : crossCityConflict
          ? "cross_city_conflict_no_nearby_verified"
          : "exceeds_max_transit_reference",
    };
  }

  const formatted = formatVerifiedTaiwanTransit(nearestTw.station, nearestTw.distanceMeters);
  const isWalk = nearestTw.distanceMeters <= MAX_WALK_CLAIM_METERS;
  return {
    transit: formatted,
    status: isWalk ? "recomputed_walk" : "recomputed_distance",
    nearestStation: nearestTw.station,
    distanceMeters: nearestTw.distanceMeters,
    walkMinutes: isWalk
      ? Math.max(1, Math.round(nearestTw.distanceMeters / WALK_METERS_PER_MINUTE))
      : null,
    metroSlug,
    metroStation,
    reason: isBogus
      ? "replaced_bogus_station"
      : crossCityConflict
        ? "replaced_cross_city_station"
        : claimedStation
          ? "replaced_haversine_mismatch"
          : "replaced_unverified_station",
  };
}

/**
 * Returns true if a highlight / consensus / transit_note line makes an invalid transit claim
 * for `place` (bogus station, cross-city station, or haversine-violating walk claim).
 */
export function isInvalidTransitClaimForPlace(text, place) {
  if (typeof text !== "string" || !text.trim()) return false;
  const trimmed = text.trim();
  const stripped = trimmed.replace(/^交通便利[:：]\s*/, "").trim();
  const isTransitLine =
    /^交通便利[:：]/.test(trimmed) ||
    /(?:車站|火車站|高鐵站|捷運.+站|地鐵.+口|地铁.+口|駅站|Station站).{0,12}(?:步行|min\s*walk)/i.test(
      stripped,
    );
  if (!isTransitLine) return false;

  if (isBogusOrDefunctTransitText(stripped)) return true;

  const jur = place?.region_jurisdiction ?? "";
  const city = typeof place?.city === "string" ? place.city.trim().toLowerCase() : "";
  if (jur === "TW" && hasTaiwanCrossCityConflict(stripped, city)) return true;

  const lat = place?.canonical_wgs84?.lat;
  const lng = place?.canonical_wgs84?.lng;
  const hasCoord = isValidCoord(lat, lng);

  if (jur === "TW" && hasCoord) {
    const claimedStation = matchKnownTaiwanStation(stripped, city);
    const claimedMins = parseTransitWalkMinutes(stripped);
    if (claimedStation) {
      const dClaimed = haversineMeters(lat, lng, claimedStation.lat, claimedStation.lng);
      if (claimedMins !== null && !isWalkClaimConsistentWithDistance(claimedMins, dClaimed)) {
        return true;
      }
      if (claimedMins === null && dClaimed > MAX_WALK_CLAIM_METERS) {
        return true;
      }
    } else if (/^交通便利[:：]/.test(trimmed)) {
      // Unverified non-MRT/non-TRA station claimed under 交通便利
      if (!/^捷運|^輕軌|^台鐵|^高鐵|^機捷/.test(stripped)) {
        return true;
      }
    }
  } else {
    const explicitMeters = parseTransitDistanceMeters(stripped);
    const claimedMins = parseTransitWalkMinutes(stripped);
    if (explicitMeters !== null && explicitMeters > MAX_WALK_CLAIM_METERS && claimedMins !== null) {
      return true;
    }
    if (claimedMins !== null && claimedMins > 20) {
      return true;
    }
  }

  return false;
}
