"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Category, Lang, Level, PostMeta } from "@/lib/content";
import { CATEGORY_LABEL, fmtDate, LEVEL_LABEL, t } from "@/lib/i18n";
import { ArticleCard } from "./ArticleCard";
import { lp } from "@/lib/site";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

type Sort = "new" | "old" | "short" | "long";
const LEVELS: Level[] = ["beginner", "intermediate", "advanced"];

/** Archive: filters on the side (search, categories with counts, level, tags), sorting, grid or list view. */
export function ArticleBrowser({ metas, lang }: { metas: PostMeta[]; lang: Lang }) {
  const tr = t(lang);
  const ui = UI[lang];
  const params = useSearchParams();
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [panel, setPanel] = useState(false);
  const cat = (params.get("c") as Category | null) ?? null;
  const level = (params.get("l") as Level | null) ?? null;
  const tag = params.get("t");
  const sort = ((params.get("s") as Sort | null) ?? "new") as Sort;

  const setParam = (k: string, v: string | null) => {
    const sp = new URLSearchParams(params.toString());
    if (v) sp.set(k, v);
    else sp.delete(k);
    router.replace(`?${sp.toString()}`, { scroll: false });
  };
  const clearAll = () => {
    setQ("");
    router.replace("?", { scroll: false });
  };

  // "/" jumps to the search box
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        search.current?.focus();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const matchesText = (m: PostMeta) => {
    if (!q.trim()) return true;
    const hay = norm([m[lang].title, m[lang].excerpt, m.tags.join(" "), CATEGORY_LABEL[m.category][lang]].join(" "));
    return norm(q)
      .split(/\s+/)
      .every((w) => hay.includes(w));
  };
  // counts follow the other active filters, so the numbers always mean "what you would get"
  const base = metas.filter((m) => matchesText(m) && (!level || m.level === level) && (!tag || m.tags.includes(tag)));
  const catCounts = useMemo(() => {
    const n = new Map<Category, number>();
    base.forEach((m) => n.set(m.category, (n.get(m.category) ?? 0) + 1));
    return n;
  }, [base]);
  const allCats = useMemo(() => [...new Set(metas.map((m) => m.category))], [metas]);
  const tags = useMemo(() => {
    const n = new Map<string, number>();
    metas.forEach((m) => m.tags.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1)));
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  }, [metas]);

  const list = base
    .filter((m) => !cat || m.category === cat)
    .sort((a, b) => (sort === "old" ? a.date.localeCompare(b.date) : sort === "short" ? a.minutes - b.minutes : sort === "long" ? b.minutes - a.minutes : b.date.localeCompare(a.date)));

  const active = [
    ...(q.trim() ? [{ k: "q", label: `“${q.trim()}”`, clear: () => setQ("") }] : []),
    ...(cat ? [{ k: "c", label: CATEGORY_LABEL[cat][lang], clear: () => setParam("c", null) }] : []),
    ...(level ? [{ k: "l", label: LEVEL_LABEL[level][lang], clear: () => setParam("l", null) }] : []),
    ...(tag ? [{ k: "t", label: `#${tag}`, clear: () => setParam("t", null) }] : []),
  ];

  return (
    <div className="archive">
      <button className="archive-toggle" onClick={() => setPanel(!panel)} aria-expanded={panel}>
        ☰ {ui.filters}
        {active.length > 0 && <span className="badge">{active.length}</span>}
      </button>

      <aside className="archive-side" data-open={panel}>
        <div className="search-box">
          <input ref={search} className="search" placeholder={tr.search} value={q} onChange={(e) => setQ(e.target.value)} />
          <kbd>/</kbd>
        </div>

        <div className="side-group">
          <p className="side-title">{ui.categories}</p>
          <button className={`side-item ${!cat ? "on" : ""}`} onClick={() => setParam("c", null)}>
            <span>{tr.all}</span>
            <span className="n">{base.length}</span>
          </button>
          {allCats.map((c) => (
            <button key={c} className={`side-item ${cat === c ? "on" : ""}`} data-cat={c} disabled={!catCounts.get(c) && cat !== c} onClick={() => setParam("c", cat === c ? null : c)}>
              <span>{CATEGORY_LABEL[c][lang]}</span>
              <span className="n">{catCounts.get(c) ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="side-group">
          <p className="side-title">{tr.level}</p>
          <div className="seg">
            {LEVELS.map((l) => (
              <button key={l} className={level === l ? "on" : ""} onClick={() => setParam("l", level === l ? null : l)}>
                {LEVEL_LABEL[l][lang]}
              </button>
            ))}
          </div>
        </div>

        <div className="side-group">
          <p className="side-title">Tag</p>
          <div className="tag-cloud">
            {tags.map(([x, n]) => (
              <button key={x} className={tag === x ? "on" : ""} onClick={() => setParam("t", tag === x ? null : x)}>
                #{x} <span>{n}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      <section className="archive-main">
        <div className="toolbar">
          <span className="count">
            {list.length} {tr.results}
          </span>
          <div className="active">
            {active.map((a) => (
              <button key={a.k} onClick={a.clear}>
                {a.label} <span aria-hidden>✕</span>
                <span className="sr-only">, {ui.remove.toLowerCase()}</span>
              </button>
            ))}
            {active.length > 1 && (
              <button className="clear" onClick={clearAll}>
                {ui.clear}
              </button>
            )}
          </div>
          <select className="sort" value={sort} onChange={(e) => setParam("s", e.target.value === "new" ? null : e.target.value)} aria-label={ui.sort}>
            <option value="new">{ui.newest}</option>
            <option value="old">{ui.oldest}</option>
            <option value="short">{ui.shortest}</option>
            <option value="long">{ui.longest}</option>
          </select>
          <div className="view">
            <button className={view === "grid" ? "on" : ""} onClick={() => setView("grid")} aria-label={ui.grid}>
              ▦
            </button>
            <button className={view === "list" ? "on" : ""} onClick={() => setView("list")} aria-label={ui.list}>
              ☰
            </button>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="empty">
            <p>{tr.noResults}</p>
            <button className="btn" onClick={clearAll}>
              {ui.clear}
            </button>
          </div>
        ) : view === "grid" ? (
          <div className="grid">
            {list.map((m) => (
              <ArticleCard key={m.slug} meta={m} lang={lang} />
            ))}
          </div>
        ) : (
          <ul className="rows">
            {list.map((m) => (
              <li key={m.slug}>
                <Link href={lp(lang, `p/${m.slug}/`)} className="row" data-cat={m.category}>
                  <span className="row-meta">
                    <span className="cat">{CATEGORY_LABEL[m.category][lang]}</span>
                    <span>{fmtDate(m.date, lang)}</span>
                    <span>
                      {m.minutes} {tr.minutes}
                    </span>
                  </span>
                  <span className="row-title">{m[lang].title}</span>
                  <span className="row-excerpt">{m[lang].excerpt}</span>
                  {m.files.length > 0 && (
                    <span className="row-files">
                      {m.files.map((f) => f.name.split("/").pop()).join(" · ")}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const UI = {
  it: { filters: "Filtri", categories: "Categorie", remove: "Rimuovi filtro", clear: "Azzera filtri", sort: "Ordina", newest: "Più recenti", oldest: "Meno recenti", shortest: "Lettura più breve", longest: "Lettura più lunga", grid: "Griglia", list: "Lista" },
  en: { filters: "Filters", categories: "Categories", remove: "Remove filter", clear: "Clear filters", sort: "Sort", newest: "Newest", oldest: "Oldest", shortest: "Shortest read", longest: "Longest read", grid: "Grid", list: "List" },
};
