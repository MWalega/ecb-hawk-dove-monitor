/**
 * Builds the ECharts option (the whole chart description) from prepared data. Pure function:
 * same input, same option, so it can be tested without drawing anything.
 *
 * Layout: one chart with two grids that share the same time range on the x-axis.
 *   grid 0: the macro series (lines) and the 2% target
 *   grid 1: the speech timeline, one row (lane) per speaker
 */
import type { EChartsOption, LineSeriesOption, ScatterSeriesOption } from "echarts";
import type { SpeechTimelineItem } from "../api/types";
import { formatDate } from "../utils/formatDate";
import { escapeHtml } from "../utils/escapeHtml";
import { INFLATION_TARGET } from "./series";
import { valueAt, type Lane, type Point } from "./transform";

/** Colours read from CSS variables (canvas cannot use var(--x) directly). */
export interface ChartTheme {
  text: string;
  muted: string;
  grid: string;
  background: string;
  target: string;
  /** The combined "all speakers" lane. */
  speakerAll: string;
  /** Speakers without a colour of their own. */
  speakerOther: string;
  /** One colour per slot, SPEAKER_COLOR_COUNT long. */
  speakers: string[];
}

export interface ChartSeries {
  label: string;
  color: string;
  step: boolean;
  /** Points already clipped to the visible range. */
  points: Point[];
}

export interface ChartInput {
  series: ChartSeries[];
  lanes: Lane[];
  xRange: { min: string; max: string };
  theme: ChartTheme;
}

/** What a timeline marker carries, so a click or tooltip knows which speech it is. */
export interface SpeechDatum {
  value: [string, string];
  speech: SpeechTimelineItem;
}

// Sizes in pixels.
const LEFT = 136; // Room for speaker names; the same for both grids so the x-axes line up.
const RIGHT = 72; // Room for the target line's label at its right end.
const TOP = 16;
const LINE_GRID_HEIGHT = 320;
// Between the line chart and the timeline: x-axis labels, then the cursor label below them.
const GAP = 64;
const CURSOR_LABEL_MARGIN = 28; // Distance from the axis line: clears the axis labels.
const LANE_HEIGHT = 24;
const BOTTOM = 32;

/** Total chart height for a number of timeline lanes. */
export function chartHeight(laneCount: number): number {
  return TOP + LINE_GRID_HEIGHT + GAP + Math.max(laneCount, 1) * LANE_HEIGHT + BOTTOM;
}

export function formatSpeechTooltip(speech: SpeechTimelineItem): string {
  return [
    `<strong>${escapeHtml(formatDate(speech.date))}</strong>`,
    escapeHtml(speech.speakers.join(", ")),
    escapeHtml(speech.title),
  ].join("<br>");
}

/**
 * One line of plain text with the date and every series' value, for the label on the vertical
 * cursor line. One line, so it fits in the gap above the timeline and covers no speech markers.
 * The value is "latest on or before the date", because ECharts' nearest-point lookup could
 * show the next rate change instead of the rate in effect.
 */
export function formatCursorLabel(date: string, series: ChartSeries[]): string {
  const rows = series.map((s) => {
    const value = valueAt(s.points, date);
    return `${s.label}: ${value === null ? "–" : `${value.toFixed(2)}%`}`;
  });
  return [formatDate(date), ...rows].join("  ·  ");
}

/**
 * ECharts reads "YYYY-MM-DD" as local midnight, so its timestamps must be turned back into a
 * date in local time too (in UTC, 1 January would become 31 December east of Greenwich).
 */
export function localIsoDate(timestamp: number): string {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function lineSeries(s: ChartSeries): LineSeriesOption {
  return {
    type: "line",
    name: s.label,
    data: s.points,
    step: s.step ? "end" : false,
    showSymbol: false,
    color: s.color,
    lineStyle: { width: 2 },
    tooltip: { show: false }, // Values are shown on the cursor line instead.
    xAxisIndex: 0,
    yAxisIndex: 0,
  };
}

function targetSeries(xRange: ChartInput["xRange"], color: string): LineSeriesOption {
  return {
    type: "line",
    name: `Inflation target (${INFLATION_TARGET}%)`,
    data: [
      [xRange.min, INFLATION_TARGET],
      [xRange.max, INFLATION_TARGET],
    ],
    showSymbol: false,
    silent: true, // Not hoverable: it is a reference line, not data.
    color,
    lineStyle: { width: 1, type: "dashed" },
    // Named on the line itself, so it needs no legend entry.
    endLabel: { show: true, formatter: `${INFLATION_TARGET}% target`, color },
    xAxisIndex: 0,
    yAxisIndex: 0,
  };
}

function laneSeries(lane: Lane, theme: ChartTheme): ScatterSeriesOption {
  const { combined, colorIndex } = lane;
  let color = theme.speakerOther;
  if (combined) {
    color = theme.speakerAll;
  } else if (colorIndex !== null) {
    color = theme.speakers[colorIndex] ?? theme.speakerOther;
  }
  const data: SpeechDatum[] = lane.speeches.map((speech) => ({
    value: [speech.date, lane.label],
    speech,
  }));
  return {
    type: "scatter",
    name: lane.label,
    data,
    symbol: "rect",
    symbolSize: [5, 16], // Thin vertical ticks, still wide enough to hover.
    // The combined lane holds thousands of speeches: see-through ticks show density.
    itemStyle: { color, opacity: combined ? 0.3 : 0.85 },
    xAxisIndex: 1,
    yAxisIndex: 1,
  };
}

export function buildChartOption({ series, lanes, xRange, theme }: ChartInput): EChartsOption {
  const axisLine = { lineStyle: { color: theme.grid } };
  const splitLine = { lineStyle: { color: theme.grid } };
  const axisLabel = { color: theme.muted };

  const timeAxis = {
    type: "time" as const,
    min: xRange.min,
    max: xRange.max,
    axisLine,
    axisLabel,
    splitLine: { show: false },
  };

  return {
    animation: false,
    backgroundColor: "transparent",
    textStyle: { color: theme.text },
    grid: [
      { left: LEFT, right: RIGHT, top: TOP, height: LINE_GRID_HEIGHT },
      {
        left: LEFT,
        right: RIGHT,
        top: TOP + LINE_GRID_HEIGHT + GAP,
        height: Math.max(lanes.length, 1) * LANE_HEIGHT,
      },
    ],
    xAxis: [
      {
        ...timeAxis,
        gridIndex: 0,
        // The cursor line carries a label with the date and every series' value on it.
        axisPointer: {
          show: true,
          triggerTooltip: false,
          label: {
            show: true,
            formatter: ({ value }) => formatCursorLabel(localIsoDate(Number(value)), series),
            color: theme.text,
            backgroundColor: theme.background,
            borderColor: theme.grid,
            borderWidth: 1,
            padding: [4, 8],
            margin: CURSOR_LABEL_MARGIN,
          },
        },
      },
      {
        ...timeAxis,
        gridIndex: 1,
        // The same line runs through the timeline; tooltips there are per speech.
        axisPointer: { show: true, triggerTooltip: false, label: { show: false } },
      },
    ],
    yAxis: [
      {
        type: "value",
        gridIndex: 0,
        axisLabel: { ...axisLabel, formatter: "{value}%" },
        splitLine,
      },
      {
        type: "category",
        gridIndex: 1,
        data: lanes.map((lane) => lane.label),
        inverse: true, // First lane on top.
        axisLabel: { ...axisLabel, width: LEFT - 16, overflow: "truncate" },
        axisTick: { show: false },
        axisLine,
        splitLine: { show: true, lineStyle: { color: theme.grid, opacity: 0.4 } },
      },
    ],
    // One vertical line across both grids.
    axisPointer: { link: [{ xAxisIndex: "all" }], lineStyle: { color: theme.muted } },
    tooltip: {
      trigger: "item",
      confine: true,
      backgroundColor: theme.background,
      borderColor: theme.grid,
      textStyle: { color: theme.text },
      // Only speech markers have a tooltip (lines turn theirs off).
      formatter: (params) => {
        const datum = (Array.isArray(params) ? params[0] : params).data as SpeechDatum;
        return formatSpeechTooltip(datum.speech);
      },
    },
    series: [
      ...series.map(lineSeries),
      targetSeries(xRange, theme.target),
      ...lanes.map((lane) => laneSeries(lane, theme)),
    ],
  };
}
