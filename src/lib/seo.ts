import type { Metadata } from "next";
import type { Lang } from "./content";
import { abs, OWNER } from "./site";

/** Canonical URL and language alternates of a page that exists in both languages ("p/slug/", "articles/", ""). */
export function pageMeta(lang: Lang, path: string, title: string, description?: string): Metadata {
  const url = abs(`/${lang}/${path}`);
  return {
    title,
    description,
    // the RSS feed of the same language is advertised on every page (feed readers and AI crawlers find it here)
    alternates: { canonical: url, languages: { it: abs(`/it/${path}`), en: abs(`/en/${path}`), "x-default": abs(`/it/${path}`) }, types: { "application/rss+xml": abs(`/${lang}/rss.xml`) } },
    openGraph: { title, description, url },
  };
}

/** The publisher of every article: the site itself. */
export const publisher = () => ({ "@type": "Organization", name: "Codice Chiaro", url: abs("/"), logo: { "@type": "ImageObject", url: abs("/logo-128.png"), width: 128, height: 128 } });

/** JSON-LD payload as a safe string for a <script type="application/ld+json"> (no "<" that could close the tag). */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/** The author of the articles: the site owner when set (NEXT_PUBLIC_OWNER_NAME), otherwise the site itself. */
export const author = () => (OWNER.name ? { "@type": "Person", name: OWNER.name, url: abs("/") } : publisher());
