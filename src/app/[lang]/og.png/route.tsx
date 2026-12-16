import { isLang, LANGS } from "@/lib/content";
import { t } from "@/lib/i18n";
import { ogCard } from "@/lib/og-card";

/* og.png: the share preview of the site (home page and pages without their own image). */

export const dynamic = "force-static";

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function GET(_req: Request, { params }: RouteContext<"/[lang]/og.png">) {
  const { lang } = await params;
  const tr = t(isLang(lang) ? lang : "it");
  return ogCard({ kicker: tr.ogKicker, title: tr.heroTitle, meta: [tr.ogMeta] });
}
