import { IntentLink as Link } from "@/components/IntentLink";
import type { Lang, PostMeta } from "@/lib/content";
import { CATEGORY_LABEL, fmtDate, t } from "@/lib/i18n";
import { lp } from "@/lib/site";

export function ArticleCard({ meta, lang }: { meta: PostMeta; lang: Lang }) {
  const tr = t(lang);
  return (
    <Link href={lp(lang, `p/${meta.slug}/`)} className="card article-card" data-cat={meta.category}>
      <span className="card-top meta">
        <span className="cat">{CATEGORY_LABEL[meta.category][lang]}</span>
        <span>{fmtDate(meta.date, lang)}</span>
      </span>
      <span className="card-title">{meta[lang].title}</span>
      <span className="card-excerpt">{meta[lang].excerpt}</span>
      <span className="card-foot">
        <span>
          {meta.minutes} {tr.minutes}
        </span>
        {meta.files.length > 0 && (
          <span className="files">
            {meta.files.length} {tr.files}
          </span>
        )}
      </span>
    </Link>
  );
}
