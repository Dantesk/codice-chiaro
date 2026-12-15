import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";

/*
 * The three faces of the site, self-hosted at build time: Newsreader for titles and reading, IBM Plex Sans for
 * the interface, IBM Plex Mono for code. Shared by the root layout and the 404 page (it has its own root layout).
 */
const serif = Newsreader({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], axes: ["opsz"], variable: "--font-serif" });
const sans = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--font-mono" });

export const fontClasses = `${serif.variable} ${sans.variable} ${mono.variable}`;

/* the browser bars take the paper colour of the current theme */
export const THEME_COLOR = [
  { media: "(prefers-color-scheme: light)", color: "#f7f5f0" },
  { media: "(prefers-color-scheme: dark)", color: "#161615" },
];
