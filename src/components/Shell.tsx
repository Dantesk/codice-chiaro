"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import type { Lang } from "@/lib/content";
import { REPO_URL, t } from "@/lib/i18n";
import { assemble, DURATION, morphText, nav, reducedMotion, rise, samplePieces, setPendingMorph, shatter, swallow, takePendingMorph, useNav, visibleTextNodes } from "@/lib/nav";
import { Hud } from "./journey/Hud";

// WebGL only in the browser
const Journey = dynamic(() => import("./journey/Journey").then((m) => m.Journey), { ssr: false });

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const PARTICLES = () => (innerWidth < 700 ? 900 : 2000);

export function Shell({ lang, children }: { lang: Lang; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const tr = t(lang);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const awaiting = useRef<string | null>(null);

  // language switch: the new page is in the DOM, its words morph out of the old ones
  useEffect(() => {
    const old = takePendingMorph();
    if (old) requestAnimationFrame(() => morphText(old));
  }, [pathname]);

  // the new page is in the DOM: it assembles out of the particles
  useEffect(() => {
    const s = nav.get();
    if (!awaiting.current || s.phase === "idle") return;
    awaiting.current = null;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const main = document.querySelector("main");
        if (main) main.dataset.fx = "";
        const target = samplePieces(PARTICLES());
        if (nav.get().mode === "short") rise(main);
        else assemble(main);
        nav.set({ phase: "assemble", since: performance.now(), target });
        timers.current.push(
          setTimeout(() => {
            nav.set({ phase: "idle", burst: null, target: null });
            if (main) main.dataset.fx = "";
          }, DURATION.assemble[nav.get().mode] + 450),
        );
      }),
    );
  }, [pathname]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    const arrive = (href: string) => {
      awaiting.current = href;
      router.push(href, { scroll: false });
      window.scrollTo({ top: 0 });
    };
    const go = (href: string) => {
      const s = nav.get();
      if (s.phase !== "idle") return;
      // the full journey inside the computer plays once per visit, when an article is opened;
      // every other navigation is the black hole / hyperspace jump
      const firstJourney = /\/p\//.test(href) && !sessionStorage.getItem("cc-journey");
      const mode = firstJourney ? "full" : "short";
      if (firstJourney) sessionStorage.setItem("cc-journey", "1");
      router.prefetch(href);
      const main = document.querySelector("main");
      const burst = samplePieces(PARTICLES());
      if (mode === "full") shatter(main);
      else swallow(main);
      nav.set({ phase: "break", mode, since: performance.now(), run: s.run + 1, href, burst, target: null });
      timers.current.push(
        setTimeout(() => nav.set({ phase: "journey", since: performance.now() }), DURATION.break[mode]),
        setTimeout(() => arrive(href), DURATION.break[mode] + DURATION.journey[mode]),
      );
    };
    // skip: jump straight to the destination
    const skip = () => {
      const s = nav.get();
      if ((s.phase !== "break" && s.phase !== "journey") || !s.href) return;
      clear();
      nav.set({ phase: "journey", mode: "short", since: performance.now() - DURATION.journey.short });
      arrive(s.href);
    };
    const onClick = (e: MouseEvent) => {
      if (nav.get().phase === "break" || nav.get().phase === "journey") {
        e.preventDefault();
        skip();
        return;
      }
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.origin !== location.origin) return;
      const path = a.pathname.startsWith(BASE) ? a.pathname.slice(BASE.length) || "/" : a.pathname;
      if (!/^\/(it|en)\//.test(path) || path === pathname || reducedMotion()) return;
      e.preventDefault();
      // changing language is not a journey: same page, the words turn into the other language
      if (a.hasAttribute("hreflang")) {
        setPendingMorph(visibleTextNodes().map((n) => n.nodeValue ?? ""));
        router.push(path + a.search, { scroll: false });
        return;
      }
      go(path + a.search);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") skip();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
      clear();
    };
  }, [router, pathname]);

  const other: Lang = lang === "it" ? "en" : "it";
  const otherHref = pathname.replace(/^\/(it|en)/, `/${other}`);
  const active = (p: string) => (pathname.startsWith(`/${lang}${p}`) ? "active" : "");

  return (
    <>
      <a href="#content" className="skip">
        {tr.skip}
      </a>
      <Journey />
      <header className="site-header">
        <Link href={`/${lang}/`} className="brand">
          <span className="brand-mark">{"</>"}</span> Codice Chiaro
        </Link>
        <nav className="site-nav">
          <Link href={`/${lang}/articles/`} className={active("/articles")}>
            {tr.nav.articles}
          </Link>
          <Link href={`/${lang}/code/`} className={active("/code")}>
            {tr.nav.code}
          </Link>
          {REPO_URL && (
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              GitHub ↗
            </a>
          )}
          <Link href={otherHref} hrefLang={other} className="lang">
            {other.toUpperCase()}
          </Link>
        </nav>
      </header>
      <main id="content">{children}</main>
      <Hud lang={lang} />
      <PhaseClass />
    </>
  );
}

/** Mirrors the phase on <html> for CSS (scroll lock, header fade). */
function PhaseClass() {
  const phase = useNav((s) => s.phase);
  useEffect(() => {
    document.documentElement.dataset.phase = phase;
  }, [phase]);
  return null;
}
