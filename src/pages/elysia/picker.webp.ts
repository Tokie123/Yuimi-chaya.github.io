import sharp from "sharp";
import { wallpapers } from "@/themes/fuyukawa-kagari/elysia/theme";

// Pack the existing picker thumbnails into a single row at build time.
// Each crop uses the original background-position and round button size.
export async function GET() {
  const size = 52;
  const focus: Record<string, number> = { A: 0.82, B: 0.88, C: 0.5, D: 0.32, E: 0.6 };
  const tiles = await Promise.all(wallpapers.map(async ([id], i) => {
    const image = sharp("public/elysia/" + id + "-thumb.webp");
    const { width, height } = await image.metadata();
    if (!width || !height) throw new Error("Invalid thumbnail for wallpaper " + id);
    const side = Math.min(width, height);
    const input = await image.extract({
      left: Math.round((width - side) * (focus[id] ?? 0.5)),
      top: Math.round((height - side) / 2),
      width: side,
      height: side,
    }).resize(size, size).png().toBuffer();
    return { input, left: i * size, top: 0 };
  }));
  const strip = await sharp({
    create: { width: size * tiles.length, height: size, channels: 3, background: "#fff" },
  }).composite(tiles).webp({ quality: 86 }).toBuffer();
  return new Response(new Uint8Array(strip), { headers: { "Content-Type": "image/webp" } });
}
