import { describe, expect, it } from "vitest";
import { calculateMovingAverage, calculateWeeklyWeightRate } from "./weight-stats";

describe("weight stats", () => {
  it("computes the 7-day moving average from readings within the latest window", () => {
    const avg = calculateMovingAverage([
      { measuredAt: "2026-12-01T10:00:00Z", weightKg: 80.0 }, // outside 7d window
      { measuredAt: "2026-12-20T10:00:00Z", weightKg: 70.0 },
      { measuredAt: "2026-12-23T10:00:00Z", weightKg: 71.0 },
      { measuredAt: "2026-12-26T10:00:00Z", weightKg: 72.0 },
    ], 7);
    expect(avg).toBe(71);
  });

  it("computes weekly weight change rate using linear regression", () => {
    const rate = calculateWeeklyWeightRate([
      { measuredAt: "2026-12-01T12:00:00Z", weightKg: 70.0 },
      { measuredAt: "2026-12-08T12:00:00Z", weightKg: 70.5 },
      { measuredAt: "2026-12-15T12:00:00Z", weightKg: 71.0 },
    ]);
    expect(rate).toBe(0.5);
  });

  it("returns null when data is insufficient", () => {
    expect(calculateMovingAverage([])).toBeNull();
    expect(calculateWeeklyWeightRate([{ measuredAt: "2026-12-20T12:00:00Z", weightKg: 70 }])).toBeNull();
    expect(calculateWeeklyWeightRate([
      { measuredAt: "2026-12-20T12:00:00Z", weightKg: 70 },
      { measuredAt: "2026-12-21T12:00:00Z", weightKg: 70.2 },
    ])).toBeNull();
  });
});
