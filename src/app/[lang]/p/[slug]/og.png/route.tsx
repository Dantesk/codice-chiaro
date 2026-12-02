import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { allPosts, getPost, isLang, LANGS } from "@/lib/content";
import { CATEGORY_LABEL, LEVEL_LABEL } from "@/lib/i18n";

/* og.png: the share preview of an article (LinkedIn, X, chats): title, category and level on the site's dark card. */

const size = { width: 1200, height: 630 };
export const dynamic = "force-static";

export function generateStaticParams() {
  return LANGS.flatMap((lang) => allPosts().map((p) => ({ lang, slug: p.slug })));
}

// Inter (SIL Open Font License, assets/fonts/Inter-LICENSE.txt), the same typeface as the site
const font = (w: number) => readFile(join(process.cwd(), `assets/fonts/inter-latin-${w}-normal.woff`));
const fonts = Promise.all([400, 700, 800].map(async (w) => ({ name: "Inter", data: await font(w), weight: w as 400 | 700 | 800, style: "normal" as const })));

const logo = readFile(join(process.cwd(), "public/logo-128.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);

export async function GET(_req: Request, { params }: RouteContext<"/[lang]/p/[slug]/og.png">) {
  const { lang, slug } = await params;
  const p = getPost(slug);
  const l = isLang(lang) ? lang : "it";
  const a = p?.article;
  const title = a?.[l].title ?? "Codice Chiaro";
  const chips = a ? [CATEGORY_LABEL[a.category]?.[l] ?? a.category, LEVEL_LABEL[a.level]?.[l] ?? a.level, `${a.readingMinutes} min`] : [];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 28, background: "#05060d", fontFamily: "Inter" }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
            borderRadius: 30,
            border: "2px solid rgba(255,255,255,0.14)",
            background: "radial-gradient(900px 500px at 85% 0%, rgba(109,93,252,0.35), transparent 70%), radial-gradient(700px 400px at 0% 100%, rgba(34,211,238,0.16), transparent 70%), #0a0c18",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", gap: 9, marginRight: 14 }}>
              {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
                <div key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />
              ))}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by ImageResponse, not by the browser */}
            <img src={await logo} width={56} height={56} alt="" style={{ borderRadius: 28 }} />
            <div style={{ fontSize: 32, fontWeight: 700, color: "#fff" }}>Codice Chiaro</div>
          </div>
          <div style={{ display: "flex", fontSize: title.length > 70 ? 54 : 64, fontWeight: 800, lineHeight: 1.12, color: "#fff", letterSpacing: -1 }}>{title}</div>
          <div style={{ display: "flex", gap: 14 }}>
            {chips.map((c, i) => (
              <div key={i} style={{ display: "flex", padding: "10px 20px", borderRadius: 999, fontSize: 24, color: i ? "#cbd5e1" : "#22d3ee", border: `2px solid ${i ? "rgba(160,170,255,0.3)" : "rgba(34,211,238,0.6)"}` }}>
                {c}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await fonts },
  );
}
