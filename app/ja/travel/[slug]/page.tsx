import { jaTravelGuides } from "../../../zh-tw/travel/content";
import { TravelGuideView, getTravelGuideMetadata } from "../../../components/TravelGuideViews";
import "../../../zh-tw/guides/guides.css";
import "../../../zh-tw/posts/post-gallery.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = true;

export function generateStaticParams() {
  return jaTravelGuides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return getTravelGuideMetadata(slug, "ja");
}

export default async function JapaneseTravelGuidePage({ params }: Props) {
  const { slug } = await params;
  return <TravelGuideView slug={slug} locale="ja" />;
}
