import { workList } from "../../library/work-list";
import { splitIndex } from "../../library/search-shards.js";

export function getStaticPaths() {
  const { lookup, chunks } = splitIndex(workList());
  return [...chunks, lookup].map((data, i) => ({
    params: { part: data === lookup ? "lookup" : String(i) },
    props: { data },
  }));
}
export function GET({ props }: { props: { data: unknown } }) {
  return Response.json(props.data);
}
