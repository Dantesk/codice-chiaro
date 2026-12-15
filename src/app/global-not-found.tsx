import type { Metadata, Viewport } from "next";
import { fontClasses, THEME_COLOR } from "@/lib/fonts";
import "./globals.css";

/*
 * The 404 page for any unknown URL. The language is not known here, so it speaks both.
 * It has its own root layout: links are plain <a> (full page load). A client-side navigation can't swap root
 * layouts on the static export: the URL changed but the 404 stayed on screen.
 */

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const viewport: Viewport = { themeColor: THEME_COLOR };

export const metadata: Metadata = {
  title: "404 · Codice Chiaro",
  icons: { icon: `${BASE}/favicon.png` },
};

export default function GlobalNotFound() {
  return (
    <html lang="it" className={fontClasses}>
      <body>
        <header className="site-header">
          <a href={`${BASE}/`} className="brand" translate="no">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${BASE}/logo-64.png`} alt="" width={28} height={28} className="brand-logo" />
            Codice Chiaro
          </a>
        </header>
        <main id="content">
          <div className="page nf">
            <p className="nf-code">Errore 404</p>
            <h1>Questa pagina non esiste.</h1>
            <p className="nf-text">
              Forse il link è vecchio o c&apos;è un errore di battitura. Gli articoli sono tutti nell&apos;archivio.
            </p>
            <p className="nf-en" lang="en">
              This page does not exist. The link may be old or mistyped: every article is in the archive.
            </p>
            <pre className="nf-term" aria-hidden>
              <span className="p">$</span> cat {"<pagina>"}
              {"\n"}
              <span className="e">cat: No such file or directory</span>
            </pre>
            <div className="nf-links">
              <a href={`${BASE}/articles/`} className="btn primary">
                Vai agli articoli
              </a>
              <a href={`${BASE}/en/articles/`} className="btn" lang="en">
                Browse articles (EN)
              </a>
              <a href={`${BASE}/`} className="btn">
                Home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
