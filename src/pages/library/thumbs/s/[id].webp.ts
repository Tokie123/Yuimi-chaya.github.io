import { thumbnail } from "../[id].webp";
export { getStaticPaths } from "../[id].webp";

// The narrow shelf is about 100 CSS pixels wide. Detail views keep the originals.
export async function GET({ params }: { params: { id: string } }) {
  return thumbnail(params.id, 180, 69);
}
