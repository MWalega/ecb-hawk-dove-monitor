import type { LineSeriesOption, ScatterSeriesOption } from "echarts";
import { describe, expect, it } from "vitest";
import {
  buildChartOption,
  chartHeight,
  formatCursorLabel,
  formatSpeechTooltip,
  type ChartInput,
  type ChartSeries,
  type ChartTheme,
} from "./chartOption";

const THEME: ChartTheme = {
  dark: false,
  text: "#000",
  muted: "#555",
  grid: "#ccc",
  background: "#fff",
  target: "#999",
  speakerAll: "#333",
  speakerOther: "#888",
  speakers: ["#a00", "#0a0"],
};

const HICP: ChartSeries = {
  label: "HICP",
  color: "#00f",
  step: false,
  points: [
    ["2022-01-01", 5.1],
    ["2022-02-01", 5.9],
  ],
};
const DFR: ChartSeries = {
  label: "DFR",
  color: "#f00",
  step: true,
  points: [["2022-01-01", -0.5]],
};

const SPEECH = { id: 7, date: "2022-01-15", title: "Rates & <risks>", speakers: ["A", "B"] };

function input(overrides: Partial<ChartInput> = {}): ChartInput {
  return {
    series: [HICP, DFR],
    lanes: [
      { label: "A", combined: false, colorIndex: 0, speeches: [SPEECH] },
      { label: "B", combined: false, colorIndex: 1, speeches: [SPEECH] },
      { label: "C", combined: false, colorIndex: null, speeches: [] },
    ],
    xRange: { min: "2022-01-01", max: "2022-12-31" },
    theme: THEME,
    ...overrides,
  };
}

function seriesOf(option: ReturnType<typeof buildChartOption>) {
  return option.series as (LineSeriesOption | ScatterSeriesOption)[];
}

describe("buildChartOption", () => {
  it("draws the visible series, the 2% target and one scatter per lane", () => {
    const series = seriesOf(buildChartOption(input()));
    expect(series.map((s) => [s.type, s.name])).toEqual([
      ["line", "HICP"],
      ["line", "DFR"],
      ["line", "Inflation target (2%)"],
      ["scatter", "A"],
      ["scatter", "B"],
      ["scatter", "C"],
    ]);
  });

  it("draws the policy rate as a step line", () => {
    const [hicp, dfr] = seriesOf(buildChartOption(input())) as LineSeriesOption[];
    expect(hicp.step).toBe(false);
    expect(dfr.step).toBe("end");
  });

  it("draws the target at 2% across the whole x range", () => {
    const target = seriesOf(buildChartOption(input()))[2] as LineSeriesOption;
    expect(target.data).toEqual([
      ["2022-01-01", 2],
      ["2022-12-31", 2],
    ]);
  });

  it("leaves out hidden series but keeps the target", () => {
    const series = seriesOf(buildChartOption(input({ series: [DFR], lanes: [] })));
    expect(series.map((s) => s.name)).toEqual(["DFR", "Inflation target (2%)"]);
  });

  it("gives both x-axes the same range so the grids line up", () => {
    const xAxes = buildChartOption(input()).xAxis as { min: string; max: string }[];
    expect(xAxes.map((axis) => [axis.min, axis.max])).toEqual([
      ["2022-01-01", "2022-12-31"],
      ["2022-01-01", "2022-12-31"],
    ]);
  });

  it("colours lanes by their palette slot, neutral when they have none", () => {
    const lanes = seriesOf(buildChartOption(input())).slice(3) as ScatterSeriesOption[];
    expect(lanes.map((lane) => lane.itemStyle?.color)).toEqual(["#a00", "#0a0", "#888"]);
  });

  it("draws the combined lane see-through in the 'all speakers' colour", () => {
    const option = buildChartOption(
      input({
        lanes: [{ label: "All speakers", combined: true, colorIndex: null, speeches: [SPEECH] }],
      }),
    );
    const lane = seriesOf(option)[3] as ScatterSeriesOption;
    expect(lane.itemStyle).toEqual({ color: "#333", opacity: 0.6 });
  });

  it("attaches the speech to each marker, for tooltips and clicks", () => {
    const lane = seriesOf(buildChartOption(input()))[3] as ScatterSeriesOption;
    expect(lane.data).toEqual([{ value: ["2022-01-15", "A"], speech: SPEECH }]);
  });
});

describe("compact layout (phone)", () => {
  type Grid = { left: number; right: number; top: number; height: number };
  const grids = (compact: boolean) => buildChartOption(input(), compact).grid as Grid[];

  it("leaves more width for the data, with both grids still lined up", () => {
    const [lines, timeline] = grids(true);
    expect(lines.left + lines.right).toBeLessThan(grids(false)[0].left);
    expect([timeline.left, timeline.right]).toEqual([lines.left, lines.right]);
  });

  it("is as high as its grids need", () => {
    for (const compact of [false, true]) {
      const timeline = grids(compact)[1];
      expect(chartHeight(3, compact)).toBe(timeline.top + timeline.height + 32);
    }
  });

  it("draws wider markers, easier to tap", () => {
    const width = (compact: boolean) => {
      const lane = seriesOf(buildChartOption(input(), compact))[3] as ScatterSeriesOption;
      return (lane.symbolSize as number[])[0];
    };
    expect(width(true)).toBeGreaterThan(width(false));
  });
});

describe("tooltips", () => {
  it("shows date, speakers and title of a speech, HTML-escaped", () => {
    expect(formatSpeechTooltip(SPEECH)).toBe(
      "<strong>15 January 2022</strong><br>A, B<br>Rates &amp; &lt;risks&gt;",
    );
  });

  it("shows the value in effect of each series on the cursor line", () => {
    expect(formatCursorLabel("2022-01-20", [HICP, DFR])).toBe(
      "20 January 2022  ·  HICP: 5.10%  ·  DFR: -0.50%",
    );
  });

  it("can put each value on its own row", () => {
    expect(formatCursorLabel("2022-01-20", [HICP, DFR], "\n")).toBe(
      "20 January 2022\nHICP: 5.10%\nDFR: -0.50%",
    );
  });

  it("shows a dash before a series starts", () => {
    expect(formatCursorLabel("2021-06-01", [HICP])).toBe("1 June 2021  ·  HICP: –");
  });
});

describe("chartHeight", () => {
  it("grows with the number of lanes and keeps room for at least one", () => {
    expect(chartHeight(6) - chartHeight(5)).toBe(24);
    expect(chartHeight(0)).toBe(chartHeight(1));
  });
});
