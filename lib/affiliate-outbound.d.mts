export declare const MERCHANT_ALLOWED_HOSTS: Readonly<Record<string, readonly string[]>>;

export declare function isAllowedMerchantTargetUrl(
  candidateUrl: string,
  merchant: string,
): string | null;

export declare function buildAffiliateOutboundHref(args: {
  href: string;
  merchant: string;
  subId: string;
}): string;

export declare function resolveAffiliateOutboundTarget(args: {
  merchant: string;
  subId: string;
  rawTarget: string;
}): string | null;

export declare function resolveOutboundHrefIfLocal(
  rawHref: string,
  expectedMerchant?: string,
  expectedSubId?: string,
): string | null;
