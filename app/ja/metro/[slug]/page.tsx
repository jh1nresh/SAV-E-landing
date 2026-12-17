import {
  LocalizedMetroStationView,
  getLocalizedMetroStationMetadata,
  metroStaticStationParams,
} from "../../../components/LocalizedMetroViews";
import "../../../zh-tw/guides/guides.css";
import "../../../metro/food.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return metroStaticStationParams();
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return getLocalizedMetroStationMetadata(slug, "ja");
}

export default async function JapaneseMetroStationPage({ params }: Props) {
  const { slug } = await params;
  return <LocalizedMetroStationView slug={slug} locale="ja" />;
}
