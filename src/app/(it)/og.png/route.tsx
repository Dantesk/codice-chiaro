import { GET as langGET } from "../../[lang]/og.png/route";

export const dynamic = "force-static";

/** Italian share preview at the root (/og.png), like the Italian pages. */
export async function GET(req: Request) {
  return langGET(req, { params: Promise.resolve({ lang: "it" }) } as never);
}
