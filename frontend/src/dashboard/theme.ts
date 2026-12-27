/**
 * Chart colours come from CSS variables (index.css), so a dark mode only needs another set of
 * values there. ECharts draws on a canvas, which cannot read var(--x), so we read the values
 * once here. For a dark mode, read them again when the theme changes.
 */
import type { DashboardTheme } from "./chartInput";
import { SERIES } from "./series";
import { SPEAKER_COLOR_COUNT } from "./transform";

export function readDashboardTheme(element: Element = document.documentElement): DashboardTheme {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();

  return {
    chart: {
      text: read("--color-text"),
      muted: read("--color-muted"),
      background: read("--color-background"),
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
