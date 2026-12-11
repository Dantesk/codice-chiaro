/*
 * Who runs the site: name shown in the article byline, the structured data and the legal page.
 * The contact email comes from NEXT_PUBLIC_CONTACT_EMAIL (deploy workflow), if set.
 */
export const OWNER = {
  name: "Paolo Lagalante",
  /** Partita IVA: required on the home page of a VAT holder's site (art. 35 DPR 633/1972); shown in the footer of every page. */
  vat: "08703590722",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
};

/** Last update of the legal texts (change it when they change). */
export const LEGAL_UPDATED = "2026-12-11";

/*
 * Public address of the site, for sitemap, canonical links and share previews.
 * The deploy workflow sets NEXT_PUBLIC_SITE_URL (e.g. https://<user>.github.io/codice-chiaro); locally it is the preview server.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200").replace(/\/+$/, "");

/** Absolute URL of a path of the site ("/p/slug/", "/en/p/slug/"). */
export const abs = (path: string) => `${SITE_URL}${path}`;

/** Site path of a page in a language: Italian is the main version, without prefix ("/p/slug/"); English lives under /en/ ("/en/p/slug/"). */
export const lp = (lang: "it" | "en", path = "") => (lang === "it" ? `/${path}` : `/en/${path}`);
