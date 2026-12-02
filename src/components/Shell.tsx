"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { Lang, PostMeta } from "@/lib/content";
import { REPO_URL, t } from "@/lib/i18n";
import { DURATION, nav, reducedMotion, sampleText, useNav } from "@/lib/nav";

// WebGL only in the browser
const World = dynamic(() => import("./world/World").then((m) => m.World), { ssr: false });

const slugFrom = (path: string) => path.match(/^\/(?:it|en)\/p\/([^/]+)/)?.[1] ?? null;
export const hrefFor = (lang: Lang, slug: string | null) => (slug ? `/${lang}/p/${slug}/` : `/${lang}/`);

/** Starts the "page → current → chip" transition (or a plain navigation with reduced motion). */
export function navigate(slug: string | null) {
  window.dispatchEvent(new CustomEvent("cc:navigate", { detail: { slug } }));
}

export function Shell({ lang, metas, children }: { lang: Lang; metas: PostMeta[]; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const phase = useNav((s) => s.phase);
  const tr = t(lang);

  // browser back/forward or first load: the board follows the URL (no animation)
  useEffect(() => {
    if (nav.get().phase === "idle") nav.set({ current: slugFrom(pathname) });
  }, [pathname]);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const onNavigate = (e: Event) => {
      const slug = (e as CustomEvent<{ slug: string | null }>).detail.slug;
      const s = nav.get();
      if (s.phase !== "idle" || slug === s.current) return;
      const href = hrefFor(lang, slug);
      if (reducedMotion()) {
        router.push(href);
        return;
      }
      router.prefetch(href);
      const now = performance.now();
      nav.set({ phase: "dissolve", since: now, run: s.run + 1, target: slug, from: s.current, hover: null, href, burst: sampleText(document.querySelector("main")) });
      timers.push(
        setTimeout(() => nav.set({ phase: "travel", since: performance.now() }), DURATION.dissolve),
        setTimeout(() => {
          router.push(href, { scroll: false });
          window.scrollTo({ top: 0 });
          nav.set({ phase: "open", since: performance.now() });
        }, DURATION.dissolve + DURATION.travel),
        setTimeout(() => nav.set({ phase: "idle", current: slug, target: null, from: null, burst: null }), DURATION.dissolve + DURATION.travel + DURATION.open),
      );
    };
    window.addEventListener("cc:navigate", onNavigate);
    return () => {
      window.removeEventListener("cc:navigate", onNavigate);
      timers.forEach(clearTimeout);
    };
  }, [lang, router]);

  const other: Lang = lang === "it" ? "en" : "it";
  const otherHref = pathname.replace(/^\/(it|en)/, `/${other}`);

  return (
    <>
      <a href="#content" className="skip">
        {tr.skip}
      </a>
      <World metas={metas} lang={lang} />
      <header className="site-header">
        <Link
          href={hrefFor(lang, null)}
          className="brand"
          onClick={(e) => {
            if (slugFrom(pathname)) {
              e.preventDefault();
              navigate(null);
            }
          }}
        >
          <span className="brand-mark">{"</>"}</span> Codice Chiaro
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {REPO_URL && (
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="nav-link">
              GitHub ↗
            </a>
          )}
          <Link href={otherHref} className="nav-link" hrefLang={other}>
            {tr.lang}
          </Link>
        </nav>
      </header>
      <main id="content" data-phase={phase}>
        {children}
      </main>
    </>
  );
}

/** Link to a post that triggers the circuit transition. Plain <a> for accessibility and crawlers. */
export function PostLink({ lang, slug, className, children }: { lang: Lang; slug: string | null; className?: string; children: ReactNode }) {
  return (
    <Link
      href={hrefFor(lang, slug)}
      className={className}
      onMouseEnter={() => nav.get().current === null && slug && nav.set({ hover: slug })}
      onMouseLeave={() => nav.get().hover === slug && nav.set({ hover: null })}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        navigate(slug);
      }}
    >
      {children}
    </Link>
  );
}
