/**
 * Glue between the API data, the view and the chart: picks the visible series, clips them to
 * the range, builds the timeline lanes and the shared x-axis range. Pure, so it is testable.
 */
import type { SeriesObservationsResponse, SpeakerSummary, SpeechTimelineItem } from "../api/types";
import type { ChartInput, ChartTheme } from "./chartOption";
import { SERIES } from "./series";
import {
  buildLanes,
  clipPoints,
  resolveSpeakers,
  resolveXRange,
  speakersByRecency,
  toPoints,
} from "./transform";
import type { DashboardView, SeriesId } from "./view";

/** Everything the dashboard fetched from the API, for the whole history. */
export interface DashboardData {
  series: Record<SeriesId, SeriesObservationsResponse>;
  speeches: SpeechTimelineItem[];
  speakers: SpeakerSummary[];
}

export interface DashboardTheme {
  chart: ChartTheme;
  series: Record<SeriesId, string>;
}

/** First and last date of each dataset: enough to find where the data starts and ends. */
function dataBounds(data: DashboardData): string[] {
  const dateLists = [
    ...Object.values(data.series).map((s) => s.observations.map((o) => o.date)),
    data.speeches.map((speech) => speech.date),
  ];
  return dateLists
    .flatMap((dates) => [dates[0], dates.at(-1)])
    .filter((date) => date !== undefined);
}

export function buildChartInput(
  view: DashboardView,
  data: DashboardData,
  theme: DashboardTheme,
): ChartInput {
  const range = { from: view.from, to: view.to };
  const selected = resolveSpeakers(view.speakers, data.speakers);

  return {
    series: view.series.map((id) => ({
      label: SERIES[id].label,
      color: theme.series[id],
      step: SERIES[id].step,
      points: clipPoints(toPoints(data.series[id].observations), range, SERIES[id].step),
    })),
    lanes: buildLanes(data.speeches, range, selected, speakersByRecency(data.speakers)),
    xRange: resolveXRange(range, dataBounds(data)),
    theme: theme.chart,
  };
}
