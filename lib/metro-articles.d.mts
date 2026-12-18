export interface MetroArticleShop {
  name?: string;
  key?: string;
  dish?: string | null;
  [key: string]: unknown;
}

export interface MetroArticleStation {
  slug: string;
  map_id?: string;
  date?: string;
  shops?: MetroArticleShop[];
  images?: { photos?: string[] };
  posts?: Record<string, string | undefined>;
}

export interface ArticleMapStore {
  id: string;
  stationId: string;
  kind: "post";
  name: string;
  dish: string | undefined;
  image?: string;
  sourcePosts: Array<{ platform: string; url: string; date: string | undefined }>;
  addedAt: string | undefined;
  verified: false;
  priceFrom: false;
  priceCheckedAt: null;
  exit: null;
  article: MetroArticleShop;
}

export function articleMapStores(stations: MetroArticleStation[]): ArticleMapStore[];
