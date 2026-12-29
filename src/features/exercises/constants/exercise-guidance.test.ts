import { describe, expect, it } from "vitest";
import { getExerciseEffortHint, getExerciseVideoUrl } from "./exercise-guidance";

describe("exercise-guidance", () => {
  it("classifies core stability moves as strict control", () => {
    expect(getExerciseEffortHint("Dead Bug", 2).mode).toBe("control");
    expect(getExerciseEffortHint("Plank", 2).mode).toBe("control");
  });

  it("classifies heavy/spinal-loaded compounds as leaving 1-2 reps in reserve", () => {
    for (const name of [
      "Romanian Deadlift",
      "Bulgarian Split Squat",
      "Leg Press Machine",
      "Incline Dumbbell Chest Press",
      "Back Extension",
      "T-Bar Row Machine",
    ]) {
      expect(getExerciseEffortHint(name, 2).mode, name).toBe("rir_1_2");
    }
  });

  it("distinguishes single-set failure vs multi-set near failure for safe isolations", () => {
    const hipThrust = getExerciseEffortHint("Hip Thrust", 3);
    expect(hipThrust.mode).toBe("failure");
    expect(hipThrust.badgeEn).toBe("Near failure");
    expect(hipThrust.tipEn).toContain("0–1 RIR");

    const curl = getExerciseEffortHint("Dumbbell Bicep Curl", 1);
    expect(curl.mode).toBe("failure");
    expect(curl.badgeEn).toBe("To failure");
    expect(curl.tipEn).toContain("0 RIR");
  });

  it("builds an encoded YouTube tutorial search URL", () => {
    expect(getExerciseVideoUrl("Hip Thrust")).toBe(
      "https://www.youtube.com/results?search_query=Hip%20Thrust%20proper%20form%20tutorial",
    );
  });
});
