import type { Lang } from "./content";

export const T = {
  it: {
    tagline: "Dentro il circuito: AI, sicurezza e architetture software spiegate con codice vero.",
    latest: "Ultimi contenuti",
    tracks: { news: "AI e sicurezza", coding: "Coding e architetture" },
    read: "Entra nel circuito",
    back: "Torna alla scheda",
    keyPoints: "I punti chiave",
    code: "Il codice",
    files: "file",
    sources: "Fonti",
    github: "Vedi su GitHub",
    copy: "Copia",
    copied: "Copiato",
    originalPost: "Post originale",
    hint: "Clicca un chip per entrare",
    lang: "English",
    skip: "Vai al contenuto",
  },
  en: {
    tagline: "Inside the circuit: AI, security and software architecture explained with real code.",
    latest: "Latest posts",
    tracks: { news: "AI & security", coding: "Coding & architecture" },
    read: "Enter the circuit",
    back: "Back to the board",
    keyPoints: "Key points",
    code: "The code",
    files: "files",
    sources: "Sources",
    github: "View on GitHub",
    copy: "Copy",
    copied: "Copied",
    originalPost: "Original post",
    hint: "Click a chip to enter",
    lang: "Italiano",
    skip: "Skip to content",
  },
} as const;

export const t = (lang: Lang) => T[lang];

/** Set by the deploy workflow (https://github.com/<owner>/<repo>). */
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "";
export const fmtDate = (d: string, lang: Lang) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
