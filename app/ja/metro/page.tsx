import {
  LocalizedMetroIndexView,
  getLocalizedMetroIndexMetadata,
} from "../../components/LocalizedMetroViews";
import "../../zh-tw/guides/guides.css";
import "../../metro/food.css";

export const metadata = getLocalizedMetroIndexMetadata("ja");

export default function JapaneseMetroPage() {
  return <LocalizedMetroIndexView locale="ja" />;
}
