import { workList } from "../library/work-list";

export function GET() {
  return Response.json(workList());
}
