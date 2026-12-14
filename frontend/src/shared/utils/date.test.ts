import { describe, expect, it } from "vitest";
import {
  formatDurationMinutes,
  formatGuatemalaTime,
  formatSpanishCompactDate,
  formatSpanishLongDate,
  guatemalaTodayIso,
  shiftIsoDate,
} from "./date";

describe("date utilities (America/Guatemala)", () => {
  it("resolves today in America/Guatemala across UTC midnight", () => {
    // 2026-12-14T05:30:00Z is still 2026-12-13 23:30 in Guatemala
    expect(guatemalaTodayIso(new Date("2026-12-14T05:30:00Z"))).toBe(
      "2026-12-13",
    );
    // 2026-12-14T06:00:00Z is 2026-12-14 00:00 in Guatemala
    expect(guatemalaTodayIso(new Date("2026-12-14T06:00:00Z"))).toBe(
      "2026-12-14",
    );
  });

  it("shifts ISO civil dates across month and year boundaries", () => {
    expect(shiftIsoDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftIsoDate("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("formats Guatemala time and duration accurately", () => {
    expect(formatGuatemalaTime("2026-12-14T05:30:00Z")).toBe("23:30");
    expect(
      formatDurationMinutes(
        "2026-12-13T08:00:00-06:00",
        "2026-12-13T08:30:00-06:00",
      ),
    ).toBe("30 min");
    expect(formatSpanishLongDate("2026-12-21")).toContain("2026");
    expect(formatSpanishCompactDate("2026-12-13")).toBe("Dom, 13 dic 2026");
  });
});
