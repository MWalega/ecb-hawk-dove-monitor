import { describe, expect, it } from "vitest";
import type { SeriesObservationsResponse } from "../api/types";
import { buildChartInput, type DashboardData, type DashboardTheme } from "./chartInput";
import { DEFAULT_VIEW } from "./view";

function series(key: string, observations: [string, number][]): SeriesObservationsResponse {
  return {
    key,
    name: key,
    frequency: "",
    unit: "",
    observations: observations.map(([date, value]) => ({ date, value })),
  };
}

const DATA: DashboardData = {
  series: {
    hicp: series("hicp", [
      ["1999-01-01", 0.8],
      ["2022-10-01", 10.6],
      ["2026-11-01", 2.1],
    ]),
    dfr: series("dfr", [
      ["1999-01-01", 2.0],
      ["2022-09-14", 0.75],
      ["2026-12-06", 2.5],
    ]),
  },
  speeches: [
    { id: 1, date: "1997-02-07", title: "Early", speakers: ["Old Speaker"] },
    { id: 2, date: "2022-10-05", title: "Recent", speakers: ["New Speaker"] },
  ],
  speakers: [
    {
      id: 1,
      name: "Old Speaker",
      speech_count: 1,
      first_speech_date: "1997-02-07",
      last_speech_date: "1997-02-07",
    },
    {
      id: 2,
      name: "New Speaker",
      speech_count: 1,
      first_speech_date: "2022-10-05",
      last_speech_date: "2022-10-05",
    },
  ],
};

const THEME: DashboardTheme = {
  chart: {
    dark: false,
    text: "",
    muted: "",
    grid: "",
    background: "",
    target: "",
    speakerAll: "",
    speakerOther: "",
    speakers: [],
  },
  series: { hicp: "blue", dfr: "orange" },
};

describe("buildChartInput", () => {
  it("shows both series with their colours by default", () => {
    const input = buildChartInput(DEFAULT_VIEW, DATA, THEME);
    expect(input.series.map((s) => [s.color, s.step])).toEqual([
      ["blue", false],
      ["orange", true],
    ]);
  });

  it("leaves out hidden series", () => {
    const input = buildChartInput({ ...DEFAULT_VIEW, series: ["dfr"] }, DATA, THEME);
    expect(input.series.map((s) => s.color)).toEqual(["orange"]);
  });

  it("spans the whole data, speeches included, when the range is open", () => {
    const input = buildChartInput(DEFAULT_VIEW, DATA, THEME);
    expect(input.xRange).toEqual({ min: "1997-02-07", max: "2026-12-06" });
  });

  it("clips series and speeches to the view range", () => {
    const view = { ...DEFAULT_VIEW, from: "2022-01-01", to: "2023-12-31" };
    const input = buildChartInput(view, DATA, THEME);
    expect(input.series[0].points).toEqual([["2022-10-01", 10.6]]);
    expect(input.series[1].points).toEqual([
      ["2022-01-01", 2.0],
      ["2022-09-14", 0.75],
      ["2023-12-31", 0.75],
    ]);
    expect(input.lanes.flatMap((lane) => lane.speeches.map((s) => s.id))).toEqual([2]);
  });
});
