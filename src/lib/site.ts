/*
 * Who runs the site: name shown in the article byline, the structured data and the legal page.
 * The contact email comes from NEXT_PUBLIC_CONTACT_EMAIL (deploy workflow), if set.
 */
export const OWNER = {
  name: "Paolo Lagalante",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
};

/** Last update of the legal texts (change it when they change). */
export const LEGAL_UPDATED = "2026-12-02";

/*
 * Public address of the site, for sitemap, canonical links and share previews.
 * The deploy workflow sets NEXT_PUBLIC_SITE_URL (e.g. https://<user>.github.io/codice-chiaro); locally it is the preview server.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200").replace(/\/+$/, "");

/** Absolute URL of a path of the site ("/it/p/slug/"). */
export const abs = (path: string) => `${SITE_URL}${path}`;
