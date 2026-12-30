import picks from "./picks.json";
type List = [string, string, string, [number, string, string, string][]];
export const labels = ["夏日", "余韵", "粉发", "执念", "深夜", "怀旧", "乐队", "原著"];
export const lists = picks as List[];
