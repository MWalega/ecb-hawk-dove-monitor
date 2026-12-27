/**
 * Pure functions that turn API data into what the chart draws. No React, no fetching, so they
 * are easy to test.
 */
import type { SpeakerSummary, SpeechTimelineItem } from "../api/types";
import type { DateRange } from "./presets";
import type { SpeakerSelection } from "./view";

/** One chart point: date ("YYYY-MM-DD") and value. */
export type Point = [date: string, value: number];

/** Speakers to draw: a list of names (one lane each) or "all" (one combined lane). */
export type ResolvedSpeakers = string[] | "all";

/** One row of the speech timeline. */
export interface Lane {
  label: string;
  /** True for the single lane that holds every speaker's speeches. */
  combined: boolean;
  /** Slot in the speaker palette; null means the neutral colour. */
  colorIndex: number | null;
  speeches: SpeechTimelineItem[];
}

/** The ECB Executive Board always has six members. */
export const BOARD_SIZE = 6;
/** Speaker colours in the palette: one for each of the most recently active speakers. */
export const SPEAKER_COLOR_COUNT = BOARD_SIZE;
export const ALL_SPEAKERS_LABEL = "All speakers";

export function toPoints(observations: { date: string; value: number }[]): Point[] {
  return observations.map(({ date, value }) => [date, value]);
}

/** True if `date` lies in the range; a null end means "no limit on this side". */
export function isInRange(date: string, range: DateRange): boolean {
  return (range.from === null || date >= range.from) && (range.to === null || date <= range.to);
}

/**
 * Points inside the range. For a step series (a rate that holds until the next change), the
 * value in effect is also carried to the range edges, so the line starts at `from` and runs to
 * `to` instead of starting at the first change inside the range.
 */
export function clipPoints(points: Point[], range: DateRange, step: boolean): Point[] {
  const inside = points.filter(([date]) => isInRange(date, range));
  if (!step) {
    return inside;
  }

  const result = [...inside];
  const { from, to } = range;
  const before = from === null ? undefined : points.findLast(([date]) => date < from);
  if (from !== null && before !== undefined && result[0]?.[0] !== from) {
    result.unshift([from, before[1]]);
  }

  const last = result.at(-1);
  const dataGoesOn = to !== null && points.some(([date]) => date > to);
  if (to !== null && dataGoesOn && last !== undefined && last[0] !== to) {
    result.push([to, last[1]]);
  }
  return result;
}

/** The latest value on or before `date`, or null if the series starts later. */
export function valueAt(points: Point[], date: string): number | null {
  return points.findLast(([pointDate]) => pointDate <= date)?.[1] ?? null;
}

/** Speaker names, the one who spoke most recently first. */
export function speakersByRecency(speakers: SpeakerSummary[]): string[] {
  return speakers
    .toSorted((a, b) => b.last_speech_date.localeCompare(a.last_speech_date))
    .map((speaker) => speaker.name);
}

/**
 * The current Executive Board, worked out from the data: the six speakers who spoke most
 * recently. Limitation: a member who just left stays here until their successor speaks.
 */
export function currentBoard(speakers: SpeakerSummary[]): string[] {
  return speakersByRecency(speakers).slice(0, BOARD_SIZE);
}

/**
 * A speaker's colour slot. It depends on the speaker, not on their position in the selection,
 * so selecting or removing someone never repaints the others. The most recently active
 * speakers (by default the current Board) get the colours; everyone else the neutral one.
 */
export function speakerColorIndex(name: string, ranking: string[]): number | null {
  const rank = ranking.indexOf(name);
  return rank >= 0 && rank < SPEAKER_COLOR_COUNT ? rank : null;
}

export function resolveSpeakers(
  selection: SpeakerSelection,
  speakers: SpeakerSummary[],
): ResolvedSpeakers {
  switch (selection.mode) {
    case "all":
      return "all";
    case "current":
      return currentBoard(speakers);
    case "custom":
      return selection.names;
  }
}

/**
 * Timeline lanes for the speeches in the range: one lane per selected speaker (in selection
 * order, kept even when empty), or one combined lane for "all". A speech by several speakers
 * appears in each of their lanes. `ranking` is speakersByRecency(), for the colours.
 */
export function buildLanes(
  speeches: SpeechTimelineItem[],
  range: DateRange,
  speakers: ResolvedSpeakers,
  ranking: string[],
): Lane[] {
  const inRange = speeches.filter((speech) => isInRange(speech.date, range));
  if (speakers === "all") {
    return [{ label: ALL_SPEAKERS_LABEL, combined: true, colorIndex: null, speeches: inRange }];
  }
  return speakers.map((name) => ({
    label: name,
    combined: false,
    colorIndex: speakerColorIndex(name, ranking),
    speeches: inRange.filter((speech) => speech.speakers.includes(name)),
  }));
}

/**
 * The x-axis range of the chart. Both the line chart and the timeline must use the same one,
 * or they would not line up; an open end falls back to the earliest/latest date in the data.
 */
export function resolveXRange(range: DateRange, dates: string[]): { min: string; max: string } {
  const sorted = dates.toSorted();
  return {
    min: range.from ?? sorted[0] ?? "1999-01-01",
    max: range.to ?? sorted.at(-1) ?? "1999-01-01",
  };
}
