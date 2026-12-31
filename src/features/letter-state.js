import { letters, localDay } from "./letters.js";

export const savedKey = "lyrain-letter-stars-v1";
export function letterNumber(value) {
  if (!/^[1-9]\d?$/.test(value) || Number(value) > letters.length) return null;
  return Number(value);
}
export function todayNumber(date) {
  return (
    (((localDay(date) % letters.length) + letters.length) % letters.length) + 1
  );
}
export function turnLetter(current, delta) {
  return ((current - 1 + delta + letters.length) % letters.length) + 1;
}
export function letterStars(raw) {
  const saved = JSON.parse(raw || "[]");
  if (!Array.isArray(saved)) throw new TypeError("花笺收藏记录格式错误");
  return new Set(saved.filter((n) => Number.isInteger(n) && letterNumber(n)));
}
export function letterLink(origin, number) {
  const url = new URL("/elysia/", origin);
  if (letterNumber(number)) url.searchParams.set("flower", String(number));
  url.hash = "letter";
  return url.href;
}
export function matches(text, query) {
  const key = (s) => s.normalize("NFKC").toLowerCase();
  const haystack = key(text);
  return key(query)
    .trim()
    .split(/\s+/)
    .every((q) => haystack.includes(q));
}
