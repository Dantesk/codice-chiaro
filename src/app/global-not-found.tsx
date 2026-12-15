import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { IntentLink as Link } from "@/components/IntentLink";
import { Backdrop } from "@/components/Backdrop";
import "./globals.css";

/* The 404 page for any unknown URL. The language is not known here, so it speaks both. */

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

/* viewport-fit=cover: the window frame follows the safe areas (see .window-frame); the browser bars use the page color */
export const viewport: Viewport = { themeColor: "#07080f", viewportFit: "cover" };

export const metadata: Metadata = {
  title: "404 · Codice Chiaro",
  icons: { icon: `${BASE}/favicon.png` },
};

export default function GlobalNotFound() {
  return (
    <html lang="it" className={`${inter.variable} ${mono.variable}`}>
      <body>
        <Backdrop />
        <div className="edge edge-top" aria-hidden />
        <div className="edge edge-bottom" aria-hidden />
        <div className="window-frame" aria-hidden>
          <i />
          <i />
          <i />
        </div>
        <header className="site-header">
          <div className="titlebar">
            <Link href="/" className="brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${BASE}/logo-128.png`}
                alt=""
                width={34}
                height={34}
                className="brand-logo"
              />
              Codice Chiaro
            </Link>
          </div>
        </header>
        <main id="content">
          <div className="page nf">
            <p className="kicker">404 · not found</p>
            <pre className="nf-term" aria-hidden>
              <span className="p">$</span> cat {"<pagina>"}
              {"\n"}
              <span className="e">cat: No such file or directory</span>
              {"\n"}
              <span className="p">$</span> <span className="cursor" />
            </pre>
            <h1>Questa pagina non esiste.</h1>
            <p className="hero-text">
              Forse il link è vecchio o c&apos;è un errore di battitura. Gli
              articoli sono tutti nell&apos;archivio.
            </p>
            <p className="nf-en">
              This page does not exist. The link may be old or mistyped: every
              article is in the archive.
            </p>
            <div className="hero-cta">
              <Link href="/articles/" className="btn primary">
                Vai agli articoli →
              </Link>
              <Link href="/en/articles/" className="btn">
                Browse articles (EN)
              </Link>
              <Link href="/" className="btn">
                Home
              </Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
