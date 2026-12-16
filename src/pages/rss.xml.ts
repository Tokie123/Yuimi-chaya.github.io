import type { APIRoute } from "astro";
import { getPublishedPosts } from "@/core/content/blog";
import { site, categoryLabel } from "@/lib/site";

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export const GET: APIRoute = async ({ site: siteUrl }) => {
  const origin = (siteUrl ?? new URL("https://lyrain.cn")).toString().replace(/\/+$/, "");
  const posts = [...(await getPublishedPosts())].sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );
  const lastBuildDate = (posts[0]?.data.updatedDate ?? posts[0]?.data.pubDate ?? new Date()).toUTCString();

  const items = posts
    .map((post) => {
      const link = `${origin}/blog/${post.id}/`;
      const categories = [
        categoryLabel[post.data.category] ?? post.data.category,
        ...post.data.tags
      ];
      return [
        "    <item>",
        `      <title>${escapeXml(post.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${post.data.pubDate.toUTCString()}</pubDate>`,
        `      <description>${escapeXml(post.data.description)}</description>`,
        ...categories.map((category) => `      <category>${escapeXml(category)}</category>`),
        "    </item>"
      ].join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.name)}</title>
    <link>${escapeXml(`${origin}/`)}</link>
    <description>${escapeXml(site.description)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <generator>Astro</generator>
    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8"
    }
  });
};
