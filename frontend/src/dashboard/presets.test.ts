import { describe, expect, it } from "vitest";
import { activePreset, PRESETS } from "./presets";

const TODAY = "2026-12-18";

describe("presets", () => {
  it("last 5 years starts five years before today and stays open-ended", () => {
    const last5y = PRESETS.find((preset) => preset.id === "last5y")!;
    expect(last5y.range(TODAY)).toEqual({ from: "2021-12-18", to: null });
  });

  it("finds the preset matching a range", () => {
    expect(activePreset({ from: null, to: null }, TODAY)?.id).toBe("all");
    expect(activePreset({ from: "2022-01-01", to: "2023-12-31" }, TODAY)?.id).toBe("2022-2023");
  });

  it("returns null for a custom range", () => {
    expect(activePreset({ from: "2020-03-01", to: null }, TODAY)).toBeNull();
  });
});
