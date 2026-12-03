#!/usr/bin/env node
/**
 * Verify that the optional Iansui subset font still covers core landing UI strings.
 * Station names and article copy use the system font stack so new MRT stations (e.g. 崗/唭/墘/庄)
 * never require font re-subsetting.
 */
import { ttfCmapCodepoints } from "./ttf-cmap.mjs";
import { EXAMPLE_STAMP_NOTE, PARTIAL_STAMP_NOTE, PRICE_PENDING_LABEL, countBadge, countLabel, footNote, imageAlt } from "../lib/metro-logic.mjs";

const present = ttfCmapCodepoints("public/assets/fonts/Iansui-SavvySubset.woff2");

const ui = [
  "看到喜歡的存下",
  "去過的都記得",
  "去過了蓋個章",
  "集滿你的城市",
  "打開地圖都是回憶",
  "和朋友一起收",
  "白天黑夜都好看",
  "想去的地方都收藏",
  "把想吃的好店",
  "存進你的地圖",
  "依最新更新排序",
  "更新於",
  "本週新增",
  "家",
  "範例資料",
  "示意",
  "即將更新",
  "捷運口袋名單",
  "步行約",
  "步行時間未取得",
  "營業時間：未取得",
  "分",
  "第",
  "站",
  "共",
  "間",
  "看全部",
  "淡水信義線",
  "板南線",
  "松山新店線",
  "中和新蘆線",
  "文湖線",
];

// Label copy comes from the same pure functions the UI uses, so a new label can never skip the glyph guard.
const labelCopy = [
  EXAMPLE_STAMP_NOTE,
  PARTIAL_STAMP_NOTE,
  countLabel([{ kind: "post" }, { kind: "example" }]),
  countBadge([{ kind: "post" }, { kind: "example" }]),
  PRICE_PENDING_LABEL,
  footNote({ kind: "example" }),
  footNote({ kind: "post", image: "x" }),
  imageAlt({ kind: "example", name: "", dish: "" }),
];
const strings = [...ui, ...labelCopy];

const skip = /[\s\dA-Za-z0-9.,:;!?'"“”‘’…—–\-_/#+@$%&()[\]{}<>~`|\\^*=]|[▲△○●□■]/u;
const missing = new Map();
for (const str of strings) {
  for (const ch of str) {
    if (skip.test(ch)) continue;
    const cp = ch.codePointAt(0);
    if (cp <= 0x7f) continue;
    if (!present.has(cp)) {
      missing.set(ch, (missing.get(ch) || 0) + 1);
    }
  }
}

if (missing.size) {
  console.error(
    "Iansui subset missing glyphs:\n" +
      [...missing.entries()].map(([ch, n]) => `  ${ch} U+${ch.codePointAt(0).toString(16).toUpperCase()} ×${n}`).join("\n"),
  );
  process.exit(1);
}

for (const ch of ["万", "菓", "双", "ㄦ", "莆", "＋"]) {
  if (!present.has(ch.codePointAt(0))) {
    console.error(`required glyph ${ch} missing from Iansui subset`);
    process.exit(1);
  }
}

console.log(`check-glyphs: ok (${present.size} cmap entries, 万/菓/双/ㄦ/莆/＋ present)`);
// Stop before any statement appended after this call can run.
process.exit(0);
