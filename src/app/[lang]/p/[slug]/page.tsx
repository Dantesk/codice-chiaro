import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { codeToHtml } from "shiki";
import { CodeViewer, type HighlightedFile } from "@/components/CodeViewer";
import { Decode } from "@/components/Decode";
import { Bold, RichText } from "@/components/RichText";
import { PostLink } from "@/components/Shell";
import { allPosts, getPost, isLang, LANGS } from "@/lib/content";
import { fmtDate, REPO_URL, t } from "@/lib/i18n";

export const dynamicParams = false;
export function generateStaticParams() {
  return LANGS.flatMap((lang) => allPosts().map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/p/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const p = getPost(slug);
  if (!p || !isLang(lang)) return {};
  return { title: p[lang].title, description: p[lang].excerpt, alternates: { languages: { it: `/it/p/${slug}/`, en: `/en/p/${slug}/` } } };
}

const SHIKI_LANG: Record<string, string> = { ts: "typescript", js: "javascript", py: "python", sh: "bash", yml: "yaml", md: "markdown" };

async function highlight(files: { filename: string; language: string; code: string }[]): Promise<HighlightedFile[]> {
  return Promise.all(
    files.map(async (f) => {
      const ext = f.filename.split(".").pop() ?? "";
      const lang = (f.language || SHIKI_LANG[ext] || ext || "text").toLowerCase();
      let html: string;
      try {
        html = await codeToHtml(f.code, { lang, theme: "github-dark-default" });
      } catch {
        html = await codeToHtml(f.code, { lang: "text", theme: "github-dark-default" });
      }
      return { filename: f.filename, language: lang, lines: f.code.split("\n").length, html, raw: f.code };
    }),
  );
}

export default async function PostPage({ params }: PageProps<"/[lang]/p/[slug]">) {
  const { lang, slug } = await params;
  const post = getPost(slug);
  if (!post || !isLang(lang)) notFound();
  const tr = t(lang);
  const c = post[lang];
  const files = (await highlight(post.files)).map((f, i) => ({ ...f, title: c.examples[i]?.title, description: c.examples[i]?.description }));
  // hook and closing slides repeat the title / call to action: key points are the slides in between
  const points = c.slides.filter((_, i) => !["hook", "cta"].includes((post.scenes[i] as { type?: string } | null)?.type ?? ""));
  const folderUrl = post.githubUrl ?? (REPO_URL && post.files.length ? `${REPO_URL}/tree/main/examples` : null);
  return (
    <article className="article">
      <div className="panel article-panel">
        <PostLink lang={lang} slug={null} className="back">
          ← {tr.back}
        </PostLink>
        <p className="post-meta" data-track={post.track}>
          {fmtDate(post.date, lang)} · {tr.tracks[post.track]}
          {post.series && ` · ◆ ${post.series}`}
        </p>
        <h1 className="article-title">
          <Decode text={c.title} />
        </h1>
        <p className="lead">{c.excerpt}</p>
        <div className="prose">
          <RichText text={c.text} />
        </div>

        {points.length > 0 && (
          <section>
            <h2 className="section-title">{tr.keyPoints}</h2>
            <ol className="key-points">
              {points.map((s, i) => (
                <li key={i}>
                  {s.kicker && <span className="kicker">{s.kicker}</span>}
                  <h3>
                    <Bold text={s.heading} />
                  </h3>
                  {s.body && <p>{s.body}</p>}
                  {s.items && s.items.length > 0 && (
                    <ul>
                      {s.items.map((it, j) => (
                        <li key={j}>
                          <b>{it.label}</b>
                          {it.detail && <> — {it.detail}</>}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {files.length > 0 && (
          <section>
            <h2 className="section-title">{tr.code}</h2>
            <CodeViewer files={files} labels={{ copy: tr.copy, copied: tr.copied, github: tr.github, files: tr.files }} repoFolderUrl={folderUrl} />
          </section>
        )}

        {post.sources.length > 0 && (
          <section>
            <h2 className="section-title">{tr.sources}</h2>
            <ul className="sources">
              {post.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.title || s.url} ↗
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {post.externalUrl && (
          <p className="original">
            <a href={post.externalUrl} target="_blank" rel="noreferrer">
              {tr.originalPost} ↗
            </a>
          </p>
        )}
      </div>
    </article>
  );
}
