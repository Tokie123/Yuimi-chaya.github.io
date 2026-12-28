import { readFile, readdir } from "node:fs/promises";
import sharp from "sharp";

// Derive list thumbnails exclusively from posters already packaged with the site.
export async function getStaticPaths() {
  const files = await readdir("public/library/posters");
  return files.filter(name => /^\d+\.webp$/.test(name))
    .map(name => ({ params: { id: name.slice(0, -5) } }));
}
export async function thumbnail(id: string, width: number, quality: number) {
  const original = await readFile("public/library/posters/" + id + ".webp");
  const thumb = await sharp(original).resize({ width, withoutEnlargement: true })
    .webp({ quality }).toBuffer();
  return new Response(new Uint8Array(thumb.length < original.length ? thumb : original), {
    headers: { "Content-Type": "image/webp" },
  });
}
export async function GET({ params }: { params: { id: string } }) {
  return thumbnail(params.id, 240, 78);
}
