import type { ReactNode } from "react";
import LangLayout, { generateMetadata as langMetadata } from "../[lang]/layout";

/*
 * Italian is the main version of the site and has no language prefix ("/", "/p/slug/").
 * These routes reuse the [lang] pages with lang = "it"; English stays under /en/.
 */
const it = { params: Promise.resolve({ lang: "it" }) } as never;

export { viewport } from "../[lang]/layout";
export const generateMetadata = () => langMetadata(it);

export default function ItalianLayout({ children }: { children: ReactNode }) {
  return LangLayout({ ...(it as object), children } as never);
}
