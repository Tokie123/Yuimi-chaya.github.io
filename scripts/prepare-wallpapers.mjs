// Rebuild the responsive first-paint assets when the original wallpapers change.
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const folder = new URL("../public/elysia/", import.meta.url);
const previews = {};
await mkdir(new URL("fast/", folder), {recursive:true});
for (const id of "ABCDE") {
  previews[id] = [];
  for (const variant of ["wide","portrait"]) {
    const name = id + "-" + variant;
    const input = sharp(fileURLToPath(new URL(name + ".avif", folder)));
    const tiny = await input.clone().resize(id === "A" ? 128 : 38).webp({quality:id === "A" ? 42 : 26}).toBuffer();
    previews[id].push(tiny.toString("base64"));
    const size = variant === "portrait" ? {height:1100} : {width:1920};
    const file = new URL("fast/" + name + ".avif", folder);
    const data = await input.resize({...size,withoutEnlargement:true}).avif({quality:50,effort:5}).toBuffer();
    await writeFile(file, data);
    console.log(name, tiny.length, data.length);
  }
}
await writeFile(new URL("../src/themes/fuyukawa-kagari/elysia/previews.json", import.meta.url),JSON.stringify(previews,null,2)+"\n");
