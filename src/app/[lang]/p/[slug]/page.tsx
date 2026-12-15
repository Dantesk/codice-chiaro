import { abs, OWNER, lp } from "@/lib/site";
import { author, jsonLd, pageMeta, publisher } from "@/lib/seo";
import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/IntentLink";
import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/ArticleCard";
import { type CodeFile, type CodeRef } from "@/components/GuidedCode";
import { StagePanel } from "@/components/stage/Stage";
import { Diagram } from "@/components/stage/Diagram";
import { SectionView } from "@/components/stage/SectionView";
import { Figure } from "@/components/figures/Figure";
import { ReadingBar } from "@/components/ReadingBar";
import { allPosts, getPost, isLang, LANGS, toMeta } from "@/lib/content";
import { highlight, langOf } from "@/lib/highlight";
import { CATEGORY_LABEL, fmtDate, LEVEL_LABEL, t } from "@/lib/i18n";
import { mdInline, mdToHtml } from "@/lib/markdown";

export const dynamicParams = false;
export function generateStaticParams() {
  return LANGS.flatMap((lang) => allPosts().map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/p/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const p = getPost(slug);
  if (!p?.article || !isLang(lang)) return {};
  const m = pageMeta(lang, `p/${slug}/`, p.article[lang].title, p.article[lang].subtitle);
  return { ...m, openGraph: { ...m.openGraph, type: "article", publishedTime: p.date, tags: p.article.tags, images: [{ url: abs(lp(lang, `p/${slug}/og.png`)), width: 1200, height: 630, alt: p.article[lang].title }] }, twitter: { card: "summary_large_image" } };
}

export default async function ArticlePage({ params }: PageProps<"/[lang]/p/[slug]">) {
  const { lang, slug } = await params;
  const post = getPost(slug);
  if (!post?.article || !isLang(lang)) notFound();
  const tr = t(lang);
  const a = post.article[lang];
  const meta = post.article;

  const files: CodeFile[] = await Promise.all(post.files.map(async (f) => ({ filename: f.filename, raw: f.code, lines: f.code.split("\n").length, html: await highlight(f.code, langOf(f.filename, f.language)) })));
  // the isometric stage explains the mechanism; sequence diagrams and charts stay inline
  const figures = (a.figures ?? []).map((fig, n) => ({ fig, n }));
  const stage = a.stage ?? null;
  const views = a.views ?? [];
  const refs: CodeRef[] = a.sections.flatMap((s, i) => (s.code ? [{ section: i, ...s.code }] : []));
  // snippets for small screens, where the sticky panel does not fit next to the text
  const snippets = await Promise.all(
    a.sections.map(async (s) => {
      if (!s.code) return null;
      const f = post.files.find((x) => x.filename === s.code!.file);
      if (!f) return null;
      const code = f.code.split("\n").slice(s.code.from - 1, s.code.to).join("\n");
      return { html: await highlight(code, langOf(f.filename, f.language)), start: s.code.from };
    }),
  );
  const all = allPosts();
  // all is newest first: the previous (older) article comes after this one
  const at = all.findIndex((p) => p.slug === slug);
  const older = at >= 0 ? all[at + 1] : undefined;
  const newer = at > 0 ? all[at - 1] : undefined;
  const related = all
    .filter((p) => p.slug !== slug)
    .map((p) => ({ p, score: (p.article.category === meta.category ? 3 : 0) + p.article.tags.filter((x) => meta.tags.includes(x)).length }))
    .sort((x, y) => y.score - x.score)
    .slice(0, 3)
    .map((x) => toMeta(x.p));

  // structured data: the article (BlogPosting) and its place in the site (breadcrumb)
  const url = abs(lp(lang, `p/${slug}/`));
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: a.title,
      description: a.subtitle,
      url,
      mainEntityOfPage: url,
      inLanguage: lang,
      datePublished: post.date,
      dateModified: post.date,
      image: abs(lp(lang, `p/${slug}/og.png`)),
      keywords: meta.tags.join(", "),
      articleSection: CATEGORY_LABEL[meta.category][lang],
      timeRequired: `PT${meta.readingMinutes}M`,
      isAccessibleForFree: true,
      author: author(),
      publisher: publisher(),
      ...(post.githubUrl ? { isBasedOn: post.githubUrl } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Codice Chiaro", item: abs(lp(lang)) },
        { "@type": "ListItem", position: 2, name: tr.nav.articles, item: abs(lp(lang, `articles/`)) },
        { "@type": "ListItem", position: 3, name: a.title, item: url },
      ],
    },
  ];
  return (
    <article className="article" data-has-code={files.length > 0}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <ReadingBar sections={a.sections.map((s, i) => ({ id: `s-${i}`, title: s.heading }))} labels={{ toc: tr.toc, top: tr.top }} />
      <header className="article-head">
        <p className="article-meta">
          <span className="cat" data-cat={meta.category}>
            {CATEGORY_LABEL[meta.category][lang]}
          </span>
          <span>{LEVEL_LABEL[meta.level][lang]}</span>
          <time dateTime={post.date}>{fmtDate(post.date, lang)}</time>
          <span>
            {meta.readingMinutes} {tr.minutes}
          </span>
        </p>
        <h1>{a.title}</h1>
        <p className="subtitle">{a.subtitle}</p>
        {OWNER.name && (
          <p className="byline">
            {lang === "it" ? "a cura di" : "by"} <span translate="no">{OWNER.name}</span> ·{" "}
            <Link href={lp(lang, `legal/#l6`)}>{lang === "it" ? "scritto con l'aiuto dell'IA, rivisto e verificato dall'autore" : "written with AI assistance, reviewed and fact-checked by the author"}</Link>
          </p>
        )}
        <div className="tags">
          {meta.tags.map((x) => (
            <Link key={x} href={lp(lang, `articles/?t=${x}`)}>
              #{x}
            </Link>
          ))}
        </div>
      </header>

      <aside className="tldr">
        <h2>{tr.tldr}</h2>
        <ul>
          {a.tldr.map((x, i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: mdInline(x) }} />
          ))}
        </ul>
      </aside>

      <div className="article-body">
        <div className="article-text">
          {files.length > 0 && (
            <p className="code-notice mobile-only">
              {tr.codeNotice}{" "}
              <Link href={lp(lang, `legal/#l2`)}>{tr.codeNoticeLink} →</Link>
            </p>
          )}
          {a.sections.map((s, i) => (
            <section key={i} id={`s-${i}`} className="article-section" data-code={s.code ? "1" : undefined}>
              <h2>
                {s.heading}
                <a href={`#s-${i}`} className="anchor" aria-label={tr.sectionLink}>
                  #
                </a>
              </h2>
              <div className="prose" dangerouslySetInnerHTML={{ __html: mdToHtml(s.body) }} />
              {views.some((v) => v.section === i) ? (
                <figure className="stage-inline">
                  <SectionView view={views.find((v) => v.section === i)!} labels={tr.view} headingLevel="p" />
                </figure>
              ) : stage && stage.states.some((st) => st.section === i) && (
                <figure className="stage-inline">
                  <Diagram stage={stage} stateIndex={stage.states.findIndex((st) => st.section === i)} />
                  <figcaption>{stage.states.find((st) => st.section === i)?.caption}</figcaption>
                </figure>
              )}
              {figures.filter((f) => f.fig.section === i).map((f) => (
                <Figure key={f.n} fig={f.fig} index={f.n} labels={tr.fig} lang={lang} />
              ))}
              {snippets[i] && s.code && (
                <figure className="snippet">
                  <figcaption>
                    {s.code.file} · {s.code.from}–{s.code.to}
                  </figcaption>
                  <div style={{ counterReset: `ln ${snippets[i]!.start - 1}` }} dangerouslySetInnerHTML={{ __html: snippets[i]!.html }} />
                </figure>
              )}
            </section>
          ))}

          <section className="takeaways">
            <h2>{tr.takeaways}</h2>
            <ol>
              {a.takeaways.map((x, i) => (
                <li key={i} dangerouslySetInnerHTML={{ __html: mdInline(x) }} />
              ))}
            </ol>
          </section>

          {post.sources.length > 0 && (
            <section className="sources">
              <h2>{tr.sources}</h2>
              <ul>
                {post.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.title || s.url} ↗
                    </a>
                  </li>
                ))}
              </ul>
              {post.githubUrl && files.length > 0 && (
                <p>
                  <a className="btn" href={post.githubUrl} target="_blank" rel="noreferrer">
                    {tr.github} ↗
                  </a>
                </p>
              )}
            </section>
          )}
        </div>

        {(files.length > 0 || stage || views.length > 0) && (
          <div className="article-code">
            {files.length > 0 && (
              <p className="code-notice">
                {tr.codeNotice}{" "}
                <Link href={lp(lang, `legal/#l2`)}>{tr.codeNoticeLink} →</Link>
              </p>
            )}
            <StagePanel stage={stage} views={views} sections={a.sections.length} files={files} refs={refs} labels={{ diagram: tr.diagram, code: tr.code, copy: tr.copy, copied: tr.copied, lines: tr.lines, view: tr.view }} />
          </div>
        )}
      </div>

      <nav className="prevnext">
        {older ? (
          <Link href={lp(lang, `p/${older.slug}/`)} className="card pn prev">
            <span>← {tr.prevArticle}</span>
            <b>{older.article[lang].title}</b>
          </Link>
        ) : (
          <span />
        )}
        {newer ? (
          <Link href={lp(lang, `p/${newer.slug}/`)} className="card pn next">
            <span>{tr.nextArticle} →</span>
            <b>{newer.article[lang].title}</b>
          </Link>
        ) : (
          <span />
        )}
      </nav>

      {related.length > 0 && (
        <section className="block related">
          <h2 className="block-title">{tr.related}</h2>
          <div className="grid">
            {related.map((m) => (
              <ArticleCard key={m.slug} meta={m} lang={lang} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
