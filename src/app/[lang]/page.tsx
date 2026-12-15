import { IntentLink as Link } from "@/components/IntentLink";
import { notFound } from "next/navigation";
import { allPosts, CATEGORIES, isLang, toMeta } from "@/lib/content";
import { CATEGORY_LABEL, fmtDate, t } from "@/lib/i18n";
import { jsonLd, pageMeta, publisher } from "@/lib/seo";
import { abs, lp } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const m = pageMeta(lang, "", t(lang).homeTitle, t(lang).heroText);
  return { ...m, title: { absolute: t(lang).homeTitle } };
}

/* files worth showing as "the code of an article": no readme, manifests or compose files */
const isCodeFile = (name: string) => !/readme|package\.json|compose/i.test(name);

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const tr = t(lang);
  const metas = allPosts().map(toMeta);
  const [lead, ...rest] = metas;
  const counts = CATEGORIES.map((c) => ({ c, n: metas.filter((m) => m.category === c).length })).filter((x) => x.n > 0);
  const files = rest.flatMap((m) => m.files.filter((f) => isCodeFile(f.name)).slice(0, 1).map((f) => ({ ...f, m })));
  // structured data: the site and its publisher, with the search over the articles archive
  const site = { "@context": "https://schema.org", "@type": "WebSite", name: "Codice Chiaro", url: abs(lp(lang)), inLanguage: lang, description: tr.heroText, publisher: publisher() };
  return (
    <div className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(site) }} />
      <section className="intro">
        <h1>{tr.heroTitle}</h1>
        <p className="intro-text">{tr.heroText}</p>
      </section>

      {lead && (
        <section className="lead" aria-labelledby="lead-title">
          <div>
            <p className="meta">
              <span className="cat">{CATEGORY_LABEL[lead.category][lang]}</span>
              <time dateTime={lead.date}>{fmtDate(lead.date, lang)}</time>
              <span>
                {lead.minutes} {tr.minutes}
              </span>
            </p>
            <h2 id="lead-title">
              <Link href={lp(lang, `p/${lead.slug}/`)}>{lead[lang].title}</Link>
            </h2>
            <p className="lead-sub">{lead[lang].excerpt}</p>
          </div>
          {lead.files.length > 0 && (
            <aside className="lead-side">
              <p>{tr.leadCode}</p>
              <ul>
                {lead.files.filter((f) => isCodeFile(f.name)).slice(0, 4).map((f) => (
                  <li key={f.name}>{f.name}</li>
                ))}
              </ul>
              <Link href={lp(lang, `p/${lead.slug}/`)} className="more">
                {tr.readArticle} →
              </Link>
            </aside>
          )}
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
          <ol className="index">
            {rest.slice(0, 6).map((m) => (
              <li key={m.slug}>
                <time dateTime={m.date}>{fmtDate(m.date, lang)}</time>
                <div>
                  <h3 className="index-title">
                    <Link href={lp(lang, `p/${m.slug}/`)}>{m[lang].title}</Link>
                  </h3>
                  <p className="index-excerpt">{m[lang].excerpt}</p>
                  <p className="meta">
                    <span className="cat">{CATEGORY_LABEL[m.category][lang]}</span>
                    <span>
                      {m.minutes} {tr.minutes}
                    </span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="home-cols">
        <section className="block">
          <h2 className="block-title">{tr.topics}</h2>
          <ul className="topic-list">
            {counts.map(({ c, n }) => (
              <li key={c}>
                <Link href={lp(lang, `articles/?c=${c}`)}>
                  <span className="topic-name">{CATEGORY_LABEL[c][lang]}</span>
                  <span className="topic-n">{n}</span>
                  <span className="topic-hint">{CATEGORY_LABEL[c].hint[lang]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {files.length > 0 && (
          <section className="block">
            <h2 className="block-title">{tr.fromCode}</h2>
            <ul className="file-list">
              {files.slice(0, 6).map((f) => (
                <li key={`${f.m.slug}-${f.name}`}>
                  <Link href={lp(lang, `p/${f.m.slug}/`)}>
                    <span className="code-file">{f.name}</span>
                    <span className="code-from">{f.m[lang].title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
