import { WEEKDAYS_STARTING_SATURDAY } from "@/constants/schedule";
import type { UUID } from "@/types";
import type { SplitDayWithDetails } from "../types";

export type SplitScheduleMode = "rotating" | "weekly";

export interface RotatingSplitItem {
  dayNumber: number;
  day: SplitDayWithDetails;
  isUpNext: boolean;
  isLastCompleted: boolean;
}

export interface ResolvedRotatingSplit {
  items: RotatingSplitItem[];
  trainingDays: SplitDayWithDetails[];
  restDays: SplitDayWithDetails[];
  upNextDay: SplitDayWithDetails | null;
  upNextIndex: number;
  lastCompletedIndex: number;
}

export function getOrderedSplitDays(days: SplitDayWithDetails[]): SplitDayWithDetails[] {
  return [...days].sort(
    (a, b) =>
      WEEKDAYS_STARTING_SATURDAY.indexOf(a.weekday) -
      WEEKDAYS_STARTING_SATURDAY.indexOf(b.weekday),
  );
}

export function resolveRotatingSplit(
  days: SplitDayWithDetails[],
  lastCompletedSplitDayId: UUID | null,
): ResolvedRotatingSplit {
  const ordered = getOrderedSplitDays(days);
  const trainingDays = ordered.filter((day) => day.workoutType !== "rest");
  const restDays = ordered.filter((day) => day.workoutType === "rest");

  if (trainingDays.length === 0) {
    return {
      items: [],
      trainingDays,
      restDays,
      upNextDay: null,
      upNextIndex: -1,
      lastCompletedIndex: -1,
    };
  }

  const lastCompletedIndex = lastCompletedSplitDayId
    ? trainingDays.findIndex((day) => day.id === lastCompletedSplitDayId)
    : -1;
  const upNextIndex =
    lastCompletedIndex >= 0
      ? (lastCompletedIndex + 1) % trainingDays.length
      : 0;

  const items: RotatingSplitItem[] = trainingDays.map((day, index) => ({
    dayNumber: index + 1,
    day,
    isUpNext: index === upNextIndex,
    isLastCompleted: index === lastCompletedIndex,
  }));

  return {
    items,
    trainingDays,
    restDays,
    upNextDay: trainingDays[upNextIndex] ?? null,
    upNextIndex,
    lastCompletedIndex,
  };
}

/**
 * Packs the active training days first, followed by remaining rest slots.
 * Always returns all 7 day IDs so `reorder_personal_split_days` stays valid.
 */
export function buildReorderedAllDayIds(
  allDays: SplitDayWithDetails[],
  newTrainingOrder: SplitDayWithDetails[],
): UUID[] {
  const trainingIds = new Set(newTrainingOrder.map((day) => day.id));
  const remaining = getOrderedSplitDays(allDays).filter((day) => !trainingIds.has(day.id));
  return [...newTrainingOrder, ...remaining].map((day) => day.id);
}
