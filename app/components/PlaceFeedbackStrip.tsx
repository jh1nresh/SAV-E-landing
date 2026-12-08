"use client";

import { useEffect, useState } from "react";
import {
  readRecordedSignals,
  submitPlaceFeedback,
  type PlaceFeedbackSignalType,
} from "../../lib/place-feedback.mjs";
import type { RegionJurisdiction } from "../../lib/social-places";
import { pickLang, type SiteLang } from "../site";

interface FeedbackChipDef {
  signal: PlaceFeedbackSignalType;
  labels: Record<SiteLang, string>;
  mainlandOnly?: boolean;
}

const FEEDBACK_CHIPS: readonly FeedbackChipDef[] = [
  {
    signal: "helpful_consensus",
    labels: {
      "zh-Hant": "👍 有幫助",
      "zh-Hans": "👍 有帮助",
      en: "👍 Helpful",
      ja: "👍 役に立った",
      ko: "👍 도움됨",
    },
  },
  {
    signal: "suspected_ad_shill",
    labels: {
      "zh-Hant": "⚠️ 疑似業配",
      "zh-Hans": "⚠️ 疑似推广",
      en: "⚠️ Suspected ad",
      ja: "⚠️ PR疑い",
      ko: "⚠️ 광고 의심",
    },
  },
  {
    signal: "place_closed",
    labels: {
      "zh-Hant": "❌ 已歇業",
      "zh-Hans": "❌ 已歇业",
      en: "❌ Closed",
      ja: "❌ 閉店",
      ko: "❌ 폐업",
    },
  },
  {
    signal: "foreign_card_ok",
    labels: {
      "zh-Hant": "✅ 可刷外卡",
      "zh-Hans": "✅ 可刷外卡",
      en: "✅ Foreign card OK",
      ja: "✅ 海外カード可",
      ko: "✅ 해외 카드 가능",
    },
    mainlandOnly: true,
  },
  {
    signal: "foreign_card_failed",
    labels: {
      "zh-Hant": "⚠️ 刷不了外卡",
      "zh-Hans": "⚠️ 刷不了外卡",
      en: "⚠️ Foreign card failed",
      ja: "⚠️ 海外カード不可",
      ko: "⚠️ 해외 카드 불가",
    },
    mainlandOnly: true,
  },
];

const UI_COPY = {
  aria: {
    "zh-Hant": "回報實況",
    "zh-Hans": "反馈实况",
    en: "Report live ground truth",
    ja: "現地状況を報告",
    ko: "현장 상황 제보",
  },
  label: {
    "zh-Hant": "回報實況",
    "zh-Hans": "反馈实况",
    en: "Live check-in · Report status",
    ja: "現地チェックイン・状況報告",
    ko: "현장 체크인 · 상황 제보",
  },
  already: {
    "zh-Hant": "已記錄，感謝回報 ✓",
    "zh-Hans": "已记录，感谢反馈 ✓",
    en: "Already recorded ✓",
    ja: "すでに記録済みです ✓",
    ko: "이미 기록되었습니다 ✓",
  },
  recorded: {
    "zh-Hant": "已記錄 ✓",
    "zh-Hans": "已记录 ✓",
    en: "Recorded ✓",
    ja: "記録しました ✓",
    ko: "기록 완료 ✓",
  },
  failed: {
    "zh-Hant": "送出失敗，請再點一次重試",
    "zh-Hans": "提交失败，请再点一次重试",
    en: "Failed to send — tap again to retry",
    ja: "送信に失敗しました。もう一度タップしてください",
    ko: "전송 실패 — 다시 눌러 재시도해 주세요",
  },
} as const;

export interface PlaceFeedbackStripProps {
  savvyPlaceId: string;
  regionJurisdiction?: RegionJurisdiction;
  primaryLinkId?: string | null;
  lang?: SiteLang;
}

export default function PlaceFeedbackStrip({
  savvyPlaceId,
  regionJurisdiction,
  primaryLinkId = null,
  lang = "zh-Hant",
}: PlaceFeedbackStripProps) {
  const [recorded, setRecorded] = useState<PlaceFeedbackSignalType[]>([]);
  const [busySignal, setBusySignal] = useState<PlaceFeedbackSignalType | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");

  useEffect(() => {
    setRecorded(readRecordedSignals(savvyPlaceId));
  }, [savvyPlaceId]);

  const chips = FEEDBACK_CHIPS.filter(
    (chip) => !chip.mainlandOnly || regionJurisdiction === "CN_MAINLAND",
  );

  async function handleTap(signal: PlaceFeedbackSignalType) {
    if (busySignal) return;
    if (recorded.includes(signal)) {
      setStatusMessage(pickLang(UI_COPY.already, lang));
      return;
    }
    setBusySignal(signal);
    const result = await submitPlaceFeedback({
      savvyPlaceId,
      signalType: signal,
      socialLinkId: primaryLinkId,
    });
    setBusySignal(null);
    if (result.ok && result.accepted) {
      setRecorded((prev) => (prev.includes(signal) ? prev : [...prev, signal]));
      setStatusMessage(pickLang(UI_COPY.recorded, lang));
    } else {
      setStatusMessage(pickLang(UI_COPY.failed, lang));
    }
  }

  return (
    <div className="consensus-feedback" role="group" aria-label={pickLang(UI_COPY.aria, lang)}>
      <div className="consensus-feedback__head">
        <span className="consensus-feedback__label">{pickLang(UI_COPY.label, lang)}</span>
        {statusMessage && (
          <span className="consensus-feedback__status" role="status">
            {statusMessage}
          </span>
        )}
      </div>
      <div className="consensus-feedback__chips">
        {chips.map((chip) => {
          const isRecorded = recorded.includes(chip.signal);
          return (
            <button
              key={chip.signal}
              type="button"
              className="consensus-feedback__chip"
              aria-pressed={isRecorded}
              disabled={busySignal === chip.signal}
              data-feedback-signal={chip.signal}
              onClick={() => handleTap(chip.signal)}
            >
              {pickLang(chip.labels, lang)}
              {isRecorded ? " ✓" : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}
