import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getExerciseImagePath } from "@/features/exercises/constants/exercise-media";
import {
  BEBA_SPLIT_LOWER_A_EXERCISES,
  BEBA_SPLIT_LOWER_B_EXERCISES,
  BEBA_SPLIT_PLAN,
  BEBA_SPLIT_UPPER_EXERCISES,
  isBebaSplitActive,
} from "./beba-split";
import type { SplitDayWithDetails } from "../types";

describe("Beba Split", () => {
  it("matches the exact 7-day Sat Lower A / Sun Upper A / Rest / Tue Lower B / Wed Upper B / Rest / Rest schedule", () => {
    expect(BEBA_SPLIT_PLAN.days).toHaveLength(7);
    expect(BEBA_SPLIT_PLAN.days.map((d) => [d.weekday, d.title, d.workoutType])).toEqual([
      ["saturday", "Lower A", "legs"],
      ["sunday", "Upper A", "custom"],
      ["monday", "Rest", "rest"],
      ["tuesday", "Lower B", "legs"],
      ["wednesday", "Upper B", "custom"],
      ["thursday", "Rest", "rest"],
      ["friday", "Rest", "rest"],
    ]);
  });

  it("has the exact updated exercise counts and set targets for Beba Split", () => {
    expect(BEBA_SPLIT_UPPER_EXERCISES).toHaveLength(15);
    expect(BEBA_SPLIT_UPPER_EXERCISES.every((ex) => ex.sets === 1)).toBe(true);
    expect(BEBA_SPLIT_LOWER_A_EXERCISES).toHaveLength(10);
    expect(BEBA_SPLIT_LOWER_A_EXERCISES.every((ex) => ex.sets === 2)).toBe(true);
    expect(BEBA_SPLIT_LOWER_B_EXERCISES).toHaveLength(10);
    expect(BEBA_SPLIT_LOWER_B_EXERCISES.every((ex) => ex.sets === 2)).toBe(true);
    expect(BEBA_SPLIT_LOWER_B_EXERCISES[0].name).toBe("Leg Press Machine");
    const upperNames = BEBA_SPLIT_UPPER_EXERCISES.map((ex) => ex.name);
    expect(upperNames).toContain("Cable Rear-Delt Fly");
    expect(upperNames).toContain("Dumbbell Bicep Curl");
    expect(upperNames).toContain("Plate Russian Twist");
  });

  it("resolves every single Beba Split exercise to an existing photo file in public/exercises/", () => {
    const uniqueNames = new Set(
      BEBA_SPLIT_PLAN.days.flatMap((day) => day.exercises.map((ex) => ex.name)),
    );
    expect(uniqueNames.size).toBe(27);

    for (const name of uniqueNames) {
      const imagePath = getExerciseImagePath(name);
      expect(imagePath, `Missing image mapping for ${name}`).toBeTruthy();
      const fullPath = path.join(process.cwd(), "public", imagePath!.replace(/^\//, ""));
      expect(fs.existsSync(fullPath), `Missing file for ${name}: ${fullPath}`).toBe(true);
    }
  });

  it("detects when Beba Split is already active", () => {
    const days: SplitDayWithDetails[] = BEBA_SPLIT_PLAN.days.map((day, idx) => ({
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
    expect(isBebaSplitActive(days)).toBe(true);
  });
});
