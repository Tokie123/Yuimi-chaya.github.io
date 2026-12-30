import { getPublishedPosts } from "@/core/content/blog";
import { games } from "@/themes/fuyukawa-kagari/elysia/arcade";
import { garden } from "@/themes/fuyukawa-kagari/elysia/garden";
import { projectEntries } from "@/core/data/projects";

export async function GET() {
  const posts = await getPublishedPosts();
  return Response.json([
    ["网站","爱莉希雅的花园","/elysia/","爱莉希雅 秘密花园 真我画廊 往世乐土 壁纸 花语 来信"],
    ["网站","主题番单 · 站长推荐","/library/picks/","花庭书影 追番 动漫 精选"],
    ["网站","花庭夜行线","/night-line/","末班车 黑猫 车票 互动小说 原创故事"],
    ["网站","花庭书影 · 小说与番剧","/library/","阅读 轻小说 动漫 番剧 追番 书架"],
    ...posts.map(({id, data}) => ["文章", data.title, "/blog/" + id + "/", data.tags.join(" ") + " " + data.description]),
    ...games.map(g => ["游戏", g.name, "/games/?play=" + g.id, g.group, g.id]),
    ...projectEntries.map(p => ["作品", p.title, p.href, p.type]),
    ...garden.flatMap(([group, , items]) => items.map(([name, text, url]) =>
      ["网站", name, url, group + " " + text])),
  ]);
}
