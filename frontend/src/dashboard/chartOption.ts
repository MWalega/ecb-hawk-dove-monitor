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
import { localIsoDate } from "../utils/isoDate";
import { INFLATION_TARGET } from "./series";
import { valueAt, type Lane, type Point } from "./transform";

/** Colours read from CSS variables (canvas cannot use var(--x) directly). */
export interface ChartTheme {
  /** Tells ECharts to adapt the few colours we do not set ourselves. */
  dark: boolean;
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
const TOP = 16;
const LINE_GRID_HEIGHT = 320;
const CURSOR_LABEL_MARGIN = 28; // Distance from the axis line: clears the axis labels.
const BOTTOM = 32;
const LABEL_LINE_HEIGHT = 16; // Without it ECharts draws the rows of a label over each other.

/** The sizes that differ between a wide screen and a phone. */
interface ChartLayout {
  /** Left margin, the same for both grids so the x-axes line up. */
  left: number;
  right: number;
  /** Between the two grids: x-axis labels, then the cursor label below them. */
  gap: number;
  laneHeight: number;
  /** Width and height of a speech marker. */
  marker: [number, number];
  /** Between the date and the values on the cursor label. */
  cursorSeparator: string;
}

const WIDE: ChartLayout = {
  left: 136, // Room for speaker names.
  right: 72, // Room for the target line's label at its right end.
  gap: 64,
  laneHeight: 24,
  marker: [5, 16], // Thin vertical ticks, still wide enough to hover.
  cursorSeparator: "  ·  ",
};

/** Phone: speaker names move above their markers, so the data gets most of the width. */
const COMPACT: ChartLayout = {
  left: 40, // Only the "10%" labels.
  right: 44, // The target label, in two rows.
  gap: 100, // The cursor label has one row per value here.
  laneHeight: 40, // The speaker's name, with the markers below it.
  marker: [8, 16], // Wider: a finger is less precise than a mouse.
  cursorSeparator: "\n",
};

function layoutFor(compact: boolean): ChartLayout {
  return compact ? COMPACT : WIDE;
}

/** Total chart height for a number of timeline lanes. */
export function chartHeight(laneCount: number, compact = false): number {
  const { gap, laneHeight } = layoutFor(compact);
  return TOP + LINE_GRID_HEIGHT + gap + Math.max(laneCount, 1) * laneHeight + BOTTOM;
}

export function formatSpeechTooltip(speech: SpeechTimelineItem): string {
  return [
    `<strong>${escapeHtml(formatDate(speech.date))}</strong>`,
    escapeHtml(speech.speakers.join(", ")),
    escapeHtml(speech.title),
  ].join("<br>");
}

/**
 * Plain text with the date and every series' value, for the label on the vertical cursor line.
 * One line on a wide screen, one row per value on a phone; both fit in the gap above the
 * timeline, so the label covers no speech markers.
 * The value is "latest on or before the date", because ECharts' nearest-point lookup could
 * show the next rate change instead of the rate in effect.
 */
export function formatCursorLabel(
  date: string,
  series: ChartSeries[],
  separator = WIDE.cursorSeparator,
): string {
  const rows = series.map((s) => {
    const value = valueAt(s.points, date);
    return `${s.label}: ${value === null ? "–" : `${value.toFixed(2)}%`}`;
  });
  return [formatDate(date), ...rows].join(separator);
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

function targetSeries(
  xRange: ChartInput["xRange"],
  color: string,
  compact: boolean,
): LineSeriesOption {
  // On a phone the label takes two rows, to need less room to the right of the line.
  const label = `${INFLATION_TARGET}%${compact ? "\n" : " "}target`;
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
    endLabel: { show: true, formatter: label, color, lineHeight: LABEL_LINE_HEIGHT },
    xAxisIndex: 0,
    yAxisIndex: 0,
  };
}

function laneSeries(lane: Lane, theme: ChartTheme, compact: boolean): ScatterSeriesOption {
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
    symbolSize: layoutFor(compact).marker,
    symbolOffset: compact ? [0, 9] : [0, 0], // Below the speaker's name.
    // The combined lane holds thousands of speeches: see-through ticks show density.
    // 0.6 is the lowest step at which a single tick still has 3:1 contrast in both themes.
    itemStyle: { color, opacity: combined ? 0.6 : 0.85 },
    xAxisIndex: 1,
    yAxisIndex: 1,
  };
}

/** `compact` is the phone layout. */
export function buildChartOption(
  { series, lanes, xRange, theme }: ChartInput,
  compact = false,
): EChartsOption {
  const layout = layoutFor(compact);
  const axisLine = { lineStyle: { color: theme.grid } };
  const splitLine = { lineStyle: { color: theme.grid } };
  const axisLabel = { color: theme.muted };

  const timeAxis = {
    type: "time" as const,
    min: xRange.min,
    max: xRange.max,
    axisLine,
    // Fewer dates on a phone, and none drawn over another.
    axisLabel: { ...axisLabel, hideOverlap: compact },
    ...(compact && { splitNumber: 4 }),
    splitLine: { show: false },
  };

  return {
    animation: false,
    darkMode: theme.dark,
    backgroundColor: "transparent",
    textStyle: { color: theme.text },
    grid: [
      { left: layout.left, right: layout.right, top: TOP, height: LINE_GRID_HEIGHT },
      {
        left: layout.left,
        right: layout.right,
        top: TOP + LINE_GRID_HEIGHT + layout.gap,
        height: Math.max(lanes.length, 1) * layout.laneHeight,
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
            formatter: ({ value }) =>
              formatCursorLabel(
                localIsoDate(new Date(Number(value))),
                series,
                layout.cursorSeparator,
              ),
            color: theme.text,
            backgroundColor: theme.background,
            borderColor: theme.grid,
            borderWidth: 1,
            padding: [4, 8],
            lineHeight: LABEL_LINE_HEIGHT,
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
        axisLabel: compact
          ? { ...axisLabel, inside: true, verticalAlign: "bottom" }
          : { ...axisLabel, width: layout.left - 16, overflow: "truncate" },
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
      // Wrap long titles, which do not fit a phone's screen on one line.
      extraCssText: "max-width: 100%; white-space: normal;",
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
      targetSeries(xRange, theme.target, compact),
      ...lanes.map((lane) => laneSeries(lane, theme, compact)),
    ],
  };
}
