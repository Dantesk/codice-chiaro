"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { Lang } from "@/lib/content";
import { EXAMPLES_URL, t } from "@/lib/i18n";
import { OWNER, lp } from "@/lib/site";
import { ThemeToggle } from "./ThemeToggle";
import { morphText, reducedMotion, setPendingMorph, takePendingMorph, visibleTextNodes } from "@/lib/morph";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function Shell({ lang, children }: { lang: Lang; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const tr = t(lang);

  // one root layout serves both languages: keep the document language in step with the page
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // language switch: the new page is in the DOM, its words morph out of the old ones
  useEffect(() => {
    const old = takePendingMorph();
    if (old) requestAnimationFrame(() => morphText(old));
  }, [pathname]);

  // the language link keeps the scroll position and morphs the words instead of jumping to the top
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a[hreflang]") as HTMLAnchorElement | null;
      if (!a || a.origin !== location.origin || reducedMotion()) return;
      const path = a.pathname.startsWith(BASE) ? a.pathname.slice(BASE.length) || "/" : a.pathname;
      e.preventDefault();
      setPendingMorph(visibleTextNodes().map((n) => n.nodeValue ?? ""));
      router.push(path + a.search, { scroll: false });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  const other: Lang = lang === "it" ? "en" : "it";
  // Italian pages have no prefix, English ones live under /en/
  const bare = lang === "en" ? pathname.replace(/^\/en(?=\/|$)/, "") || "/" : pathname;
  const otherHref = lp(other, bare.replace(/^\//, ""));
  const active = (p: string) => (bare.startsWith(p) ? "active" : "");

  return (
    <>
      <a href="#content" className="skip">
        {tr.skip}
      </a>
      <header className="site-header">
        <Link href={lp(lang)} className="brand" translate="no">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${BASE}/logo-64.png`} alt="" width={28} height={28} className="brand-logo" />
          Codice Chiaro
        </Link>
        <nav className="site-nav">
          <Link href={lp(lang, `articles/`)} className={active("/articles")}>
            {tr.nav.articles}
          </Link>
          <Link href={lp(lang, `code/`)} className={active("/code")}>
            {tr.nav.code}
          </Link>
          {EXAMPLES_URL && (
            <a href={EXAMPLES_URL} target="_blank" rel="noreferrer">
              GitHub ↗
            </a>
          )}
          <Link href={otherHref} hrefLang={other} className="lang">
            {other.toUpperCase()}
          </Link>
          <ThemeToggle label={tr.darkTheme} />
        </nav>
      </header>
      <main id="content">{children}</main>
      <footer className="site-footer">
        <span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${BASE}/logo-64.png`} alt="" width={20} height={20} className="foot-logo" /> Codice Chiaro · {tr.footer}
          <span className="foot-owner" translate="no">
            {OWNER.name} · {lang === "it" ? `P. IVA ${OWNER.vat}` : `VAT IT${OWNER.vat}`}
          </span>
        </span>
        <nav>
          <Link href={lp(lang, `legal/`)}>{tr.legal}</Link>
          <Link href={lp(lang, `legal/#l3`)}>{tr.privacy}</Link>
          {EXAMPLES_URL && (
            <a href={EXAMPLES_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
          )}
        </nav>
      </footer>
    </>
  );
}
