import { IntentLink as Link } from "@/components/IntentLink";
import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/ArticleCard";
import { allPosts, CATEGORIES, isLang, toMeta } from "@/lib/content";
import { CATEGORY_LABEL, t } from "@/lib/i18n";
import { jsonLd, pageMeta, publisher } from "@/lib/seo";
import { abs, lp } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const m = pageMeta(lang, "", t(lang).homeTitle, t(lang).heroText);
  return { ...m, title: { absolute: t(lang).homeTitle } };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const tr = t(lang);
  const metas = allPosts().map(toMeta);
  const [featured, ...rest] = metas;
  const counts = CATEGORIES.map((c) => ({ c, n: metas.filter((m) => m.category === c).length })).filter((x) => x.n > 0);
  const files = metas.flatMap((m) => m.files.filter((f) => !/readme|package\.json|compose/i.test(f.name)).slice(0, 2).map((f) => ({ ...f, m })));
  // structured data: the site and its publisher, with the search over the articles archive
  const site = { "@context": "https://schema.org", "@type": "WebSite", name: "Codice Chiaro", url: abs(lp(lang)), inLanguage: lang, description: tr.heroText, publisher: publisher() };
  return (
    <div className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(site) }} />
      <section className="hero">
        <p className="kicker">{tr.heroKicker}</p>
        <h1>{tr.heroTitle}</h1>
        <p className="hero-text">{tr.heroText}</p>
        <div className="hero-cta">
          <Link href={lp(lang, `articles/`)} className="btn primary">
            {tr.ctaArticles}
          </Link>
          <Link href={lp(lang, `code/`)} className="btn">
            {tr.ctaCode}
          </Link>
        </div>
      </section>

      {featured && (
        <section className="block">
          <h2 className="block-title">{tr.featured}</h2>
          <ArticleCard meta={featured} lang={lang} big />
        </section>
      )}

      {rest.length > 0 && (
        <section className="block">
          <div className="block-head">
            <h2 className="block-title">{tr.latest}</h2>
            <Link href={lp(lang, `articles/`)} className="more">
              {tr.allArticles} →
            </Link>
          </div>
          <div className="grid">
            {rest.slice(0, 6).map((m) => (
              <ArticleCard key={m.slug} meta={m} lang={lang} />
            ))}
          </div>
        </section>
      )}

      <section className="block">
        <h2 className="block-title">{tr.topics}</h2>
        <div className="topics">
          {counts.map(({ c, n }) => (
            <Link key={c} href={lp(lang, `articles/?c=${c}`)} className="card topic" data-cat={c}>
              <span className="topic-name">{CATEGORY_LABEL[c][lang]}</span>
              <span className="topic-hint">{CATEGORY_LABEL[c].hint[lang]}</span>
              <span className="topic-n">{n}</span>
            </Link>
          ))}
        </div>
      </section>

      {files.length > 0 && (
        <section className="block">
          <h2 className="block-title">{tr.fromCode}</h2>
          <div className="code-strip">
            {files.slice(0, 8).map((f) => (
              <Link key={`${f.m.slug}-${f.name}`} href={lp(lang, `p/${f.m.slug}/`)} className="card code-chip">
                <span className="code-file">{f.name}</span>
                <span className="code-from">{f.m[lang].title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
