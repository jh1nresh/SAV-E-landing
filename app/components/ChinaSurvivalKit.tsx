"use client";

import { useRef, useState } from "react";
import type {
  BookingFriction,
  InboundChinaKit,
  OrderingMode,
  PaymentSupportMethod,
} from "../../lib/social-places";
import type { SiteLang } from "../site";
import "./china-survival-kit.css";

const PAYMENT_LABELS: Record<PaymentSupportMethod, { zh: string; en: string }> = {
  alipay_foreign_card: { zh: "Alipay 海外卡", en: "Alipay (Foreign Card)" },
  wechat_pay_foreign_card: { zh: "WeChat Pay 海外卡", en: "WeChat Pay (Foreign Card)" },
  cash_cny: { zh: "現金 RMB", en: "Cash CNY" },
  unionpay: { zh: "銀聯卡", en: "UnionPay" },
  visa_mastercard: { zh: "Visa / Mastercard", en: "Visa / Mastercard" },
  unknown: { zh: "支付方式待核對", en: "Payment unverified" },
};

const ORDERING_LABELS: Record<OrderingMode, { zh: string; en: string }> = {
  wechat_mini_program: { zh: "微信小程式點餐", en: "WeChat Mini-Program" },
  alipay_mini_program: { zh: "支付寶小程式點餐", en: "Alipay Mini-Program" },
  qr_table_order: { zh: "桌邊掃碼點餐", en: "Table QR Order" },
  counter_verbal: { zh: "櫃檯直接點餐", en: "Counter Order" },
  paper_menu: { zh: "紙本菜單點餐", en: "Paper Menu" },
  unknown: { zh: "點餐方式待核對", en: "Ordering unverified" },
};

const BOOKING_LABELS: Record<BookingFriction, { zh: string; en: string }> = {
  walk_in_ok: { zh: "現場直接入座", en: "Walk-in OK" },
  queue_number_on_site: { zh: "現場抽號碼牌", en: "On-site Queue Ticket" },
  wechat_queue_needed: { zh: "建議先用微信取號", en: "WeChat Queue Recommended" },
  china_phone_required: { zh: "可能需大陸手機門號", en: "China Phone May Be Required" },
  passport_online_booking: { zh: "需護照實名線上預約", en: "Passport Online Booking" },
  unknown: { zh: "候位規則待核對", en: "Booking friction unverified" },
};

export interface ChinaSurvivalKitProps {
  kit: InboundChinaKit;
  placeName: string;
  lang?: SiteLang;
}

export default function ChinaSurvivalKit({
  kit,
  placeName,
  lang = "zh-Hant",
}: ChinaSurvivalKitProps) {
  const isEn = lang === "en";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  const hasTaxiCard = kit.zh_taxi_card && kit.zh_taxi_card !== "unknown";
  const hasMetroExit = kit.nearest_metro_exit && kit.nearest_metro_exit !== "unknown";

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
    <section
      className="cn-kit"
      aria-label={isEn ? "Mainland China travel survival tips" : "進大陸安心條"}
    >
      <div className="cn-kit__head">
        <span className="cn-kit__eyebrow">
          {isEn ? "MAINLAND CHINA SURVIVAL KIT" : "進大陸安心條"}
        </span>
        {kit.amap_map_url && (
          <a
            className="cn-kit__amap"
            href={kit.amap_map_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {isEn ? "Open in Amap ↗" : "高德地圖開啟 ↗"}
          </a>
        )}
      </div>

      <dl className="cn-kit__grid">
        <div className="cn-kit__row">
          <dt>{isEn ? "Taxi Card" : "中文打車卡"}</dt>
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
                    {isEn ? "Show Driver" : "放大給司機看"}
                  </button>
                  <button
                    type="button"
                    className="cn-kit__btn cn-kit__btn--ghost"
                    onClick={copyTaxiCard}
                  >
                    {copied
                      ? isEn
                        ? "Copied"
                        : "已複製"
                      : isEn
                        ? "Copy"
                        : "複製地址"}
                  </button>
                </div>
              </div>
            ) : (
              <span className="cn-kit__unknown">
                {isEn ? "Address unverified (not invented)" : "詳細地址待核對（未編造）"}
              </span>
            )}
          </dd>
        </div>

        <div className="cn-kit__row">
          <dt>{isEn ? "Nearest Metro Exit" : "最近地鐵出口"}</dt>
          <dd>
            {hasMetroExit ? (
              <span>{kit.nearest_metro_exit}</span>
            ) : (
              <span className="cn-kit__unknown">
                {isEn ? "Metro exit unverified" : "地鐵出口待核對"}
              </span>
            )}
          </dd>
        </div>

        <div className="cn-kit__row">
          <dt>{isEn ? "Payment & Ordering" : "支付與點餐"}</dt>
          <dd className="cn-kit__pills">
            {kit.payment_support.map((method) => (
              <span
                key={method}
                className={`cn-kit__pill${method === "unknown" ? " cn-kit__pill--muted" : ""}`}
              >
                {PAYMENT_LABELS[method]?.[isEn ? "en" : "zh"] ?? method}
              </span>
            ))}
            <span
              className={`cn-kit__pill${kit.ordering_mode === "unknown" ? " cn-kit__pill--muted" : ""}`}
            >
              {ORDERING_LABELS[kit.ordering_mode]?.[isEn ? "en" : "zh"] ?? kit.ordering_mode}
            </span>
            <span
              className={`cn-kit__pill${kit.booking_friction === "unknown" ? " cn-kit__pill--muted" : ""}`}
            >
              {BOOKING_LABELS[kit.booking_friction]?.[isEn ? "en" : "zh"] ?? kit.booking_friction}
            </span>
          </dd>
        </div>
      </dl>

      {hasTaxiCard && (
        <dialog
          ref={dialogRef}
          className="cn-kit__dialog"
          aria-label={isEn ? `Taxi card for ${placeName}` : `${placeName} 中文打車卡`}
        >
          <p className="cn-kit__dialog-prompt">
            {kit.zh_taxi_card.startsWith("师傅")
              ? isEn
                ? "Show this screen to your taxi driver"
                : "直接出示此畫面給計程車司機"
              : "师傅您好，请带我去这里："}
          </p>
          <p className="cn-kit__dialog-card" lang="zh-Hans">
            {kit.zh_taxi_card}
          </p>
          {hasMetroExit && (
            <p className="cn-kit__dialog-sub">
              {isEn ? "Nearest metro: " : "最近地鐵："}
              {kit.nearest_metro_exit}
            </p>
          )}
          <div className="cn-kit__dialog-actions">
            <button
              type="button"
              className="cn-kit__btn"
              onClick={copyTaxiCard}
            >
              {copied ? (isEn ? "Copied" : "已複製") : isEn ? "Copy text" : "複製地址"}
            </button>
            <button
              type="button"
              className="cn-kit__btn cn-kit__btn--ghost"
              onClick={() => dialogRef.current?.close()}
            >
              {isEn ? "Close" : "關閉"}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
