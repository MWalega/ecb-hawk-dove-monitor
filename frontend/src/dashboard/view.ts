/**
 * The dashboard view: which part of the data the screen shows.
 *
 * This is the single source of truth for the dashboard's state. It lives in the URL, so Back,
 * refresh and shared links restore the same view. Everything that changes the view (the
 * controls today, the AI agent later) goes through `applyViewPatch`, which validates the result.
 */
import { isIsoDate } from "../utils/isoDate";

export const SERIES_IDS = ["hicp", "dfr"] as const;

/** A macro series that can be shown on the chart. */
export type SeriesId = (typeof SERIES_IDS)[number];

/** Which speakers get a lane on the timeline. */
export type SpeakerSelection =
  | { mode: "current" } // The current Executive Board, worked out from the data.
  | { mode: "all" } // Every speaker, drawn as one combined lane.
  | { mode: "custom"; names: string[] }; // Exactly these speakers (may be empty).

export interface DashboardView {
  /** First day shown, "YYYY-MM-DD"; null means from the start of the data. */
  from: string | null;
  /** Last day shown, "YYYY-MM-DD"; null means up to the latest data. */
  to: string | null;
  speakers: SpeakerSelection;
  /** Visible series, always in the order of SERIES_IDS. */
  series: SeriesId[];
}

export const DEFAULT_VIEW: DashboardView = {
  from: null,
  to: null,
  speakers: { mode: "current" },
  series: [...SERIES_IDS],
};

function isSeriesId(value: string): value is SeriesId {
  return (SERIES_IDS as readonly string[]).includes(value);
}

function readDate(params: URLSearchParams, name: string): string | null {
  const value = params.get(name);
  return value !== null && isIsoDate(value) ? value : null;
}

function readSpeakers(params: URLSearchParams): SpeakerSelection {
  const mode = params.get("speakers");
  if (mode === "all") {
    return { mode: "all" };
  }
  if (mode === "none") {
    return { mode: "custom", names: [] };
  }
  const names = [...new Set(params.getAll("speaker").map((name) => name.trim()))];
  const nonEmpty = names.filter((name) => name !== "");
  return nonEmpty.length > 0 ? { mode: "custom", names: nonEmpty } : { mode: "current" };
}

/**
 * Read the view from URL parameters. Invalid or unknown values fall back to the defaults, so a
 * hand-edited or outdated link still opens a working screen.
 *
 * URL shape: ?from=2022-01-01&to=2023-12-31&speakers=all (or speakers=none, or one
 * speaker=Name per selected speaker) &hide=dfr. Defaults are left out.
 */
export function parseView(params: URLSearchParams): DashboardView {
  let from = readDate(params, "from");
  let to = readDate(params, "to");
  if (from !== null && to !== null && from > to) {
    [from, to] = [to, from]; // ISO dates compare correctly as strings.
  }

  const hidden = params.getAll("hide");
  return {
    from,
    to,
    speakers: readSpeakers(params),
    series: SERIES_IDS.filter((id) => !hidden.includes(id)),
  };
}

/** Write the view as URL parameters, leaving out everything that equals the default. */
export function serializeView(view: DashboardView): URLSearchParams {
  const params = new URLSearchParams();
  if (view.from !== null) {
    params.set("from", view.from);
  }
  if (view.to !== null) {
    params.set("to", view.to);
  }

  if (view.speakers.mode === "all") {
    params.set("speakers", "all");
  } else if (view.speakers.mode === "custom") {
    if (view.speakers.names.length === 0) {
      params.set("speakers", "none");
    }
    // Repeated parameter instead of a comma-separated list: names may contain commas.
    for (const name of view.speakers.names) {
      params.append("speaker", name);
    }
  }

  for (const id of SERIES_IDS) {
    if (!view.series.includes(id)) {
      params.append("hide", id);
    }
  }
  return params;
}

/** Change part of the view. The result goes through the URL rules, so it is always valid. */
export function applyViewPatch(view: DashboardView, patch: Partial<DashboardView>): DashboardView {
  const merged = { ...view, ...patch };
  // Unknown series ids (e.g. from an AI agent) are dropped here, not written to the URL.
  merged.series = merged.series.filter(isSeriesId);
  return parseView(serializeView(merged));
}
