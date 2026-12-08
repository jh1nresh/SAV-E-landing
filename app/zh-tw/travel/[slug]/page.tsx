import { travelGuides } from "../content";
import { TravelGuideView, getTravelGuideMetadata } from "../../../components/TravelGuideViews";
import "../../guides/guides.css";
import "../../posts/post-gallery.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return travelGuides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return getTravelGuideMetadata(slug, "zh-Hant");
}

export default async function TravelGuidePage({ params }: Props) {
  const { slug } = await params;
  return <TravelGuideView slug={slug} locale="zh-Hant" />;
}
