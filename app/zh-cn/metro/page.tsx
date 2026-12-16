import {
  LocalizedMetroIndexView,
  getLocalizedMetroIndexMetadata,
} from "../../components/LocalizedMetroViews";
import "../../zh-tw/guides/guides.css";
import "../../metro/food.css";

export const metadata = getLocalizedMetroIndexMetadata("zh-Hans");

export default function SimplifiedChineseMetroPage() {
  return <LocalizedMetroIndexView locale="zh-Hans" />;
}
