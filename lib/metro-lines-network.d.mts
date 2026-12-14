export type TaipeiLineCode = "R" | "BL" | "G" | "O" | "BR" | "Y";

export type TaipeiLineSlug =
  | "red-line"
  | "blue-line"
  | "green-line"
  | "orange-line"
  | "brown-line"
  | "circular-line";

export type TaipeiLine = {
  readonly code: TaipeiLineCode;
  readonly slug: TaipeiLineSlug;
  readonly name: string;
  readonly nameEn: string;
  readonly shortName: string;
  readonly shortNameEn: string;
  readonly color: string;
  readonly textColor: string;
};

export type TaipeiNetworkStation = {
  readonly slug: string;
  readonly name: string;
  readonly aliases?: readonly string[];
  readonly lines: readonly TaipeiLineCode[];
  readonly lineOrder: Readonly<Partial<Record<TaipeiLineCode, number>>>;
  readonly tier: 1 | 2 | 3;
};

export type NearestCoveredStation = {
  slug: string;
  name: string;
  line: TaipeiLineCode;
  stops: number;
};

export const TAIPEI_LINES: readonly TaipeiLine[];
export const TAIPEI_LINE_CODES: readonly TaipeiLineCode[];
export const TAIPEI_LINE_SLUGS: readonly TaipeiLineSlug[];
export const TAIPEI_LINE_BY_CODE: Readonly<Record<TaipeiLineCode, TaipeiLine>>;
export const TAIPEI_LINE_BY_SLUG: Readonly<Record<TaipeiLineSlug, TaipeiLine>>;
export const TAIPEI_NETWORK_STATIONS: readonly TaipeiNetworkStation[];
export const TAIPEI_STATION_BY_SLUG: Readonly<Record<string, TaipeiNetworkStation>>;

export function getTaipeiLineBySlug(slug: string): TaipeiLine | undefined;
export function taipeiLineHubPath(codeOrSlug: string): string | null;
export function formatTaipeiStationCode(lineCode: TaipeiLineCode, order: number): string;
export function getNetworkStation(slug: string): TaipeiNetworkStation | undefined;
export function getStationLines(slug: string): TaipeiLineCode[];
export function getLineStations(lineCode: TaipeiLineCode): TaipeiNetworkStation[];
export function getRelatedStationSlugs(
  slug: string,
  liveSlugs: Iterable<string>,
  limit?: number,
): string[];
export function getNearestCoveredStations(
  slug: string,
  liveSlugs: Iterable<string>,
  limit?: number,
): NearestCoveredStation[];
