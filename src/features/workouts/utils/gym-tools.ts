import { STORAGE_KEYS } from "@/config/storage";

export const STANDARD_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export interface PlateBreakdown {
  barWeightKg: number;
  targetWeightKg: number;
  perSide: number[];
  totalAchievedKg: number;
  remainderKg: number;
}

export function calculateBarbellPlates(
  targetWeightKg: number,
  barWeightKg = 20,
): PlateBreakdown {
  const safeBar = Number.isFinite(barWeightKg) && barWeightKg >= 0 ? barWeightKg : 20;
  const safeTarget = Number.isFinite(targetWeightKg) && targetWeightKg >= 0 ? targetWeightKg : 0;

  if (safeTarget <= safeBar) {
    return {
      barWeightKg: safeBar,
      targetWeightKg: safeTarget,
      perSide: [],
      totalAchievedKg: safeBar,
      remainderKg: 0,
    };
  }

  let remainingPerSide = (safeTarget - safeBar) / 2;
  const perSide: number[] = [];

  for (const plate of STANDARD_PLATES_KG) {
    while (remainingPerSide + 0.0001 >= plate) {
      perSide.push(plate);
      remainingPerSide -= plate;
    }
  }

  const sideSum = perSide.reduce((sum, value) => sum + value, 0);
  const totalAchievedKg = Math.round((safeBar + sideSum * 2) * 100) / 100;
  const remainderKg = Math.max(0, Math.round((safeTarget - totalAchievedKg) * 100) / 100);

  return {
    barWeightKg: safeBar,
    targetWeightKg: safeTarget,
    perSide,
    totalAchievedKg,
    remainderKg,
  };
}

export interface WarmupSetPlan {
  weightKg: number;
  reps: number;
}

function roundToNearestIncrement(value: number, step = 2.5): number {
  return Math.round(value / step) * step;
}

export function generateWarmupSets(
  workingWeightKg: number,
  barWeightKg = 20,
): WarmupSetPlan[] {
  if (!Number.isFinite(workingWeightKg) || workingWeightKg <= 0) {
    return [
      { weightKg: 0, reps: 10 },
      { weightKg: 0, reps: 6 },
    ];
  }

  if (workingWeightKg <= 40) {
    const first = Math.max(0, roundToNearestIncrement(workingWeightKg * 0.5, 1));
    const second = Math.max(first, roundToNearestIncrement(workingWeightKg * 0.75, 1));
    return [
      { weightKg: first, reps: 8 },
      { weightKg: second, reps: 4 },
    ];
  }

  const first = Math.max(barWeightKg, roundToNearestIncrement(workingWeightKg * 0.5, 2.5));
  const second = Math.max(first, roundToNearestIncrement(workingWeightKg * 0.75, 2.5));
  return [
    { weightKg: Math.min(first, workingWeightKg), reps: 8 },
    { weightKg: Math.min(second, workingWeightKg), reps: 4 },
  ];
}

export function readExerciseSetupNote(exerciseId: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(`${STORAGE_KEYS.exerciseNotePrefix}:${exerciseId}`) ?? "";
  } catch {
    return "";
  }
}

export function saveExerciseSetupNote(exerciseId: string, note: string): void {
  if (typeof window === "undefined") return;
  try {
    const key = `${STORAGE_KEYS.exerciseNotePrefix}:${exerciseId}`;
    const trimmed = note.trim().slice(0, 140);
    if (trimmed) {
      window.localStorage.setItem(key, trimmed);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors.
  }
}
