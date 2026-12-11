import { allPosts } from "@/lib/content";
import Page, { generateMetadata as langMetadata } from "../../../[lang]/p/[slug]/page";

type Props = { params: Promise<{ slug: string }> };
const it = async ({ params }: Props) => ({ params: Promise.resolve({ lang: "it", slug: (await params).slug }), searchParams: Promise.resolve({}) }) as never;

export const dynamicParams = false;
export const generateStaticParams = () => allPosts().map((p) => ({ slug: p.slug }));
export const generateMetadata = async (props: Props) => langMetadata(await it(props));

export default async function ItalianArticle(props: Props) {
  return Page(await it(props));
}
