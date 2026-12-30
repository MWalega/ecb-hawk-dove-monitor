/**
 * Chart colours come from CSS variables (index.css), one set per theme. ECharts draws on a
 * canvas, which cannot read var(--x), so we read the values here, again after a theme change.
 */
import type { ResolvedTheme } from "../theme/theme";
import type { DashboardTheme } from "./chartInput";
import { SERIES } from "./series";
import { SPEAKER_COLOR_COUNT } from "./transform";

/** Reads the colours now in effect. Call it after the .dark class has been set for `theme`. */
export function readDashboardTheme(theme: ResolvedTheme): DashboardTheme {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();

  return {
    chart: {
      dark: theme === "dark",
      text: read("--foreground"),
      muted: read("--muted-foreground"),
      background: read("--background"),
      grid: read("--chart-grid"),
      target: read("--chart-target"),
      speakerAll: read("--chart-speaker-all"),
      speakerOther: read("--chart-speaker-other"),
      speakers: Array.from({ length: SPEAKER_COLOR_COUNT }, (_, i) =>
        read(`--chart-speaker-${i + 1}`),
      ),
    },
    series: { hicp: read(SERIES.hicp.colorVar), dfr: read(SERIES.dfr.colorVar) },
  };
}
