import { describe, expect, it } from "vitest";
import { calculateBarbellPlates, generateWarmupSets } from "./gym-tools";

describe("gym tools", () => {
  it("calculates exact barbell plates per side for standard weights", () => {
    expect(calculateBarbellPlates(100, 20)).toEqual({
      barWeightKg: 20,
      targetWeightKg: 100,
      perSide: [25, 15],
      totalAchievedKg: 100,
      remainderKg: 0,
    });

    expect(calculateBarbellPlates(82.5, 20)).toEqual({
      barWeightKg: 20,
      targetWeightKg: 82.5,
      perSide: [25, 5, 1.25],
      totalAchievedKg: 82.5,
      remainderKg: 0,
    });
  });

  it("returns empty plates when target is at or below bar weight", () => {
    const result = calculateBarbellPlates(20, 20);
    expect(result.perSide).toEqual([]);
    expect(result.totalAchievedKg).toBe(20);
    expect(result.remainderKg).toBe(0);
  });

  it("reports remainder when weight cannot be made with 1.25 kg minimum plates", () => {
    const result = calculateBarbellPlates(61, 20);
    expect(result.totalAchievedKg).toBe(60);
    expect(result.remainderKg).toBe(1);
  });

  it("generates two progressive warm-up sets", () => {
    expect(generateWarmupSets(100, 20)).toEqual([
      { weightKg: 50, reps: 8 },
      { weightKg: 75, reps: 4 },
    ]);
    expect(generateWarmupSets(30, 20)).toEqual([
      { weightKg: 15, reps: 8 },
      { weightKg: 23, reps: 4 },
    ]);
  });
});
