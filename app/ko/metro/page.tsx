import {
  LocalizedMetroIndexView,
  getLocalizedMetroIndexMetadata,
} from "../../components/LocalizedMetroViews";
import "../../zh-tw/guides/guides.css";
import "../../metro/food.css";

export const metadata = getLocalizedMetroIndexMetadata("ko");

export default function KoreanMetroPage() {
  return <LocalizedMetroIndexView locale="ko" />;
}
