import { zhCnTravelGuides } from "../../../zh-tw/travel/content";
import { TravelGuideView, getTravelGuideMetadata } from "../../../components/TravelGuideViews";
import "../../../zh-tw/guides/guides.css";
import "../../../zh-tw/posts/post-gallery.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return zhCnTravelGuides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return getTravelGuideMetadata(slug, "zh-Hans");
}

export default async function SimplifiedChineseTravelGuidePage({ params }: Props) {
  const { slug } = await params;
  return <TravelGuideView slug={slug} locale="zh-Hans" />;
}
