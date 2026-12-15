import { pageMeta } from "@/lib/seo";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleBrowser } from "@/components/ArticleBrowser";
import { allPosts, isLang, toMeta } from "@/lib/content";
import { t } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/articles">) {
  const { lang } = await params;
  return isLang(lang) ? pageMeta(lang, "articles/", t(lang).nav.articles, t(lang).articlesText) : {};
}

export default async function Articles({ params }: PageProps<"/[lang]/articles">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <div className="page">
      <h1 className="page-title">{t(lang).nav.articles}</h1>
      <p className="page-text">{lang === "en" ? "In-depth articles with the code that explains them. Filter by topic, level or tag." : "Articoli di approfondimento con il codice che li spiega. Filtra per argomento, livello o tag."}</p>
      <Suspense>
        <ArticleBrowser metas={allPosts().map(toMeta)} lang={lang} />
      </Suspense>
    </div>
  );
}
