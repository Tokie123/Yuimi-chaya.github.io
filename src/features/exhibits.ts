import { wallpapers } from "../themes/fuyukawa-kagari/elysia/theme";
import { sections, sites, artNotes, wallTags } from "./shelf.js";
const icons = [
  "flower",
  "palette",
  "palette",
  "code",
  "archive",
  "device-gamepad-2",
];
export const shelves = sections.map(([slug, name, title, ids], i) => ({
  slug,
  name,
  title,
  icon: icons[i],
  items: ids.split(" ").map((id) => {
    const wall = wallpapers.find(([code]) => code === id);
    if (wall)
      return {
        id,
        title: wall[1],
        tag: wallTags[wallpapers.indexOf(wall)],
        desc: wall[7],
        url: "/elysia/" + id + ".webp",
        image: id,
        source: wall[6],
        credit: wall[4],
      };
    const artist = artNotes.find(
      ([code]) => id === "artist-" + code.toLowerCase(),
    );
    if (artist)
      return {
        id,
        title: artist[1],
        tag: artist[2],
        desc: artist[3],
        url: wallpapers.find(([code]) => code === artist[0])![6],
        image: artist[0],
      };
    const [title, url, tag, desc] = sites[id as keyof typeof sites];
    return { id, title, tag, desc, url };
  }),
}));
