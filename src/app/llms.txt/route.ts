import { allPosts } from "@/lib/content";
import { CATEGORY_LABEL } from "@/lib/i18n";
import { abs, lp } from "@/lib/site";

/*
 * llms.txt (llmstxt.org): a plain map of the site for AI assistants and agents. Google does not need it;
 * other assistants may read it. English, with the Italian original linked for each article.
 */

export const dynamic = "force-static";

export function GET() {
  const lines = [
    "# Codice Chiaro",
    "",
    "> In-depth articles on AI, security and software architecture where every concept leads to real, runnable code. Each article exists in Italian (original) and English.",
    "",
    "## Articles",
    "",
    ...allPosts().map((p) => `- [${p.article.en.title}](${abs(lp("en", `p/${p.slug}/`))}) (${p.date}, ${CATEGORY_LABEL[p.article.category].en}; Italian: ${abs(lp("it", `p/${p.slug}/`))}): ${p.article.en.subtitle}`),
    "",
    "## Optional",
    "",
    `- [All articles](${abs("/en/articles/")})`,
    `- [Code examples](${abs("/en/code/")})`,
    `- [RSS feed](${abs("/en/rss.xml")})`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
