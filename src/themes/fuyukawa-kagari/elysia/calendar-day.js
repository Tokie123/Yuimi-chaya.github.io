import { termIndex } from "./terms.js";
import { noticeContent as noticeData } from "../data/noticeContent";
const terms = [...noticeData.solarTerms2026];
terms.splice(6, 0, ["", "清明", "今天把声音放轻一点，把想念放稳一点。"]);
export function dayInfo(d, key) {
  let k = key.slice(5),
    seed = d.getMonth() * 31 + d.getDate(),
    { festivals, histories, fallbackThemes, fallbackActions } = noticeData;
  let f = festivals.find((x) => x.date === k && x.title !== "清明"),
    term = terms[termIndex(d)],
    hist = histories.find((x) => x[0] === k),
    fallback = fallbackThemes[seed % fallbackThemes.length];
  return [
    f?.title || term?.[1] || (hist ? "历史上的今天" : fallback[1]),
    f?.lines[seed % f.lines.length] || term?.[2] || hist?.[2] || fallback[2],
    fallbackActions[seed % fallbackActions.length],
    !!(f || term || hist),
  ];
}
