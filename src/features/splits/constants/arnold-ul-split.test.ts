import { describe, expect, it } from "vitest";
import {
  ARNOLD_UL_CHEST_BACK_EXERCISES,
  ARNOLD_UL_LEGS_CORE_EXERCISES,
  ARNOLD_UL_LOWER_EXERCISES,
  ARNOLD_UL_SHOULDERS_ARMS_EXERCISES,
  ARNOLD_UL_SPLIT_PLAN,
  ARNOLD_UL_UPPER_EXERCISES,
  isArnoldUlSplitActive,
} from "./arnold-ul-split";
import type { SplitDayWithDetails } from "../types";

const sumSets = (exercises: { sets: number }[]) =>
  exercises.reduce((total, exercise) => total + exercise.sets, 0);

describe("Arnold + Upper / Lower Split", () => {
  it("matches the exact 7-day Sat Chest & Back / Sun Legs & Core / Mon Shoulders & Arms / Tue Rest / Wed Upper / Thu Lower / Fri Rest schedule", () => {
    expect(ARNOLD_UL_SPLIT_PLAN.days).toHaveLength(7);
    expect(ARNOLD_UL_SPLIT_PLAN.days.map((day) => [day.weekday, day.title, day.workoutType])).toEqual([
      ["saturday", "Chest & Back", "custom"],
      ["sunday", "Legs & Core", "legs"],
      ["monday", "Shoulders & Arms", "custom"],
      ["tuesday", "Rest", "rest"],
      ["wednesday", "Upper", "custom"],
      ["thursday", "Lower", "legs"],
      ["friday", "Rest", "rest"],
    ]);
  });

  it("matches the exact exercise counts and working set totals for every day", () => {
    expect(ARNOLD_UL_SPLIT_PLAN.days.map((day) => day.exercises.length)).toEqual([8, 8, 9, 0, 8, 11, 0]);
    expect(ARNOLD_UL_SPLIT_PLAN.days.map((day) => sumSets(day.exercises))).toEqual([15, 16, 16, 0, 16, 20, 0]);

    const chestBackFly = ARNOLD_UL_CHEST_BACK_EXERCISES.find((exercise) => exercise.name === "Chest Fly");
    expect(chestBackFly).toMatchObject({ sets: 1, notes: "اختياري" });

    expect(ARNOLD_UL_LEGS_CORE_EXERCISES.every((exercise) => exercise.sets === 2)).toBe(true);

    const armsByName = Object.fromEntries(ARNOLD_UL_SHOULDERS_ARMS_EXERCISES.map((exercise) => [exercise.name, exercise]));
    expect(armsByName["Preacher Curl Machine"]?.sets).toBe(2);
    expect(armsByName["Dumbbell Bicep Curl"]?.sets).toBe(1);
    expect(armsByName["Triceps Pushdown"]?.sets).toBe(2);
    expect(armsByName["Overhead Triceps Extension"]?.sets).toBe(1);
    expect(armsByName["Wrist Extension"]?.sets).toBe(2);
    expect(armsByName["Wrist Flexion"]?.sets).toBe(2);

    expect(ARNOLD_UL_UPPER_EXERCISES.every((exercise) => exercise.sets === 2)).toBe(true);

    const lowerByName = Object.fromEntries(ARNOLD_UL_LOWER_EXERCISES.map((exercise) => [exercise.name, exercise]));
    expect(lowerByName["Walking Lunge"]?.sets).toBe(1);
    expect(lowerByName["Leg Extension"]?.sets).toBe(1);
    expect(lowerByName["Y-Raises"]?.sets).toBe(2);
    expect(lowerByName["Pallof Press"]?.sets).toBe(2);
  });

  it("detects when Arnold + Upper / Lower is active", () => {
    const days: SplitDayWithDetails[] = ARNOLD_UL_SPLIT_PLAN.days.map((day, idx) => ({
      id: `d-${idx}`,
      groupId: "g1",
      ownerUserId: "u1",
      weekday: day.weekday,
      workoutType: day.workoutType,
      displayName: day.title,
      focusLabel: day.focus,
      iconKey: day.iconKey,
      colorKey: day.colorKey,
      dayNotes: day.notes,
      exercises: [],
    }));
    expect(isArnoldUlSplitActive(days)).toBe(true);
    expect(isArnoldUlSplitActive(days.slice(0, 4))).toBe(false);
  });
});
