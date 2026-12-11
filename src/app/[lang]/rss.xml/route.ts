import { allPosts, isLang, LANGS } from "@/lib/content";
import { CATEGORY_LABEL, t } from "@/lib/i18n";
import { abs, lp } from "@/lib/site";

/* rss.xml: the articles of one language, newest first (static file in the export). */

export const dynamic = "force-static";

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  const posts = allPosts();
  const items = posts
    .map((p) => {
      const a = p.article[lang];
      const url = abs(lp(lang, `p/${p.slug}/`));
      return `    <item>
      <title>${esc(a.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(p.date).toUTCString()}</pubDate>
      <category>${esc(CATEGORY_LABEL[p.article.category][lang])}</category>
      <description>${esc(a.subtitle)}</description>
    </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Codice Chiaro</title>
    <link>${abs(lp(lang))}</link>
    <description>${esc(t(lang).heroText)}</description>
    <language>${lang}</language>
    <atom:link href="${abs(lp(lang, `rss.xml`))}" rel="self" type="application/rss+xml" />
${posts[0] ? `    <lastBuildDate>${new Date(posts[0].date).toUTCString()}</lastBuildDate>\n` : ""}${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
