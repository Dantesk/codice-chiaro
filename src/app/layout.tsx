import type { Viewport } from "next";
import type { ReactNode } from "react";
import { fontClasses, THEME_COLOR } from "@/lib/fonts";
import "./globals.css";

export const viewport: Viewport = { themeColor: THEME_COLOR };

/*
 * One root layout for both languages, so switching language is a client-side navigation (the words morph
 * instead of the page reloading). Italian is the main language; English pages declare lang="en" on their
 * wrapper (see SiteLayout) and the Shell keeps <html lang> in sync after navigation.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it" className={fontClasses}>
      <body>{children}</body>
    </html>
  );
}
