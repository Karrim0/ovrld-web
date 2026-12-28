import type { ImportedPlan, ImportedPlanExercise, SplitDayWithDetails } from "../types";

export const BEBA_SPLIT_KEY = "beba_split_4" as const;

export const BEBA_SPLIT_UPPER_EXERCISES: ImportedPlanExercise[] = [
  { name: "Incline Dumbbell Chest Press", primaryMuscle: "chest", sets: 1, repsMin: 6, repsMax: 10 },
  { name: "Flat Machine Chest Fly", primaryMuscle: "chest", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Decline Machine Chest Press", primaryMuscle: "chest", sets: 1, repsMin: 6, repsMax: 10 },
  { name: "Wide Grip Lat Pulldown", primaryMuscle: "back", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Close Grip Seated Row", primaryMuscle: "back", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "T-Bar Row Machine", primaryMuscle: "back", sets: 1, repsMin: 6, repsMax: 10 },
  { name: "Dumbbell Front Raises", primaryMuscle: "shoulders", sets: 1, repsMin: 10, repsMax: 12 },
  { name: "Lateral Raises Machine", primaryMuscle: "shoulders", sets: 1, repsMin: 10, repsMax: 15 },
  { name: "Cable Rear-Delt Fly", primaryMuscle: "shoulders", sets: 1, repsMin: 10, repsMax: 15 },
  { name: "Dumbbell Bicep Curl", primaryMuscle: "biceps", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Rope Hammer Curl", primaryMuscle: "biceps", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Triceps Pushdown", primaryMuscle: "triceps", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Dumbbell Skull Crusher", primaryMuscle: "triceps", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Dumbbell Shrug", primaryMuscle: "back", sets: 1, repsMin: 10, repsMax: 15 },
  { name: "Plate Russian Twist", primaryMuscle: "core", sets: 1, repsMin: 16, repsMax: 20 },
];

export const BEBA_SPLIT_LOWER_A_EXERCISES: ImportedPlanExercise[] = [
  { name: "Leg Press Machine", primaryMuscle: "quads", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Lying Leg Curl", primaryMuscle: "hamstrings", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Leg Extension", primaryMuscle: "quads", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Leg Adduction", primaryMuscle: "quads", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Leg Abduction", primaryMuscle: "glutes", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Good Morning Squat", primaryMuscle: "hamstrings", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Calf Raises", primaryMuscle: "calves", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Wrist Flexion", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Extension", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Back Extension", primaryMuscle: "back", sets: 2, repsMin: 10, repsMax: 15 },
];

export const BEBA_SPLIT_LOWER_B_EXERCISES: ImportedPlanExercise[] = [
  { name: "Leg Press Machine", primaryMuscle: "quads", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Seated Leg Curl", primaryMuscle: "hamstrings", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Leg Extension", primaryMuscle: "quads", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Leg Adduction", primaryMuscle: "quads", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Leg Abduction", primaryMuscle: "glutes", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Hip Thrust", primaryMuscle: "glutes", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Calf Raises", primaryMuscle: "calves", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Wrist Flexion", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Extension", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Back Extension", primaryMuscle: "back", sets: 2, repsMin: 10, repsMax: 15 },
];

export const BEBA_SPLIT_PLAN: ImportedPlan = {
  title: "Beba Split",
  warnings: [],
  days: [
    {
      weekday: "saturday",
      workoutType: "legs",
      title: "Lower A",
      focus: "Quads · Hamstrings · Lower",
      iconKey: "flame",
      colorKey: "emerald",
      notes: "2 سِتات شاقة لكل تمرين. تقدر تعدّل أو تبدّل أي تمرين في أي وقت.",
      exercises: BEBA_SPLIT_LOWER_A_EXERCISES,
    },
    {
      weekday: "sunday",
      workoutType: "custom",
      title: "Upper A",
      focus: "Chest · Back · Shoulders · Arms",
      iconKey: "dumbbell",
      colorKey: "indigo",
      notes: "سِت واحدة عالية الشدة لكل تمرين. نفس ترتيب Upper B وتقدر تخصّص أي يوم.",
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
      focus: "Quads · Glutes · Hamstrings",
      iconKey: "flame",
      colorKey: "violet",
      notes: "2 سِتات شاقة لكل تمرين (Leg Press · Seated Curl · Hip Thrust).",
      exercises: BEBA_SPLIT_LOWER_B_EXERCISES,
    },
    {
      weekday: "wednesday",
      workoutType: "custom",
      title: "Upper B",
      focus: "Chest · Back · Shoulders · Arms",
      iconKey: "dumbbell",
      colorKey: "amber",
      notes: "نفس تمارين Upper A (سِت واحدة لكل تمرين) وتقدر تعدّلها مستقل لو حابب.",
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
    allExerciseNames.has("good morning squat") &&
    allExerciseNames.has("wrist flexion")
  );
}
