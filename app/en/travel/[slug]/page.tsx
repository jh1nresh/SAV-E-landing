import { enTravelGuides } from "../../../zh-tw/travel/content";
import { TravelGuideView, getTravelGuideMetadata } from "../../../components/TravelGuideViews";
import "../../../zh-tw/guides/guides.css";
import "../../../zh-tw/posts/post-gallery.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return enTravelGuides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return getTravelGuideMetadata(slug, "en");
}

export default async function EnglishTravelGuidePage({ params }: Props) {
  const { slug } = await params;
  return <TravelGuideView slug={slug} locale="en" />;
}
