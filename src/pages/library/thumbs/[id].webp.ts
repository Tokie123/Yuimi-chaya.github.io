import { readFile, readdir } from "node:fs/promises";
import sharp from "sharp";

// Derive list thumbnails exclusively from posters already packaged with the site.
export async function getStaticPaths() {
  const files = await readdir("public/library/posters");
  return files.filter(name => /^\d+\.webp$/.test(name))
    .map(name => ({ params: { id: name.slice(0, -5) } }));
}
export async function GET({ params }: { params: { id: string } }) {
  const original = await readFile("public/library/posters/" + params.id + ".webp");
  const thumb = await sharp(original).resize({ width: 240, withoutEnlargement: true })
    .webp({ quality: 78 }).toBuffer();
  return new Response(new Uint8Array(thumb.length < original.length ? thumb : original), {
    headers: { "Content-Type": "image/webp" },
  });
}
