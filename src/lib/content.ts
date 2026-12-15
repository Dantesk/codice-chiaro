import fs from "node:fs";
import path from "node:path";

/* Published content: one JSON file per article (content/posts/<slug>.json), in Italian and English, holding only what the site renders. */

export const LANGS = ["it", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);

export const CATEGORIES = ["ai-engineering", "ai-security", "appsec", "supply-chain", "cloud-devops", "architecture", "api", "data"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Level = "beginner" | "intermediate" | "advanced";

export interface ArticleSection {
  heading: string;
  body: string;
  code?: { file: string; from: number; to: number; note: string };
}

/* ---------- figures: diagrams, 3D scenes and charts written by Claude and reviewed by Claude ---------- */

export type SceneAction = "appear" | "flow" | "attack" | "compromise" | "block" | "shield" | "highlight" | "leak";

interface FigureBase {
  /** Index of the section the figure belongs to (shown after its text). */
  section: number;
  title: string;
  caption: string;
}

export interface SequenceFigure extends FigureBase {
  kind: "sequence";
  actors: { id: string; label: string }[];
  messages: { from: string; to: string; label: string; kind?: "call" | "return" | "async" | "error"; caption: string }[];
}

export interface ChartFigure extends FigureBase {
  kind: "chart";
  chart: "bar" | "line";
  unit: string;
  series: { label: string; value: number }[];
  source: string;
}

export type Figure = SequenceFigure | ChartFigure;

/* ---------- stage: one isometric diagram that follows the reading ---------- */

export type StageStatus = "idle" | "active" | "ok" | "danger" | "safe" | "dim" | "busy";
export type FlowKind = "data" | "request" | "response" | "attack" | "blocked" | "leak";

export interface Stage {
  title: string;
  components: { id: string; kind: string; label: string; detail?: string; x: number; y: number }[];
  links: { id: string; from: string; to: string; label?: string }[];
  states: {
    section: number;
    caption: string;
    status?: { id: string; status: StageStatus }[];
    flows?: { link: string; kind: FlowKind; reverse?: boolean; label?: string }[];
    badges?: { on: string; text: string; tone?: "info" | "ok" | "danger" | "warn" }[];
  }[];
}

/* ---------- section views: the view that fits a section's content (tiers, comparison, decision…) ---------- */

interface ViewBase {
  section: number;
  title: string;
  caption: string;
}
export type SectionView = ViewBase &
  (
    | { kind: "ladder"; steps: { label: string; title: string; facts: { label: string; value: string }[] }[]; focus?: number }
    | { kind: "matrix"; columns: string[]; rows: { label: string; cells: string[] }[]; focus?: number }
    | { kind: "decision"; questions: { question: string; yes: string }[]; otherwise: string; focus?: number }
    | { kind: "timeline"; events: { date: string; label: string; detail?: string }[]; focus?: number }
    | { kind: "checklist"; items: { label: string; detail?: string }[] }
    | { kind: "numbers"; items: { value: string; label: string; detail?: string }[] }
    | { kind: "compare"; before: { label: string; lines: string[] }; after: { label: string; lines: string[] } }
  );

export interface Article {
  title: string;
  subtitle: string;
  tldr: string[];
  sections: ArticleSection[];
  takeaways: string[];
  figures?: Figure[];
  stage?: Stage;
  views?: SectionView[];
}

export interface Post {
  slug: string;
  date: string;
  githubUrl?: string | null;
  sources: { title: string; url: string }[];
  files: { filename: string; language: string; code: string }[];
  /** Long-form guided article (only posts that have one are published on the site). */
  article?: { category: Category; tags: string[]; level: Level; readingMinutes: number; it: Article; en: Article };
}

/** What lists and filters need: no bodies, no code. */
export interface PostMeta {
  slug: string;
  date: string;
  category: Category;
  tags: string[];
  level: Level;
  minutes: number;
  files: { name: string; lang: string }[];
  it: { title: string; excerpt: string };
  en: { title: string; excerpt: string };
}

const DIR = path.join(process.cwd(), "content", "posts");

/** Today in Italy (YYYY-MM-DD): articles dated later stay hidden until their day (the deploy workflow rebuilds every morning). */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());

/** Published articles: posts that have a long-form article and whose date has come, newest first. */
export function allPosts(): (Post & { article: NonNullable<Post["article"]> })[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) as Post)
    .filter((p): p is Post & { article: NonNullable<Post["article"]> } => Boolean(p.article) && p.date <= today())
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export const getPost = (slug: string) => allPosts().find((p) => p.slug === slug) ?? null;

export const toMeta = (p: ReturnType<typeof allPosts>[number]): PostMeta => ({
  slug: p.slug,
  date: p.date,
  category: p.article.category,
  tags: p.article.tags,
  level: p.article.level,
  minutes: p.article.readingMinutes,
  files: p.files.map((f) => ({ name: f.filename, lang: f.language })),
  it: { title: p.article.it.title, excerpt: p.article.it.subtitle },
  en: { title: p.article.en.title, excerpt: p.article.en.subtitle },
});
