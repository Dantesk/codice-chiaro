import type { Metadata } from "next";
import type { Lang } from "./content";
import { abs } from "./site";

/** Canonical URL and language alternates of a page that exists in both languages ("p/slug/", "articles/", ""). */
export function pageMeta(lang: Lang, path: string, title: string, description?: string): Metadata {
  const url = abs(`/${lang}/${path}`);
  return {
    title,
    description,
    alternates: { canonical: url, languages: { it: abs(`/it/${path}`), en: abs(`/en/${path}`), "x-default": abs(`/it/${path}`) } },
    openGraph: { title, description, url },
  };
}
