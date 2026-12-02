import type { MetadataRoute } from "next";
import { allPosts, LANGS } from "@/lib/content";
import { abs } from "@/lib/site";

export const dynamic = "force-static";

/** Every page in both languages, each with its alternate. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "articles/", "code/", "legal/"].map((path) => ({ path, date: undefined as string | undefined, priority: path ? 0.6 : 1 }));
  const posts = allPosts().map((p) => ({ path: `p/${p.slug}/`, date: p.date, priority: 0.8 }));
  return [...pages, ...posts].flatMap(({ path, date, priority }) =>
    LANGS.map((lang) => ({
      url: abs(`/${lang}/${path}`),
      lastModified: date ? new Date(date) : undefined,
      priority,
      alternates: { languages: Object.fromEntries(LANGS.map((l) => [l, abs(`/${l}/${path}`)])) },
    })),
  );
}
