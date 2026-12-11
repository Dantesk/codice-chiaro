import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { LegacyItRedirect } from "@/components/LegacyItRedirect";
import type { ReactNode } from "react";
import { isLang, LANGS, type Lang } from "@/lib/content";
import { t } from "@/lib/i18n";
import { abs, SITE_URL } from "@/lib/site";

export const dynamicParams = false;
// English pages live under /en/; Italian ones at the root (app/(it)). /it/... only redirects there
// (in the build the redirect pages are rewritten by scripts/legacy-it-redirects.mjs, with a canonical link)
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: "Codice Chiaro", template: "%s · Codice Chiaro" },
    description: t(lang).heroText,
    icons: { icon: `${base}/favicon.png`, apple: `${base}/logo-180.png` },
    openGraph: { siteName: "Codice Chiaro", locale: lang === "it" ? "it_IT" : "en_US", type: "website", images: [{ url: abs("/logo-512.png"), width: 512, height: 512 }] },
    twitter: { card: "summary" },
  };
}

/** The page frame of a language: also used by the Italian routes at the root (app/(it)/layout.tsx). */
export function SiteLayout({ lang, children }: { lang: Lang; children: ReactNode }) {
  // display: contents: the wrapper only carries the language, it does not affect the layout
  return (
    <div lang={lang} style={{ display: "contents" }}>
      <Shell lang={lang}>{children}</Shell>
    </div>
  );
}

/** /en/... renders the English site; /it/... is an old address and only redirects to the root. */
export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  if (lang === "it") return <LegacyItRedirect />;
  return <SiteLayout lang={lang}>{children}</SiteLayout>;
}
