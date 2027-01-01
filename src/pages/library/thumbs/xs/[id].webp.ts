import { thumbnail } from "../[id].webp";
export { getStaticPaths } from "../[id].webp";

// For 1x phones and browsers explicitly requesting reduced data.
export async function GET({ params }: { params: { id: string } }) {
  return thumbnail(params.id, 120, 76);
}
