export type PlaceFeedbackSignalType =
  | "suspected_ad_shill"
  | "place_closed"
  | "coord_wrong"
  | "foreign_card_ok"
  | "foreign_card_failed"
  | "english_menu_ok"
  | "helpful_consensus";

export interface PlaceFeedbackPayload {
  signal_type: PlaceFeedbackSignalType;
  social_link_id: string | null;
  client_surface: "web_explore";
  reason_text: string | null;
}

export interface PlaceFeedbackResult {
  ok: boolean;
  accepted: boolean;
  deduplicated: boolean;
  mode: "remote" | "local" | "invalid" | "error";
}

export const ALLOWED_FEEDBACK_SIGNALS: readonly PlaceFeedbackSignalType[];

export function scrubFeedbackReason(value: unknown): string | null;

export function buildFeedbackPayload(args: {
  signalType: PlaceFeedbackSignalType;
  socialLinkId?: string | null;
  reasonText?: string | null;
}): PlaceFeedbackPayload;

export function readRecordedSignals(savvyPlaceId: string): PlaceFeedbackSignalType[];

export function recordLocalSignal(
  savvyPlaceId: string,
  signalType: PlaceFeedbackSignalType,
): boolean;

export function submitPlaceFeedback(args: {
  savvyPlaceId: string;
  signalType: PlaceFeedbackSignalType;
  socialLinkId?: string | null;
  reasonText?: string | null;
  apiBaseUrl?: string;
}): Promise<PlaceFeedbackResult>;
