import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleBrowser } from "@/components/ArticleBrowser";
import { allPosts, isLang, toMeta } from "@/lib/content";
import { t } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/articles">) {
  const { lang } = await params;
  return { title: isLang(lang) ? t(lang).nav.articles : "Articles" };
}

export default async function Articles({ params }: PageProps<"/[lang]/articles">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <div className="page">
      <h1 className="page-title" data-piece>
        {t(lang).nav.articles}
      </h1>
      <Suspense>
        <ArticleBrowser metas={allPosts().map(toMeta)} lang={lang} />
      </Suspense>
    </div>
  );
}
