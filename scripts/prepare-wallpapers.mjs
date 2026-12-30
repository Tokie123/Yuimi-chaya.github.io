// Rebuild the responsive first-paint assets when the original wallpapers change.
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const folder = new URL("../public/elysia/", import.meta.url);
const previews = {};
// In the narrow layout the wall covers 72%, 76%, 76% or 63% of the
// viewport height. Keep the original density and object-position at 1:2
// or taller. C already has a dedicated portrait source.
const phones = {
  A: { width: 780, focus: .87 },
  B: { width: 740, focus: .78 },
  D: { width: 740, focus: .40 },
  E: { width: 890, focus: .57 },
};
await mkdir(new URL("fast/", folder), {recursive:true});
for (const id of "ABCDE") {
  previews[id] = [];
  for (const variant of ["wide","portrait"]) {
    const name = id + "-" + variant;
    const input = sharp(fileURLToPath(new URL(name + ".avif", folder)));
    if (variant === "portrait" && phones[id]) {
      const {width, focus} = phones[id];
      const meta = await input.metadata();
      const height = 1100;
      const scaled = Math.round(meta.width * height / meta.height);
      const left = Math.round((scaled - width) * focus);
      const phone = await input.clone().resize(scaled, height)
        .extract({left, top:0, width, height})
        .avif({quality:50,effort:7}).toBuffer();
      await writeFile(new URL("fast/" + id + "-phone.avif", folder), phone);
      console.log(id + "-phone", phone.length);
    }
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
