/*
 * The theme choice, as pure rules. The page follows the system theme; the button sets an override on <html>
 * (data-theme) only when the reader picks the theme the system is not using, and drops it when they come back.
 * Nothing is stored: the choice lasts for the visit (in-site navigation keeps the root element).
 */
export type Theme = "light" | "dark";

/** The theme on screen: the override if there is one, otherwise the system theme. */
export const effectiveTheme = (override: string | undefined, systemDark: boolean): Theme =>
  override === "light" || override === "dark" ? override : systemDark ? "dark" : "light";

/** The override to set after a click: none when the new theme is already the system one. */
export function toggledOverride(current: Theme, systemDark: boolean): Theme | null {
  const next: Theme = current === "dark" ? "light" : "dark";
  return next === (systemDark ? "dark" : "light") ? null : next;
}
