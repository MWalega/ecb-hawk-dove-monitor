/** Theme rules as pure functions. The current theme itself lives in themeStore.ts. */

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;

/** What the user chose; "system" follows the operating system's setting. */
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

/** What is actually shown. */
export type ResolvedTheme = "light" | "dark";

export interface ThemeState {
  preference: ThemePreference;
  resolved: ResolvedTheme;
}

/** Unknown or missing values (nothing saved yet, a typo from an AI agent) mean "system". */
export function parseThemePreference(value: unknown): ThemePreference {
  return THEME_PREFERENCES.find((preference) => preference === value) ?? "system";
}

export function resolveTheme(preference: ThemePreference, systemIsDark: boolean): ResolvedTheme {
  if (preference === "system") {
    return systemIsDark ? "dark" : "light";
  }
  return preference;
}
