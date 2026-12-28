import { addDaysToDate, getTodayISODate, toISODateOnly } from "@/lib/dates";
import type { AppLanguage } from "@/lib/localization";
import { fetchBodyProgress, hasCircumference } from "@/features/body-progress/services/body-progress.service";
import { fetchWorkoutHistory } from "@/features/workouts/services/workout-session.service";
import type { ISODateOnlyString, ISODateString, UUID } from "@/types";
import { fetchGainModeProfile } from "./gain-mode.service";
import { fetchGainNutritionRange, summarizeNutritionDay } from "./nutrition.service";

export type GainHistoryEventType = "nutrition" | "weight" | "measurements" | "workout";

export interface GainHistoryEvent {
  id: string;
  type: GainHistoryEventType;
  date: ISODateOnlyString;
  timestamp: ISODateString;
  title: string;
  primary: string;
  secondary: string;
  meta: string[];
}

export interface GainHistorySnapshot {
  startDate: ISODateOnlyString;
  endDate: ISODateOnlyString;
  events: GainHistoryEvent[];
}

function numberText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export async function fetchGainHistory(
  userId: UUID,
  days = 90,
  language: AppLanguage = "ar",
): Promise<GainHistorySnapshot> {
  const ar = language === "ar";
  const endDate = getTodayISODate();
  const startDate = toISODateOnly(addDaysToDate(new Date(), -(Math.max(7, Math.min(days, 365)) - 1)));

  const [profile, body, nutritionEntries, workouts] = await Promise.all([
    fetchGainModeProfile(userId),
    fetchBodyProgress(userId),
    fetchGainNutritionRange(userId, startDate, endDate).catch(() => []),
    fetchWorkoutHistory(userId),
  ]);

  const events: GainHistoryEvent[] = [];
  const targetCalories = profile?.calorieTargetKcal ?? null;
  const targetProtein = profile?.proteinTargetGrams ?? null;

  const nutritionDates = [...new Set(nutritionEntries.map((entry) => entry.loggedOn))];
  for (const date of nutritionDates) {
    const entries = nutritionEntries.filter((entry) => entry.loggedOn === date);
    const summary = summarizeNutritionDay(date, entries, targetCalories, targetProtein);
    const timestamp = entries.map((entry) => entry.createdAt).sort().at(-1) ?? `${date}T12:00:00.000Z`;
    events.push({
      id: `nutrition:${date}`,
      type: "nutrition",
      date,
      timestamp,
      title: ar ? "تسجيل الأكل" : "Food log",
      primary: `${summary.caloriesKcal.toLocaleString("en-US")} kcal`,
      secondary: ar ? `${numberText(summary.proteinGrams)}g بروتين` : `${numberText(summary.proteinGrams)}g protein`,
      meta: [
        ar
          ? `${entries.length} تسجيل${entries.length === 1 ? "" : "ات"}`
          : `${entries.length} entr${entries.length === 1 ? "y" : "ies"}`,
      ],
    });
  }

  for (const measurement of body.measurements) {
    const date = measurement.measuredAt.slice(0, 10);
    if (date < startDate || date > endDate) continue;
    const circumference = hasCircumference(measurement);
    const unitCm = ar ? "سم" : "cm";
    const circumferenceMeta = [
      measurement.waistCm == null ? null : `${ar ? "وسط" : "Waist"} ${numberText(measurement.waistCm)} ${unitCm}`,
      measurement.hipsCm == null ? null : `${ar ? "أرداف" : "Hips"} ${numberText(measurement.hipsCm)} ${unitCm}`,
      measurement.chestCm == null ? null : `${ar ? "صدر" : "Chest"} ${numberText(measurement.chestCm)} ${unitCm}`,
      measurement.thighCm == null ? null : `${ar ? "فخذ" : "Thigh"} ${numberText(measurement.thighCm)} ${unitCm}`,
    ].filter((value): value is string => Boolean(value));
    events.push({
      id: `body:${measurement.id}`,
      type: circumference ? "measurements" : "weight",
      date,
      timestamp: measurement.measuredAt,
      title: circumference ? (ar ? "قياسات الجسم" : "Body measurements") : (ar ? "الوزن" : "Weight"),
      primary: `${numberText(measurement.weightKg)} ${ar ? "كجم" : "kg"}`,
      secondary: circumference
        ? (ar ? "تحديث الوزن والقياسات" : "Weight & measurements updated")
        : (ar ? "قراءة وزن" : "Weigh-in"),
      meta: circumferenceMeta,
    });
  }

  for (const session of workouts) {
    const date = session.scheduledDate;
    if (date < startDate || date > endDate) continue;
    const completedSets = session.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.isCompleted).length, 0);
    const volume = session.exercises.reduce((sum, exercise) => sum + exercise.sets.reduce((inner, set) => inner + ((set.weightKg ?? 0) * (set.reps ?? 0)), 0), 0);
    events.push({
      id: `workout:${session.id}`,
      type: "workout",
      date,
      timestamp: session.completedAt ?? session.updatedAt,
      title: ar ? "تمرين مكتمل" : "Completed workout",
      primary: ar
        ? `${session.exercises.length} تمارين · ${completedSets} سِت`
        : `${session.exercises.length} exercises · ${completedSets} sets`,
      secondary: session.durationSeconds > 0
        ? (ar ? `${Math.round(session.durationSeconds / 60)} دقيقة` : `${Math.round(session.durationSeconds / 60)} min`)
        : (ar ? "اتسجل في Gym Mode" : "Logged in Gym Mode"),
      meta: volume > 0
        ? [`${Math.round(volume).toLocaleString("en-US")} ${ar ? "كجم" : "kg"} volume`]
        : [],
    });
  }

  events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return { startDate, endDate, events };
}
