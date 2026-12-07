"use client";

import { useEffect, useState } from "react";
import {
  readRecordedSignals,
  submitPlaceFeedback,
  type PlaceFeedbackSignalType,
} from "../../lib/place-feedback.mjs";
import type { RegionJurisdiction } from "../../lib/social-places";
import type { SiteLang } from "../site";

interface FeedbackChipDef {
  signal: PlaceFeedbackSignalType;
  zh: string;
  en: string;
  mainlandOnly?: boolean;
}

const FEEDBACK_CHIPS: readonly FeedbackChipDef[] = [
  { signal: "helpful_consensus", zh: "👍 有幫助", en: "👍 Helpful" },
  { signal: "suspected_ad_shill", zh: "⚠️ 疑似業配", en: "⚠️ Suspected ad" },
  { signal: "place_closed", zh: "❌ 已歇業", en: "❌ Closed" },
  {
    signal: "foreign_card_ok",
    zh: "✅ 可刷外卡",
    en: "✅ Foreign card OK",
    mainlandOnly: true,
  },
  {
    signal: "foreign_card_failed",
    zh: "⚠️ 刷不了外卡",
    en: "⚠️ Foreign card failed",
    mainlandOnly: true,
  },
];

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
  const isEn = lang === "en";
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
      setStatusMessage(isEn ? "Already recorded ✓" : "已記錄，感謝回報 ✓");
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
      setStatusMessage(isEn ? "Recorded ✓" : "已記錄 ✓");
    } else {
      setStatusMessage(isEn ? "Failed to send — tap again to retry" : "送出失敗，請再點一次重試");
    }
  }

  return (
    <div
      className="consensus-feedback"
      role="group"
      aria-label={isEn ? "Report live ground truth" : "回報實況"}
    >
      <div className="consensus-feedback__head">
        <span className="consensus-feedback__label">
          {isEn ? "Live check-in · Report status" : "回報實況"}
        </span>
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
              {isEn ? chip.en : chip.zh}
              {isRecorded ? " ✓" : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}
