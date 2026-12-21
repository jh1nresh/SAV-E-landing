import { notFound } from "next/navigation";
import { isSiteLang } from "../../site";
import { getExploreHomeMetadata } from "../../components/ExploreHomeView";
import FoodHome from "../../components/FoodHome";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  const { lang } = await params;
  if (!isSiteLang(lang)) notFound();
  return getExploreHomeMetadata(lang);
}

export default async function DiscoverPage({ params }: Props) {
  const { lang } = await params;
  if (!isSiteLang(lang)) notFound();
  return <FoodHome locale={lang} />;
}
