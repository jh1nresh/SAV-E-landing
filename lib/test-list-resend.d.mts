export type TestListConfig = {
  apiKey: string;
  from: string;
  segment: string;
  replyTo?: string;
  appStoreUrl?: string;
  testflightUrl?: string;
};

export type SignupAttribution = {
  city?: string;
  guideSlug?: string;
  source?: string;
  lang?: "zh-Hant" | "zh-Hans" | "en" | "ja" | "ko";
  pagePath?: string;
};

export function normalizeSignupAttribution(input: unknown): SignupAttribution | null;

export function createSignupRateLimiter(options?: {
  maxPerWindow?: number;
  windowMs?: number;
  maxEntries?: number;
}): (ip: string, now?: number) => boolean;

export function testListConfig(env: NodeJS.ProcessEnv): TestListConfig | null;

export function registerForTesting(
  email: string,
  config: TestListConfig,
  request?: typeof fetch,
  now?: () => number,
  attribution?: SignupAttribution | null,
): Promise<"confirmed" | "confirmation_pending" | "confirmation_unknown">;
