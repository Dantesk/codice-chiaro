import { allPosts, getPost, isLang, LANGS } from "@/lib/content";
import { CATEGORY_LABEL, LEVEL_LABEL } from "@/lib/i18n";
import { ogCard } from "@/lib/og-card";

/* og.png: the share preview of an article: category, title, level and reading time. */

export const dynamic = "force-static";

export function generateStaticParams() {
  return LANGS.flatMap((lang) => allPosts().map((p) => ({ lang, slug: p.slug })));
}

export async function GET(_req: Request, { params }: RouteContext<"/[lang]/p/[slug]/og.png">) {
  const { lang, slug } = await params;
  const l = isLang(lang) ? lang : "it";
  const a = getPost(slug)?.article;
  if (!a) return ogCard({ kicker: "", title: "Codice Chiaro", meta: [] });
  return ogCard({
    kicker: CATEGORY_LABEL[a.category]?.[l] ?? a.category,
    title: a[l].title,
    meta: [LEVEL_LABEL[a.level]?.[l] ?? a.level, `${a.readingMinutes} min`],
  });
}
