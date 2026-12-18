import { getPublishedPosts } from "@/core/content/blog";
import { games } from "@/themes/fuyukawa-kagari/elysia/arcade";
import { garden } from "@/themes/fuyukawa-kagari/elysia/garden";
import { projectEntries } from "@/core/data/projects";

export async function GET() {
  const posts = await getPublishedPosts();
  return Response.json([
    ...posts.map(({id, data}) => ["文章", data.title, "/blog/" + id + "/", data.tags.join(" ") + " " + data.description]),
    ...games.map(g => ["游戏", g.name, "/games/?play=" + g.id, g.group, g.id]),
    ...projectEntries.map(p => ["作品", p.title, p.href, p.type]),
    ...garden.flatMap(([group, , items]) => items.map(([name, text, url]) =>
      ["网站", name, url, group + " " + text])),
  ]);
}
