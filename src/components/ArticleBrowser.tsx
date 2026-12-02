"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { Category, Lang, Level, PostMeta } from "@/lib/content";
import { CATEGORY_LABEL, LEVEL_LABEL, t } from "@/lib/i18n";
import { ArticleCard } from "./ArticleCard";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** Archive with category, level and tag filters plus text search: stays usable with hundreds of articles. */
export function ArticleBrowser({ metas, lang }: { metas: PostMeta[]; lang: Lang }) {
  const tr = t(lang);
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState("");
  const cat = (params.get("c") as Category | null) ?? null;
  const level = (params.get("l") as Level | null) ?? null;
  const tag = params.get("t");
  const setParam = (k: string, v: string | null) => {
    const sp = new URLSearchParams(params.toString());
    if (v) sp.set(k, v);
    else sp.delete(k);
    router.replace(`?${sp.toString()}`, { scroll: false });
  };
  const cats = useMemo(() => [...new Set(metas.map((m) => m.category))], [metas]);
  const tags = useMemo(() => {
    const n = new Map<string, number>();
    metas.forEach((m) => m.tags.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1)));
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18);
  }, [metas]);
  const list = metas.filter((m) => {
    if (cat && m.category !== cat) return false;
    if (level && m.level !== level) return false;
    if (tag && !m.tags.includes(tag)) return false;
    if (q.trim()) {
      const hay = norm([m[lang].title, m[lang].excerpt, m.tags.join(" "), CATEGORY_LABEL[m.category][lang]].join(" "));
      return norm(q)
        .split(/\s+/)
        .every((w) => hay.includes(w));
    }
    return true;
  });
  return (
    <>
      <div className="filters" data-piece>
        <input className="search" placeholder={tr.search} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          <button className={!cat ? "on" : ""} onClick={() => setParam("c", null)}>
            {tr.all}
          </button>
          {cats.map((c) => (
            <button key={c} className={cat === c ? "on" : ""} data-cat={c} onClick={() => setParam("c", cat === c ? null : c)}>
              {CATEGORY_LABEL[c][lang]}
            </button>
          ))}
        </div>
        <div className="chips small">
          <span className="chips-label">{tr.level}</span>
          {(["beginner", "intermediate", "advanced"] as Level[]).map((l) => (
            <button key={l} className={level === l ? "on" : ""} onClick={() => setParam("l", level === l ? null : l)}>
              {LEVEL_LABEL[l][lang]}
            </button>
          ))}
          <span className="sep" />
          {tags.map(([x]) => (
            <button key={x} className={tag === x ? "on" : ""} onClick={() => setParam("t", tag === x ? null : x)}>
              #{x}
            </button>
          ))}
        </div>
      </div>
      <p className="count">
        {list.length} {tr.results}
      </p>
      {list.length ? (
        <div className="grid">
          {list.map((m) => (
            <ArticleCard key={m.slug} meta={m} lang={lang} />
          ))}
        </div>
      ) : (
        <p className="empty">{tr.noResults}</p>
      )}
    </>
  );
}
