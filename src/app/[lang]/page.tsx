import { PostLink } from "@/components/Shell";
import { Decode } from "@/components/Decode";
import { allPosts, isLang } from "@/lib/content";
import { fmtDate, t } from "@/lib/i18n";
import { notFound } from "next/navigation";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const tr = t(lang);
  const posts = allPosts();
  return (
    <div className="home">
      <section className="panel home-panel">
        <p className="eyebrow">Codice Chiaro</p>
        <h1 className="hero">
          <Decode text={tr.tagline} duration={900} />
        </h1>
        <div className="legend">
          <span data-track="news">{tr.tracks.news}</span>
          <span data-track="coding">{tr.tracks.coding}</span>
        </div>
        <h2 className="section-title">{tr.latest}</h2>
        <ul className="post-list">
          {posts.map((p) => (
            <li key={p.slug}>
              <PostLink lang={lang} slug={p.slug} className="post-item">
                <span className="post-meta" data-track={p.track}>
                  {fmtDate(p.date, lang)} · {tr.tracks[p.track]}
                  {p.files.length > 0 && ` · ${p.files.length} ${tr.files}`}
                </span>
                <span className="post-title">{p[lang].title}</span>
                <span className="post-excerpt">{p[lang].excerpt}</span>
              </PostLink>
            </li>
          ))}
        </ul>
        <p className="hint">{tr.hint}</p>
      </section>
    </div>
  );
}
