import {
  ZhCnGuidePageView,
  getZhCnGuideMetadata,
  zhCnGuides,
} from "../../../components/LocalizedGuidesViews";
import "../../../zh-tw/guides/guides.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return zhCnGuides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return getZhCnGuideMetadata(slug);
}

export default async function SimplifiedChineseGuidePage({ params }: Props) {
  const { slug } = await params;
  return <ZhCnGuidePageView slug={slug} />;
}
