import { allPosts } from "@/lib/content";
import { GET as langGET } from "../../../../[lang]/p/[slug]/og.png/route";

export const dynamic = "force-static";
export const generateStaticParams = () => allPosts().map((p) => ({ slug: p.slug }));

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return langGET(req, { params: Promise.resolve({ lang: "it", slug }) } as never);
}
