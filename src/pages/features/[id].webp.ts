import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { wallpapers } from "../../themes/fuyukawa-kagari/elysia/theme";

// Only local, existing art is used. Build the variants once, never in the browser.
export function getStaticPaths() {
  return [
    ...wallpapers.map(([id]) => ({
      params: { id },
      props: { file: "elysia/" + id + "-card.webp" },
    })),
    { params: { id: "post" }, props: { file: "post-660.webp" } },
  ];
}
export async function GET({ props }: { props: { file: string } }) {
  const image = await readFile("public/" + props.file);
  const small = await sharp(image)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 74 })
    .toBuffer();
  return new Response(
    new Uint8Array(small.length < image.length ? small : image),
    { headers: { "Content-Type": "image/webp" } },
  );
}
