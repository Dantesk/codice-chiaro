import { GET as langGET } from "../../[lang]/rss.xml/route";

export const dynamic = "force-static";

export async function GET(req: Request) {
  return langGET(req, { params: Promise.resolve({ lang: "it" }) });
}
