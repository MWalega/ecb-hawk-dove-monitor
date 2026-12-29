import { useSyncExternalStore } from "react";
import type { ThemeState } from "./theme";
import { getThemeState, subscribeToTheme } from "./themeStore";

/** The current theme; the component renders again when it changes. */
export function useTheme(): ThemeState {
  return useSyncExternalStore(subscribeToTheme, getThemeState);
}
