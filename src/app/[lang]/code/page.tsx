import { pageMeta } from "@/lib/seo";
import { IntentLink as Link } from "@/components/IntentLink";
import { notFound } from "next/navigation";
import { allPosts, isLang } from "@/lib/content";
import { CATEGORY_LABEL, t } from "@/lib/i18n";
import { langOf } from "@/lib/highlight";
import { lp } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/code">) {
  const { lang } = await params;
  return isLang(lang) ? pageMeta(lang, "code/", t(lang).codeTitle) : {};
}

export default async function Code({ params }: PageProps<"/[lang]/code">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const tr = t(lang);
  const posts = allPosts().filter((p) => p.files.length);
  return (
    <div className="page">
      <h1 className="page-title">
        {tr.codeTitle}
      </h1>
      <p className="page-text">
        {tr.codeText}
      </p>
      <p className="code-notice wide">
        {tr.codeNotice}{" "}
        <Link href={lp(lang, `legal/#l2`)}>{tr.codeNoticeLink} →</Link>
      </p>
      <div className="projects">
        {posts.map((p) => {
          const langs = [...new Set(p.files.map((f) => langOf(f.filename, f.language)))].filter((l) => !["markdown", "json", "yaml", "text"].includes(l));
          return (
            <Link key={p.slug} href={lp(lang, `p/${p.slug}/`)} className="card project" data-cat={p.article.category}>
              <span className="cat">{CATEGORY_LABEL[p.article.category][lang]}</span>
              <span className="card-title">{p.article[lang].title}</span>
              <span className="tree">
                {p.files.map((f) => (
                  <span key={f.filename}>{f.filename}</span>
                ))}
              </span>
              <span className="card-foot">
                {langs.map((l) => (
                  <span key={l} className="lang-tag">
                    {l}
                  </span>
                ))}
                <span>
                  {p.files.length} {tr.files}
                </span>
                <span className="go">{tr.readArticle} →</span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
