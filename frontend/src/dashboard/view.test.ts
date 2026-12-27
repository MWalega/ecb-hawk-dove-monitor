import { describe, expect, it } from "vitest";
import { applyViewPatch, DEFAULT_VIEW, parseView, serializeView, type DashboardView } from "./view";

const parse = (query: string) => parseView(new URLSearchParams(query));

describe("parseView", () => {
  it("returns the default view for an empty URL", () => {
    expect(parse("")).toEqual(DEFAULT_VIEW);
  });

  it("reads every part of the view", () => {
    expect(
      parse("from=2022-01-01&to=2023-12-31&speaker=Christine+Lagarde&speaker=Philip+Lane&hide=dfr"),
    ).toEqual({
      from: "2022-01-01",
      to: "2023-12-31",
      speakers: { mode: "custom", names: ["Christine Lagarde", "Philip Lane"] },
      series: ["hicp"],
    });
  });

  it("ignores invalid dates and unknown series", () => {
    const view = parse("from=2023-02-30&to=soon&hide=gdp");
    expect(view.from).toBeNull();
    expect(view.to).toBeNull();
    expect(view.series).toEqual(["hicp", "dfr"]);
  });

  it("swaps a reversed date range", () => {
    const view = parse("from=2023-12-31&to=2022-01-01");
    expect([view.from, view.to]).toEqual(["2022-01-01", "2023-12-31"]);
  });

  it("reads the speaker modes", () => {
    expect(parse("speakers=all").speakers).toEqual({ mode: "all" });
    expect(parse("speakers=none").speakers).toEqual({ mode: "custom", names: [] });
    expect(parse("speaker=+&speaker=").speakers).toEqual({ mode: "current" });
  });

  it("drops duplicate speakers", () => {
    expect(parse("speaker=Philip+Lane&speaker=Philip+Lane").speakers).toEqual({
      mode: "custom",
      names: ["Philip Lane"],
    });
  });
});

describe("serializeView", () => {
  it("writes nothing for the default view", () => {
    expect(serializeView(DEFAULT_VIEW).toString()).toBe("");
  });

  it("keeps a speaker name with a comma intact", () => {
    const view: DashboardView = {
      ...DEFAULT_VIEW,
      speakers: { mode: "custom", names: ["Doe, Jane"] },
    };
    expect(parseView(serializeView(view)).speakers).toEqual(view.speakers);
  });

  it.each<[string, DashboardView]>([
    ["default", DEFAULT_VIEW],
    [
      "everything set",
      {
        from: "2019-01-01",
        to: "2020-06-30",
        speakers: { mode: "custom", names: ["Mario Draghi"] },
        series: ["dfr"],
      },
    ],
    ["all speakers, no series", { ...DEFAULT_VIEW, speakers: { mode: "all" }, series: [] }],
    ["no speakers", { ...DEFAULT_VIEW, speakers: { mode: "custom", names: [] } }],
  ])("round-trips through the URL: %s", (_name, view) => {
    expect(parseView(serializeView(view))).toEqual(view);
  });
});

describe("applyViewPatch", () => {
  it("changes only the given fields", () => {
    const view = applyViewPatch(DEFAULT_VIEW, { from: "2022-01-01" });
    expect(view).toEqual({ ...DEFAULT_VIEW, from: "2022-01-01" });
  });

  it("validates the result", () => {
    const view = applyViewPatch(DEFAULT_VIEW, {
      from: "2024-01-01",
      to: "2023-01-01",
      series: ["dfr", "gdp" as never, "hicp"],
    });
    expect([view.from, view.to]).toEqual(["2023-01-01", "2024-01-01"]);
    expect(view.series).toEqual(["hicp", "dfr"]);
  });
});
