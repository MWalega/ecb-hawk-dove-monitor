import { describe, expect, it } from "vitest";
import type { SpeakerSummary, SpeechTimelineItem } from "../api/types";
import {
  buildLanes,
  clipPoints,
  currentBoard,
  isInRange,
  resolveSpeakers,
  resolveXRange,
  speakerColorIndex,
  speakersByRecency,
  toPoints,
  valueAt,
  type Point,
} from "./transform";

const OPEN = { from: null, to: null };

// Rate changes as returned by ?changes_only=true: first point, each change, last point.
const RATE: Point[] = [
  ["2020-01-01", 0.0],
  ["2022-07-27", 0.75],
  ["2022-09-14", 1.5],
  ["2023-12-31", 1.5],
];

function speech(id: number, date: string, speakers: string[]): SpeechTimelineItem {
  return { id, date, title: `Speech ${id}`, speakers };
}

function speaker(name: string, lastSpeechDate: string): SpeakerSummary {
  return {
    id: 0,
    name,
    speech_count: 1,
    first_speech_date: "2000-01-01",
    last_speech_date: lastSpeechDate,
  };
}

const SPEECHES = [
  speech(1, "2021-03-01", ["Christine Lagarde"]),
  speech(2, "2022-05-10", ["Philip R. Lane"]),
  speech(3, "2022-06-20", ["Christine Lagarde", "Philip R. Lane"]),
  speech(4, "2023-02-01", ["Isabel Schnabel"]),
];

describe("toPoints", () => {
  it("turns observations into [date, value] pairs", () => {
    expect(toPoints([{ date: "2023-01-01", value: 8.6 }])).toEqual([["2023-01-01", 8.6]]);
  });
});

describe("isInRange", () => {
  it("includes both ends and treats null as open", () => {
    const range = { from: "2022-01-01", to: "2022-12-31" };
    expect(isInRange("2022-01-01", range)).toBe(true);
    expect(isInRange("2022-12-31", range)).toBe(true);
    expect(isInRange("2023-01-01", range)).toBe(false);
    expect(isInRange("1999-01-01", OPEN)).toBe(true);
  });
});

describe("clipPoints", () => {
  it("keeps only points inside the range for a normal line", () => {
    const range = { from: "2022-08-01", to: "2023-06-30" };
    expect(clipPoints(RATE, range, false)).toEqual([["2022-09-14", 1.5]]);
  });

  it("carries the rate in effect to both edges of the range for a step line", () => {
    const range = { from: "2022-08-01", to: "2023-06-30" };
    expect(clipPoints(RATE, range, true)).toEqual([
      ["2022-08-01", 0.75], // Set on 2022-07-27, still in effect.
      ["2022-09-14", 1.5],
      ["2023-06-30", 1.5], // Line runs to the end of the range.
    ]);
  });

  it("draws a flat line when no change falls inside the range", () => {
    const range = { from: "2021-01-01", to: "2021-12-31" };
    expect(clipPoints(RATE, range, true)).toEqual([
      ["2021-01-01", 0.0],
      ["2021-12-31", 0.0],
    ]);
  });

  it("does not extend past the end of the data or before its start", () => {
    const range = { from: "2019-01-01", to: "2030-01-01" };
    expect(clipPoints(RATE, range, true)).toEqual(RATE);
  });

  it("returns everything for an open range", () => {
    expect(clipPoints(RATE, OPEN, true)).toEqual(RATE);
  });
});

describe("valueAt", () => {
  it("returns the latest value on or before the date", () => {
    expect(valueAt(RATE, "2022-09-13")).toBe(0.75);
    expect(valueAt(RATE, "2022-09-14")).toBe(1.5);
  });

  it("returns null before the first point", () => {
    expect(valueAt(RATE, "2019-12-31")).toBeNull();
  });
});

describe("currentBoard", () => {
  it("picks the six speakers who spoke most recently", () => {
    const speakers = [
      speaker("Former member", "2026-05-27"),
      ...["A", "B", "C", "D", "E", "F"].map((name, i) => speaker(name, `2026-11-0${i + 1}`)),
    ];
    expect(currentBoard(speakers)).toEqual(["F", "E", "D", "C", "B", "A"]);
  });
});

describe("speakerColorIndex", () => {
  const ranking = ["A", "B", "C", "D", "E", "F", "G"];

  it("gives the six most recently active speakers their own colour slot", () => {
    expect(speakerColorIndex("A", ranking)).toBe(0);
    expect(speakerColorIndex("F", ranking)).toBe(5);
  });

  it("gives everyone else the neutral colour", () => {
    expect(speakerColorIndex("G", ranking)).toBeNull();
    expect(speakerColorIndex("Unknown", ranking)).toBeNull();
  });
});

describe("speakersByRecency", () => {
  it("sorts names by last speech, most recent first", () => {
    const speakers = [speaker("Old", "2010-01-01"), speaker("New", "2026-01-01")];
    expect(speakersByRecency(speakers)).toEqual(["New", "Old"]);
  });
});

describe("resolveSpeakers", () => {
  const speakers = [speaker("Christine Lagarde", "2026-11-30")];

  it("resolves each selection mode", () => {
    expect(resolveSpeakers({ mode: "all" }, speakers)).toBe("all");
    expect(resolveSpeakers({ mode: "current" }, speakers)).toEqual(["Christine Lagarde"]);
    expect(resolveSpeakers({ mode: "custom", names: ["X"] }, speakers)).toEqual(["X"]);
  });
});

describe("buildLanes", () => {
  const RANKING = ["Christine Lagarde", "Philip R. Lane", "Isabel Schnabel"];
  const ids = (lane: { speeches: SpeechTimelineItem[] }) => lane.speeches.map((s) => s.id);

  it("makes one lane per speaker, in selection order", () => {
    const lanes = buildLanes(SPEECHES, OPEN, ["Philip R. Lane", "Christine Lagarde"], RANKING);
    expect(lanes.map((lane) => [lane.label, ids(lane)])).toEqual([
      ["Philip R. Lane", [2, 3]],
      ["Christine Lagarde", [1, 3]], // Speech 3 is joint: it appears in both lanes.
    ]);
  });

  it("keeps each speaker's colour when the selection changes", () => {
    const both = buildLanes(SPEECHES, OPEN, ["Christine Lagarde", "Philip R. Lane"], RANKING);
    const laneOnly = buildLanes(SPEECHES, OPEN, ["Philip R. Lane"], RANKING);
    expect(both.map((lane) => lane.colorIndex)).toEqual([0, 1]);
    expect(laneOnly.map((lane) => lane.colorIndex)).toEqual([1]);
  });

  it("keeps a selected speaker's lane even when it is empty", () => {
    const lanes = buildLanes(SPEECHES, OPEN, ["Nobody"], RANKING);
    expect(lanes).toEqual([{ label: "Nobody", combined: false, colorIndex: null, speeches: [] }]);
  });

  it("filters speeches by date range", () => {
    const range = { from: "2022-01-01", to: "2022-12-31" };
    const [lagarde] = buildLanes(SPEECHES, range, ["Christine Lagarde"], RANKING);
    expect(ids(lagarde)).toEqual([3]);
  });

  it("puts every speech in one combined lane for all speakers", () => {
    const lanes = buildLanes(SPEECHES, OPEN, "all", RANKING);
    expect(lanes).toHaveLength(1);
    expect(lanes[0].combined).toBe(true);
    expect(ids(lanes[0])).toEqual([1, 2, 3, 4]);
  });

  it("returns no lanes when no speaker is selected", () => {
    expect(buildLanes(SPEECHES, OPEN, [], RANKING)).toEqual([]);
  });
});

describe("resolveXRange", () => {
  const dates = ["2001-05-01", "1999-01-01", "2026-12-06"];

  it("uses the view range when it is set", () => {
    expect(resolveXRange({ from: "2022-01-01", to: "2023-12-31" }, dates)).toEqual({
      min: "2022-01-01",
      max: "2023-12-31",
    });
  });

  it("falls back to the data for open ends", () => {
    expect(resolveXRange({ from: "2022-01-01", to: null }, dates)).toEqual({
      min: "2022-01-01",
      max: "2026-12-06",
    });
    expect(resolveXRange(OPEN, dates).min).toBe("1999-01-01");
  });
});
