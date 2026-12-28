import { describe, expect, it } from "vitest";
import type { SplitDayWithDetails } from "../types";
import { buildReorderedAllDayIds, resolveRotatingSplit } from "./rotation";

function makeDay(id: string, weekday: SplitDayWithDetails["weekday"], workoutType: SplitDayWithDetails["workoutType"]): SplitDayWithDetails {
  return {
    id,
    groupId: "g1",
    ownerUserId: "u1",
    weekday,
    workoutType,
    displayName: workoutType === "rest" ? "Rest" : id,
    focusLabel: "Focus",
    iconKey: workoutType === "rest" ? "moon" : "dumbbell",
    colorKey: "indigo",
    dayNotes: "",
    exercises: [],
  };
}

describe("rotation utils", () => {
  const week: SplitDayWithDetails[] = [
    makeDay("d-sat", "saturday", "legs"),
    makeDay("d-sun", "sunday", "custom"),
    makeDay("d-mon", "monday", "rest"),
    makeDay("d-tue", "tuesday", "legs"),
    makeDay("d-wed", "wednesday", "custom"),
    makeDay("d-thu", "thursday", "rest"),
    makeDay("d-fri", "friday", "rest"),
  ];

  it("picks the first training day when nothing was completed yet", () => {
    const resolved = resolveRotatingSplit(week, null);
    expect(resolved.items.map((item) => item.dayNumber)).toEqual([1, 2, 3, 4]);
    expect(resolved.upNextDay?.id).toBe("d-sat");
    expect(resolved.upNextIndex).toBe(0);
    expect(resolved.restDays).toHaveLength(3);
  });

  it("advances to the next training day and wraps around after the last one", () => {
    expect(resolveRotatingSplit(week, "d-sat").upNextDay?.id).toBe("d-sun");
    expect(resolveRotatingSplit(week, "d-sun").upNextDay?.id).toBe("d-tue");
    expect(resolveRotatingSplit(week, "d-wed").upNextDay?.id).toBe("d-sat");
  });

  it("handles empty training splits gracefully", () => {
    const restOnly = [makeDay("r1", "saturday", "rest")];
    const resolved = resolveRotatingSplit(restOnly, null);
    expect(resolved.items).toEqual([]);
    expect(resolved.upNextDay).toBeNull();
    expect(resolved.upNextIndex).toBe(-1);
  });

  it("always returns all 7 day ids with reordered training days first", () => {
    const reordered = buildReorderedAllDayIds(week, [week[3], week[0], week[1], week[4]]);
    expect(reordered).toHaveLength(7);
    expect(reordered.slice(0, 4)).toEqual(["d-tue", "d-sat", "d-sun", "d-wed"]);
    expect(new Set(reordered.slice(4))).toEqual(new Set(["d-mon", "d-thu", "d-fri"]));
  });
});
