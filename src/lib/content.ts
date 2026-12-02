import fs from "node:fs";
import path from "node:path";

/* Content exported from SMCreator (scripts/export-from-smcreator.mjs): one JSON file per post, in Italian and English. */

export const LANGS = ["it", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);

export interface Slide {
  heading: string;
  body: string;
  kicker?: string;
  items?: { label: string; detail?: string }[];
}

export interface Localized {
  title: string;
  excerpt: string;
  text: string;
  slides: Slide[];
  examples: { title: string; description: string }[];
}

export interface Post {
  id: number;
  slug: string;
  date: string;
  track: "news" | "coding";
  platform: string;
  series: string | null;
  externalUrl: string | null;
  githubUrl?: string | null;
  sources: { title: string; url: string }[];
  scenes: unknown[];
  it: Localized;
  en: Localized;
  files: { filename: string; language: string; code: string }[];
}

/** What the 3D board and the index need: no bodies, no code. */
export interface PostMeta {
  slug: string;
  date: string;
  track: Post["track"];
  files: number;
  it: { title: string; excerpt: string };
  en: { title: string; excerpt: string };
}

const DIR = path.join(process.cwd(), "content", "posts");

export function allPosts(): Post[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) as Post)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export const getPost = (slug: string) => allPosts().find((p) => p.slug === slug) ?? null;

export const toMeta = (p: Post): PostMeta => ({
  slug: p.slug,
  date: p.date,
  track: p.track,
  files: p.files.length,
  it: { title: p.it.title, excerpt: p.it.excerpt },
  en: { title: p.en.title, excerpt: p.en.excerpt },
});
