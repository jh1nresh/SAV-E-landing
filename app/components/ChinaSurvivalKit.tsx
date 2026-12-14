"use client";

import { useRef, useState } from "react";
import type {
  BookingFriction,
  InboundChinaKit,
  OrderingMode,
  PaymentSupportMethod,
} from "../../lib/social-places";
import { pickLang, type SiteLang } from "../site";
import "./china-survival-kit.css";

type LangMap = Record<SiteLang, string>;

const PAYMENT_LABELS: Record<PaymentSupportMethod, LangMap> = {
  alipay_foreign_card: {
    "zh-Hant": "Alipay 海外卡",
    "zh-Hans": "支付宝海外卡",
    en: "Alipay (Foreign Card)",
    ja: "Alipay（海外カード対応）",
    ko: "Alipay (해외 카드)",
  },
  wechat_pay_foreign_card: {
    "zh-Hant": "WeChat Pay 海外卡",
    "zh-Hans": "微信支付海外卡",
    en: "WeChat Pay (Foreign Card)",
    ja: "WeChat Pay（海外カード対応）",
    ko: "WeChat Pay (해외 카드)",
  },
  cash_cny: {
    "zh-Hant": "現金 RMB",
    "zh-Hans": "现金人民币",
    en: "Cash CNY",
    ja: "現金（人民元）",
    ko: "현금 (위안화)",
  },
  unionpay: {
    "zh-Hant": "銀聯卡",
    "zh-Hans": "银联卡",
    en: "UnionPay",
    ja: "銀聯カード",
    ko: "은련 카드",
  },
  visa_mastercard: {
    "zh-Hant": "Visa / Mastercard",
    "zh-Hans": "Visa / Mastercard",
    en: "Visa / Mastercard",
    ja: "Visa / Mastercard",
    ko: "Visa / Mastercard",
  },
  unknown: {
    "zh-Hant": "支付方式待核對",
    "zh-Hans": "支付方式待核实",
    en: "Payment unverified",
    ja: "決済方法未確認",
    ko: "결제 수단 미확인",
  },
};

const ORDERING_LABELS: Record<OrderingMode, LangMap> = {
  wechat_mini_program: {
    "zh-Hant": "微信小程式點餐",
    "zh-Hans": "微信小程序点餐",
    en: "WeChat Mini-Program",
    ja: "WeChatミニプログラム注文",
    ko: "위챗 미니프로그램 주문",
  },
  alipay_mini_program: {
    "zh-Hant": "支付寶小程式點餐",
    "zh-Hans": "支付宝小程序点餐",
    en: "Alipay Mini-Program",
    ja: "Alipayミニプログラム注文",
    ko: "알리페이 미니프로그램 주문",
  },
  qr_table_order: {
    "zh-Hant": "桌邊掃碼點餐",
    "zh-Hans": "桌边扫码点餐",
    en: "Table QR Order",
    ja: "テーブルQR注文",
    ko: "테이블 QR 주문",
  },
  counter_verbal: {
    "zh-Hant": "櫃檯直接點餐",
    "zh-Hans": "柜台直接点餐",
    en: "Counter Order",
    ja: "カウンター注文",
    ko: "카운터 주문",
  },
  paper_menu: {
    "zh-Hant": "紙本菜單點餐",
    "zh-Hans": "纸质菜单点餐",
    en: "Paper Menu",
    ja: "紙メニュー注文",
    ko: "종이 메뉴 주문",
  },
  unknown: {
    "zh-Hant": "點餐方式待核對",
    "zh-Hans": "点餐方式待核实",
    en: "Ordering unverified",
    ja: "注文方法未確認",
    ko: "주문 방식 미확인",
  },
};

const BOOKING_LABELS: Record<BookingFriction, LangMap> = {
  walk_in_ok: {
    "zh-Hant": "現場直接入座",
    "zh-Hans": "现场直接入座",
    en: "Walk-in OK",
    ja: "予約不要・直接入店可",
    ko: "예약 없이 방문 가능",
  },
  queue_number_on_site: {
    "zh-Hant": "現場抽號碼牌",
    "zh-Hans": "现场取号排队",
    en: "On-site Queue Ticket",
    ja: "店頭で整理券発券",
    ko: "현장 번호표 대기",
  },
  wechat_queue_needed: {
    "zh-Hant": "建議先用微信取號",
    "zh-Hans": "建议先用微信取号",
    en: "WeChat Queue Recommended",
    ja: "WeChatでの事前順番待ち推奨",
    ko: "위챗 사전 대기 권장",
  },
  china_phone_required: {
    "zh-Hant": "可能需大陸手機門號",
    "zh-Hans": "可能需要大陆手机号",
    en: "China Phone May Be Required",
    ja: "中国携帯番号が必要な場合あり",
    ko: "중국 휴대폰 번호 필요 가능",
  },
  passport_online_booking: {
    "zh-Hant": "需護照實名線上預約",
    "zh-Hans": "需护照实名线上预约",
    en: "Passport Online Booking",
    ja: "パスポート実名オンライン予約必須",
    ko: "여권 실명 온라인 예약 필요",
  },
  unknown: {
    "zh-Hant": "候位規則待核對",
    "zh-Hans": "候位规则待核实",
    en: "Booking friction unverified",
    ja: "待ち状況・予約ルール未確認",
    ko: "웨이팅·예약 규칙 미확인",
  },
};

const UI_COPY = {
  aria: {
    "zh-Hant": "進大陸安心條",
    "zh-Hans": "内地出行实用贴士",
    en: "Mainland China travel survival tips",
    ja: "中国本土お役立ちガイド",
    ko: "중국 본토 여행 실용 가이드",
  },
  label: {
    "zh-Hant": "進大陸安心條",
    "zh-Hans": "内地出行贴士",
    en: "China Survival Kit",
    ja: "中国本土ガイド",
    ko: "중국 본토 키트",
  },
  summaryHint: {
    "zh-Hant": "打車卡・支付・地鐵",
    "zh-Hans": "打车卡 · 支付 · 地铁",
    en: "Taxi card · Payment · Metro",
    ja: "タクシーカード・決済・地下鉄",
    ko: "택시 카드 · 결제 · 지하철",
  },
  amap: {
    "zh-Hant": "高德地圖開啟 ↗",
    "zh-Hans": "高德地图打开 ↗",
    en: "Open in Amap ↗",
    ja: "高徳地図（Amap）で開く ↗",
    ko: "고덕지도(Amap)로 열기 ↗",
  },
  taxiCard: {
    "zh-Hant": "中文打車卡",
    "zh-Hans": "中文打车卡",
    en: "Taxi Card",
    ja: "タクシー見せるカード",
    ko: "택시 기사님용 카드",
  },
  showDriver: {
    "zh-Hant": "放大給司機看",
    "zh-Hans": "放大给司机看",
    en: "Show driver",
    ja: "運転手に見せる",
    ko: "기사님께 보여주기",
  },
  copied: {
    "zh-Hant": "已複製",
    "zh-Hans": "已复制",
    en: "Copied",
    ja: "コピー済み",
    ko: "복사됨",
  },
  copy: {
    "zh-Hant": "複製地址",
    "zh-Hans": "复制地址",
    en: "Copy",
    ja: "住所をコピー",
    ko: "주소 복사",
  },
  copyText: {
    "zh-Hant": "複製地址",
    "zh-Hans": "复制地址",
    en: "Copy text",
    ja: "テキストをコピー",
    ko: "텍스트 복사",
  },
  addrUnknown: {
    "zh-Hant": "詳細地址待核對（未編造）",
    "zh-Hans": "详细地址待核实（未编造）",
    en: "Address unverified",
    ja: "詳細住所は未確認",
    ko: "상세 주소 미확인",
  },
  nearestMetro: {
    "zh-Hant": "最近地鐵出口",
    "zh-Hans": "最近地铁出口",
    en: "Nearest metro exit",
    ja: "最寄り地下鉄出口",
    ko: "가장 가까운 지하철 출구",
  },
  metroUnknown: {
    "zh-Hant": "地鐵出口待核對",
    "zh-Hans": "地铁出口待核实",
    en: "Metro exit unverified",
    ja: "地下鉄出口は未確認",
    ko: "지하철 출구 미확인",
  },
  paymentOrdering: {
    "zh-Hant": "支付與點餐",
    "zh-Hans": "支付与点餐",
    en: "Payment & ordering",
    ja: "決済・注文方法",
    ko: "결제 및 주문",
  },
  showDriverPrompt: {
    "zh-Hant": "直接出示此畫面給計程車司機",
    "zh-Hans": "直接出示此画面给出租车司机",
    en: "Show this screen to your taxi driver",
    ja: "この画面をタクシー運転手に見せてください",
    ko: "이 화면을 택시 기사님께 보여주세요",
  },
  nearestMetroPrefix: {
    "zh-Hant": "最近地鐵：",
    "zh-Hans": "最近地铁：",
    en: "Nearest metro: ",
    ja: "最寄り駅：",
    ko: "가까운 지하철역: ",
  },
  close: {
    "zh-Hant": "關閉",
    "zh-Hans": "关闭",
    en: "Close",
    ja: "閉じる",
    ko: "닫기",
  },
} as const;

export interface ChinaSurvivalKitProps {
  kit: InboundChinaKit;
  placeName: string;
  lang?: SiteLang;
  defaultOpen?: boolean;
}

export default function ChinaSurvivalKit({
  kit,
  placeName,
  lang = "zh-Hant",
  defaultOpen = false,
}: ChinaSurvivalKitProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  const hasTaxiCard = kit.zh_taxi_card && kit.zh_taxi_card !== "unknown";
  const hasMetroExit = kit.nearest_metro_exit && kit.nearest_metro_exit !== "unknown";

  const paymentItems = [
    ...kit.payment_support.map((method) =>
      PAYMENT_LABELS[method] ? pickLang(PAYMENT_LABELS[method], lang) : method,
    ),
    ORDERING_LABELS[kit.ordering_mode]
      ? pickLang(ORDERING_LABELS[kit.ordering_mode], lang)
      : kit.ordering_mode,
    BOOKING_LABELS[kit.booking_friction]
      ? pickLang(BOOKING_LABELS[kit.booking_friction], lang)
      : kit.booking_friction,
  ];

  const previewText = hasTaxiCard
    ? kit.zh_taxi_card
    : hasMetroExit
      ? kit.nearest_metro_exit
      : pickLang(UI_COPY.summaryHint, lang);

  async function copyTaxiCard() {
    if (!hasTaxiCard) return;
    try {
      await navigator.clipboard.writeText(kit.zh_taxi_card);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard may be blocked in insecure contexts */
    }
  }

  return (
    <section className="cn-kit" aria-label={pickLang(UI_COPY.aria, lang)}>
      <details className="cn-kit__details" open={defaultOpen || undefined}>
        <summary className="cn-kit__summary">
          <span className="cn-kit__summary-main">
            <span className="cn-kit__title">
              <svg
                className="cn-kit__icon"
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="4.5" width="12" height="7" rx="1.8" />
                <path d="M5 4.5V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.5" />
                <circle cx="5.2" cy="8.2" r="0.8" fill="currentColor" stroke="none" />
                <circle cx="10.8" cy="8.2" r="0.8" fill="currentColor" stroke="none" />
                <path d="M3.5 11.5v1.5M12.5 11.5v1.5" />
              </svg>
              <span>{pickLang(UI_COPY.label, lang)}</span>
            </span>
            <span className="cn-kit__preview">{previewText}</span>
          </span>
        </summary>

        <div className="cn-kit__body">
          <dl className="cn-kit__grid">
            <div className="cn-kit__row">
              <dt>{pickLang(UI_COPY.taxiCard, lang)}</dt>
              <dd>
                {hasTaxiCard ? (
                  <div className="cn-kit__taxi">
                    <span className="cn-kit__taxi-text" lang="zh-Hans">
                      {kit.zh_taxi_card}
                    </span>
                    <div className="cn-kit__taxi-actions">
                      <button
                        type="button"
                        className="cn-kit__btn"
                        onClick={() => dialogRef.current?.showModal()}
                      >
                        {pickLang(UI_COPY.showDriver, lang)}
                      </button>
                      <button
                        type="button"
                        className="cn-kit__btn cn-kit__btn--ghost"
                        onClick={copyTaxiCard}
                      >
                        {copied ? pickLang(UI_COPY.copied, lang) : pickLang(UI_COPY.copy, lang)}
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className="cn-kit__unknown">{pickLang(UI_COPY.addrUnknown, lang)}</span>
                )}
              </dd>
            </div>

            <div className="cn-kit__row">
              <dt>{pickLang(UI_COPY.nearestMetro, lang)}</dt>
              <dd>
                {hasMetroExit ? (
                  <span>{kit.nearest_metro_exit}</span>
                ) : (
                  <span className="cn-kit__unknown">{pickLang(UI_COPY.metroUnknown, lang)}</span>
                )}
              </dd>
            </div>

            <div className="cn-kit__row">
              <dt>{pickLang(UI_COPY.paymentOrdering, lang)}</dt>
              <dd className="cn-kit__payment-line">
                {paymentItems.join(" · ")}
              </dd>
            </div>
          </dl>

          {kit.amap_map_url && (
            <div className="cn-kit__foot">
              <a
                className="cn-kit__amap"
                href={kit.amap_map_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {pickLang(UI_COPY.amap, lang)}
              </a>
            </div>
          )}
        </div>
      </details>

      {hasTaxiCard && (
        <dialog
          ref={dialogRef}
          className="cn-kit__dialog"
          aria-label={`${placeName} ${pickLang(UI_COPY.taxiCard, lang)}`}
        >
          <p className="cn-kit__dialog-prompt">
            {kit.zh_taxi_card.startsWith("师傅")
              ? pickLang(UI_COPY.showDriverPrompt, lang)
              : "师傅您好，请带我去这里："}
          </p>
          <p className="cn-kit__dialog-card" lang="zh-Hans">
            {kit.zh_taxi_card}
          </p>
          {hasMetroExit && (
            <p className="cn-kit__dialog-sub">
              {pickLang(UI_COPY.nearestMetroPrefix, lang)}
              {kit.nearest_metro_exit}
            </p>
          )}
          <div className="cn-kit__dialog-actions">
            <button type="button" className="cn-kit__btn" onClick={copyTaxiCard}>
              {copied ? pickLang(UI_COPY.copied, lang) : pickLang(UI_COPY.copyText, lang)}
            </button>
            <button
              type="button"
              className="cn-kit__btn cn-kit__btn--ghost"
              onClick={() => dialogRef.current?.close()}
            >
              {pickLang(UI_COPY.close, lang)}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
