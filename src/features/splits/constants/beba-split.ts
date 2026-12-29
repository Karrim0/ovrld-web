import type { ImportedPlan, ImportedPlanExercise, SplitDayWithDetails } from "../types";

export const BEBA_SPLIT_KEY = "beba_split_4" as const;

export const BEBA_SPLIT_UPPER_EXERCISES: ImportedPlanExercise[] = [
  { name: "Close-Grip Lat Pulldown", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Close Grip Seated Row", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "T-Bar Row Machine", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Incline Dumbbell Chest Press", primaryMuscle: "chest", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Flat Machine Chest Fly", primaryMuscle: "chest", sets: 1, repsMin: 10, repsMax: 12 },
  { name: "Cable Rear-Delt Fly", primaryMuscle: "shoulders", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Dumbbell Bicep Curl", primaryMuscle: "biceps", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Rope Hammer Curl", primaryMuscle: "biceps", sets: 1, repsMin: 10, repsMax: 12 },
  { name: "Triceps Pushdown", primaryMuscle: "triceps", sets: 2, repsMin: 10, repsMax: 12 },
  { name: "Dead Bug", primaryMuscle: "core", sets: 2, repsMin: 12, repsMax: 16 },
];

export const BEBA_SPLIT_LOWER_A_EXERCISES: ImportedPlanExercise[] = [
  { name: "Hip Thrust", primaryMuscle: "glutes", sets: 3, repsMin: 8, repsMax: 12 },
  { name: "Romanian Deadlift", primaryMuscle: "hamstrings", sets: 3, repsMin: 8, repsMax: 10 },
  { name: "Leg Press Machine", primaryMuscle: "quads", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Lying Leg Curl", primaryMuscle: "hamstrings", sets: 2, repsMin: 10, repsMax: 12 },
  { name: "Leg Abduction", primaryMuscle: "glutes", sets: 3, repsMin: 12, repsMax: 15 },
  { name: "Back Extension", primaryMuscle: "back", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Calf Raises", primaryMuscle: "calves", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Flexion", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Extension", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
];

export const BEBA_SPLIT_LOWER_B_EXERCISES: ImportedPlanExercise[] = [
  { name: "Hip Thrust", primaryMuscle: "glutes", sets: 3, repsMin: 10, repsMax: 12 },
  { name: "Bulgarian Split Squat", primaryMuscle: "glutes", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Cable Glute Kickback", primaryMuscle: "glutes", sets: 3, repsMin: 12, repsMax: 15 },
  { name: "Seated Leg Curl", primaryMuscle: "hamstrings", sets: 2, repsMin: 10, repsMax: 12 },
  { name: "Leg Extension", primaryMuscle: "quads", sets: 2, repsMin: 10, repsMax: 12 },
  { name: "Leg Adduction", primaryMuscle: "quads", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Leg Abduction", primaryMuscle: "glutes", sets: 3, repsMin: 12, repsMax: 15 },
  { name: "Calf Raises", primaryMuscle: "calves", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Flexion", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Extension", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
];

export const BEBA_SPLIT_PLAN: ImportedPlan = {
  title: "Beba Split",
  warnings: [],
  days: [
    {
      weekday: "saturday",
      workoutType: "legs",
      title: "Lower A",
      focus: "Glutes · Hamstrings · Grip",
      iconKey: "flame",
      colorKey: "emerald",
      notes: "Hip Thrust + RDL + Leg Press (الرجل فوق شوية) + Abduction + ساعد.",
      exercises: BEBA_SPLIT_LOWER_A_EXERCISES,
    },
    {
      weekday: "sunday",
      workoutType: "custom",
      title: "Upper A",
      focus: "Back · Chest · Arms · Core",
      iconKey: "dumbbell",
      colorKey: "indigo",
      notes: "أبر متوازن لحماية المفاصل والضهر مع تطور اللوور + كور عميق (Dead Bug).",
      exercises: BEBA_SPLIT_UPPER_EXERCISES,
    },
    {
      weekday: "monday",
      workoutType: "rest",
      title: "Rest",
      focus: "Recovery",
      iconKey: "moon",
      colorKey: "blue",
      notes: "",
      exercises: [],
    },
    {
      weekday: "tuesday",
      workoutType: "legs",
      title: "Lower B",
      focus: "Glutes · Quads · Grip",
      iconKey: "flame",
      colorKey: "violet",
      notes: "Hip Thrust + Bulgarian Split Squat + Cable Kickback + Abduction + ساعد.",
      exercises: BEBA_SPLIT_LOWER_B_EXERCISES,
    },
    {
      weekday: "wednesday",
      workoutType: "custom",
      title: "Upper B",
      focus: "Back · Chest · Arms · Core",
      iconKey: "dumbbell",
      colorKey: "amber",
      notes: "نفس تمارين Upper A وتقدر تعدّل أي يوم مستقل في أي وقت.",
      exercises: BEBA_SPLIT_UPPER_EXERCISES,
    },
    {
      weekday: "thursday",
      workoutType: "rest",
      title: "Rest",
      focus: "Recovery",
      iconKey: "moon",
      colorKey: "blue",
      notes: "",
      exercises: [],
    },
    {
      weekday: "friday",
      workoutType: "rest",
      title: "Rest",
      focus: "Recovery",
      iconKey: "moon",
      colorKey: "blue",
      notes: "",
      exercises: [],
    },
  ],
};

export function isBebaSplitActive(days: SplitDayWithDetails[]): boolean {
  const training = days.filter((day) => day.workoutType !== "rest");
  if (training.length !== 4) return false;
  const titles = new Set(training.map((day) => (day.displayName ?? "").trim().toLowerCase()));
  if (titles.has("lower a") && titles.has("upper a") && titles.has("lower b") && titles.has("upper b")) {
    return true;
  }
  const allExerciseNames = new Set(
    training.flatMap((day) => day.exercises.map((item) => item.exercise.name.trim().toLowerCase())),
  );
  return (
    allExerciseNames.has("hip thrust") &&
    allExerciseNames.has("wrist flexion") &&
    allExerciseNames.has("dead bug")
  );
}
