import { describe, expect, it } from "vitest";
import { addYears, isIsoDate, localIsoDate, parseLocalDate } from "./isoDate";

describe("isIsoDate", () => {
  it("accepts real dates", () => {
    expect(isIsoDate("2024-02-29")).toBe(true);
  });

  it.each(["2023-02-30", "2023-13-01", "2023-1-01", "yesterday", ""])("rejects %j", (value) => {
    expect(isIsoDate(value)).toBe(false);
  });
});

describe("addYears", () => {
  it("moves the date back by whole years", () => {
    expect(addYears("2026-12-18", -5)).toBe("2021-12-18");
  });

  it("turns 29 February into 1 March in a non-leap year", () => {
    expect(addYears("2024-02-29", -1)).toBe("2023-03-01");
  });
});

describe("localIsoDate and parseLocalDate", () => {
  it("reads the local calendar day, whatever the time zone", () => {
    expect(localIsoDate(new Date(2022, 0, 1))).toBe("2022-01-01");
  });

  it("creates local midnight", () => {
    expect(parseLocalDate("2022-01-31")).toEqual(new Date(2022, 0, 31));
  });

  it.each(["2024-02-29", "2023-03-26", "2022-12-31"])("round-trips %s", (value) => {
    expect(localIsoDate(parseLocalDate(value))).toBe(value);
  });
});
