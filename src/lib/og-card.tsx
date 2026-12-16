import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_URL } from "@/lib/site";

/*
 * Share preview (LinkedIn, X, chats), 1200×630, in the site's journal style: paper, ink, the green accent,
 * Newsreader for the title and IBM Plex for the rest. Used by the home page and by every article.
 * Fonts: SIL Open Font License (assets/fonts/*-LICENSE.txt); woff, because the renderer does not read woff2.
 */

export const OG_SIZE = { width: 1200, height: 630 };

const INK = "#1a1916";
const MUTED = "#5c5952";
const RULE = "#c4bdae";
const ACCENT = "#0d6646";
const PAPER = "#f7f5f0";

const file = (name: string) => readFile(join(process.cwd(), "assets/fonts", name));
const fonts = Promise.all([
  file("newsreader-latin-500-normal.woff").then((data) => ({ name: "Newsreader", data, weight: 500 as const })),
  file("newsreader-latin-ext-500-normal.woff").then((data) => ({ name: "Newsreader", data, weight: 500 as const })),
  file("ibm-plex-sans-latin-400-normal.woff").then((data) => ({ name: "Plex Sans", data, weight: 400 as const })),
  file("ibm-plex-sans-latin-600-normal.woff").then((data) => ({ name: "Plex Sans", data, weight: 600 as const })),
  file("ibm-plex-mono-latin-500-normal.woff").then((data) => ({ name: "Plex Mono", data, weight: 500 as const })),
]).then((list) => list.map((f) => ({ ...f, style: "normal" as const })));

const logo = readFile(join(process.cwd(), "public/logo-128.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);

/** The site address without the protocol, as printed on the card. */
const host = SITE_URL.replace(/^https?:\/\//, "");

/** Title size: smaller for long titles, so they stay within three lines. */
export const titleSize = (title: string) => (title.length > 90 ? 50 : title.length > 60 ? 58 : 68);

export async function ogCard({ kicker, title, meta }: { kicker: string; title: string; meta: string[] }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "64px 80px 56px", background: PAPER, color: INK, fontFamily: "Plex Sans" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 22, borderBottom: `3px solid ${INK}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by ImageResponse, not by the browser */}
            <img src={await logo} width={44} height={44} alt="" style={{ borderRadius: 22 }} />
            <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: -0.3 }}>Codice Chiaro</div>
          </div>
          <div style={{ display: "flex", fontFamily: "Plex Mono", fontSize: 20, color: ACCENT, textTransform: "uppercase", letterSpacing: 1.5 }}>{kicker}</div>
        </div>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Newsreader", fontWeight: 500, fontSize: titleSize(title), lineHeight: 1.1, letterSpacing: -1 }}>{title}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 20, borderTop: `1px solid ${RULE}`, fontFamily: "Plex Mono", fontSize: 21, color: MUTED }}>
          <div style={{ display: "flex" }}>{meta.join("  ·  ")}</div>
          <div style={{ display: "flex" }}>{host}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts },
  );
}
