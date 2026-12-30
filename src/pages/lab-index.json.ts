import { getPublishedPosts } from "@/core/content/blog";
import { games } from "@/themes/fuyukawa-kagari/elysia/arcade";
import { garden } from "@/themes/fuyukawa-kagari/elysia/garden";
import { projectEntries } from "@/core/data/projects";

import { shelves } from "../features/exhibits";
import { labels, lists } from "../features/menus";
import issues from "../features/issues.json";
import episodes from "../station/episodes.json";

export async function GET() {
  const posts = await getPublishedPosts();
  return Response.json([
    ...issues.map(({ id, title, topic }, i) =>
      ["周刊", title, "/weekly/#issue-" + id, topic + " 第" + (i+1) + "期"]),
    ...lists.map(([slug, title, , entries], i) =>
      ["番单", title, "/library/picks/#" + slug,
        labels[i] + " " + entries.map(([, name, tag]) => name + " " + tag).join(" ")]),
    ...episodes.map(({ title, href, time }, i) =>
      ["故事", title, href, "夜行线 第" + (i+1) + "章 " + time]),
    ...shelves.flatMap(({ name, items }) => items.map(({ title, id, tag }) =>
      ["馆藏", title, "/collection/#item-" + id, name + " " + tag, id])),
    ...posts.map(({id, data}) => ["文章", data.title, "/blog/" + id + "/", data.tags.join(" ") + " " + data.description]),
    ...games.map(g => ["游戏", g.name, "/games/?play=" + g.id, g.group, g.id]),
    ...projectEntries.map(p => ["作品", p.title, p.href, p.type]),
    ...garden.flatMap(([group, , items]) => items.map(([name, text, url]) =>
      ["网站", name, url, group + " " + text])),
  ]);
}
