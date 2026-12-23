import {
  listing,
  counts,
  shows,
  web,
  complete,
  curated,
} from "../library/listings";
import { animeRoutes, animeSites, workKey } from "../library/catalog.js";

type Book = {
  title: string;
  author?: string;
  name: string;
  pg?: string;
  narou?: string;
};
type Show = {
  title: string;
  year: string;
  sources: string[];
  sites?: Record<string, unknown>;
};

export function GET() {
  // Keep the search payload independent of covers, chapter lists and playback links.
  const books = new Map<string, [string, string, number]>();
  function add(b: Book, full = 0) {
    if (!counts[b.name]) return;
    const id = workKey("book", b.title, "");
    if (!books.get(id)?.[2]) books.set(id, [b.title, b.author || "", full]);
  }
  for (const b of complete) add(b, 1);
  for (const b of [...web, ...curated, ...listing("extra-books")]) add(b);
  for (const b of listing("editions")) if (b.pg || b.narou) add(b);
  for (const [title, author] of listing("aozora"))
    add({ title, author, name: "青空文库" });
  const anime = new Map<string, [string, string]>();
  for (const s of shows as Show[]) {
    if (
      s.sources.some((n) => counts[n] && animeRoutes.includes(n)) ||
      Object.keys(s.sites || {}).some(
        (n) => counts[n] && animeSites.includes(n),
      )
    ) {
      anime.set(workKey("anime", s.title, s.year), [s.title, s.year || ""]);
    }
  }
  return Response.json({
    books: [...books.values()],
    anime: [...anime.values()],
  });
}
