import type { Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

/* viewport-fit=cover: the window frame follows the safe areas (see .window-frame); the browser bars use the page color */
export const viewport: Viewport = { themeColor: "#07080f", viewportFit: "cover" };

/*
 * One root layout for both languages, so switching language is a client-side navigation (the words morph
 * instead of the page reloading). Italian is the main language; English pages declare lang="en" on their
 * wrapper (see SiteLayout) and the Shell keeps <html lang> in sync after navigation.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it" className={`${inter.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
