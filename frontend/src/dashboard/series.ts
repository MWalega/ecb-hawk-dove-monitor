/** The macro series the dashboard can show, and how each one is fetched and drawn. */
import type { SeriesId } from "./view";

export interface SeriesConfig {
  id: SeriesId;
  /** Series key in the backend (ECB Data Portal key). */
  key: string;
  label: string;
  /** CSS variable holding the line colour (see index.css). */
  colorVar: string;
  /** Draw as a step line: the value holds until the next change (policy rates). */
  step: boolean;
  /** Ask the API for value changes only (?changes_only=true) instead of every daily point. */
  changesOnly: boolean;
}

export const SERIES: Record<SeriesId, SeriesConfig> = {
  hicp: {
    id: "hicp",
    key: "HICP.M.U2.N.000000.4D0.ANR",
    label: "HICP inflation (y/y)",
    colorVar: "--chart-hicp",
    step: false,
    changesOnly: false,
  },
  dfr: {
    id: "dfr",
    key: "FM.D.U2.EUR.4F.KR.DFR.LEV",
    label: "Deposit facility rate",
    colorVar: "--chart-dfr",
    step: true,
    changesOnly: true,
  },
};

/** The ECB's medium-term inflation target, in percent. */
export const INFLATION_TARGET = 2;
