import type { Metadata } from "next";
import type { Lang } from "./content";
import { t } from "./i18n";
import { abs, lp, OWNER } from "./site";

/**
 * Open Graph fields shared by every page: a page's openGraph replaces the layout's whole block, so each page
 * repeats site name, language and the site's share image (articles put their own image on top).
 */
export function siteOpenGraph(lang: Lang) {
  return {
    siteName: "Codice Chiaro",
    locale: lang === "it" ? "it_IT" : "en_US",
    type: "website" as const,
    images: [{ url: abs(lp(lang, "og.png")), width: 1200, height: 630, alt: t(lang).heroTitle }],
  };
}

/** Canonical URL and language alternates of a page that exists in both languages ("p/slug/", "articles/", ""). */
export function pageMeta(lang: Lang, path: string, title: string, description?: string): Metadata {
  const url = abs(lp(lang, path));
  return {
    title,
    description,
    // the RSS feed of the same language is advertised on every page (feed readers and AI crawlers find it here)
    alternates: { canonical: url, languages: { it: abs(lp("it", path)), en: abs(lp("en", path)), "x-default": abs(lp("it", path)) }, types: { "application/rss+xml": abs(lp(lang, `rss.xml`)) } },
    openGraph: { ...siteOpenGraph(lang), title, description, url },
  };
}

/** The publisher of every article: the site itself. */
export const publisher = () => ({ "@type": "Organization", name: "Codice Chiaro", url: abs("/"), logo: { "@type": "ImageObject", url: abs("/logo-128.png"), width: 128, height: 128 } });

/** JSON-LD payload as a safe string for a <script type="application/ld+json"> (no "<" that could close the tag). */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/** The author of the articles: the site owner when set (NEXT_PUBLIC_OWNER_NAME), otherwise the site itself. */
export const author = () => (OWNER.name ? { "@type": "Person", name: OWNER.name, url: abs("/") } : publisher());
