"use client";

import { useSyncExternalStore } from "react";
import { effectiveTheme, toggledOverride, type Theme } from "@/lib/theme-choice";

const DARK = "(prefers-color-scheme: dark)";
const EVENT = "themechange";

const systemDark = () => matchMedia(DARK).matches;
const current = (): Theme => effectiveTheme(document.documentElement.dataset.theme, systemDark());

function subscribe(onChange: () => void) {
  const mq = matchMedia(DARK);
  mq.addEventListener("change", onChange);
  addEventListener(EVENT, onChange);
  return () => {
    mq.removeEventListener("change", onChange);
    removeEventListener(EVENT, onChange);
  };
}

/* Light/dark switch in the nav. Both icons are rendered and CSS shows the right one, so the first paint is
   correct before hydration; aria-pressed comes from the live theme once the page runs. */
export function ThemeToggle({ label }: { label: string }) {
  const theme = useSyncExternalStore(subscribe, current, () => "light" as Theme);
  const toggle = () => {
    const override = toggledOverride(current(), systemDark());
    const root = document.documentElement;
    if (override) root.dataset.theme = override;
    else delete root.dataset.theme;
    dispatchEvent(new Event(EVENT));
  };
  return (
    <button type="button" className="theme-toggle" aria-pressed={theme === "dark"} aria-label={label} title={label} onClick={toggle}>
      <svg className="icon-moon" viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <svg className="icon-sun" viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}
