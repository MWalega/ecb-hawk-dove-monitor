/** Ready-made date ranges for the dashboard. A preset only fills in `from` and `to`. */
import { addYears } from "../utils/isoDate";
import type { DashboardView } from "./view";

export type DateRange = Pick<DashboardView, "from" | "to">;

export interface Preset {
  id: string;
  label: string;
  /** The range for a given "today" ("YYYY-MM-DD"), so tests do not depend on the real date. */
  range: (today: string) => DateRange;
}

export const PRESETS: Preset[] = [
  { id: "all", label: "Whole period", range: () => ({ from: null, to: null }) },
  {
    id: "last5y",
    label: "Last 5 years",
    range: (today) => ({ from: addYears(today, -5), to: null }),
  },
  {
    id: "2022-2023",
    label: "2022–2023",
    range: () => ({ from: "2022-01-01", to: "2023-12-31" }),
  },
];

/** The preset whose range equals the view's range, if any (to highlight its button). */
export function activePreset(range: DateRange, today: string): Preset | null {
  return (
    PRESETS.find((preset) => {
      const presetRange = preset.range(today);
      return presetRange.from === range.from && presetRange.to === range.to;
    }) ?? null
  );
}
