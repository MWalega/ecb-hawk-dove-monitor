/**
 * The current theme: one place to read it and one function to change it, like DashboardView for
 * the chart. It is kept in the browser (localStorage), not in the URL, because it is a personal
 * preference: a shared link should not change someone else's theme.
 *
 * It works outside React too, so the future AI agent can use the same two functions:
 * getThemeState() and setThemePreference("dark").
 */
import { parseThemePreference, resolveTheme, type ThemeState } from "./theme";

/** The script in index.html reads the same key. */
const STORAGE_KEY = "theme";

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();
let state = readState();

function readState(): ThemeState {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // The browser may block storage (privacy settings); then we follow the system.
  }
  return createState(saved);
}

function createState(value: unknown): ThemeState {
  const preference = parseThemePreference(value);
  return { preference, resolved: resolveTheme(preference, systemDark.matches) };
}

function applyState(next: ThemeState) {
  state = next;
  // First the class, then the listeners: the chart reads the new colours when it is notified.
  document.documentElement.classList.toggle("dark", next.resolved === "dark");
  listeners.forEach((listener) => listener());
}

export function getThemeState(): ThemeState {
  return state;
}

/** Change and remember the theme. An unknown value means "system". */
export function setThemePreference(value: string) {
  const next = createState(value);
  try {
    localStorage.setItem(STORAGE_KEY, next.preference);
  } catch {
    // Not remembered, but it still works until the page is closed.
  }
  applyState(next);
}

/** Call `listener` after every change; returns a function that stops it. */
export function subscribeToTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The operating system switched between light and dark.
systemDark.addEventListener("change", () => applyState(createState(state.preference)));

// The theme was changed in another tab (key is null when all storage was cleared).
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    applyState(readState());
  }
});
