import { describe, expect, it } from "vitest";
import { estimateMacroTargets, estimateProteinTarget } from "./gain-mode.service";

describe("macro targets", () => {
  it("calculates strong protein targets rounded to nearest 5 g", () => {
    expect(estimateProteinTarget(53)).toBe(105);
    expect(estimateProteinTarget(70)).toBe(135);
    expect(estimateProteinTarget(null)).toBeNull();
  });

  it("derives balanced carb and healthy-fat targets", () => {
    expect(estimateMacroTargets(2200, 105)).toEqual({
      carbsGrams: 310,
      fatGrams: 60,
    });
    expect(estimateMacroTargets(null, 105)).toBeNull();
    expect(estimateMacroTargets(2200, null)).toBeNull();
  });
});
