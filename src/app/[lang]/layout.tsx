import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { allPosts, isLang, LANGS, toMeta } from "@/lib/content";
import { t } from "@/lib/i18n";
import "../globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const dynamicParams = false;
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return { title: { default: "Codice Chiaro", template: "%s · Codice Chiaro" }, description: t(lang).tagline, icons: { icon: `${base}/favicon.svg` } };
}

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const metas = allPosts().map(toMeta);
  return (
    <html lang={lang} className={`${inter.variable} ${mono.variable}`}>
      <body>
        <Shell lang={lang} metas={metas}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
