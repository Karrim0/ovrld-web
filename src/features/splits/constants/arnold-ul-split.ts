import type { ImportedPlan, ImportedPlanExercise, SplitDayWithDetails } from "../types";

export const ARNOLD_UL_SPLIT_KEY = "arnold_ul_5" as const;

export const ARNOLD_UL_CHEST_BACK_EXERCISES: ImportedPlanExercise[] = [
  { name: "Incline Chest Press", primaryMuscle: "chest", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Chest Press Machine", primaryMuscle: "chest", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Chest Fly", primaryMuscle: "chest", sets: 1, repsMin: 8, repsMax: 12, notes: "اختياري" },
  { name: "Wide Grip Lat Pulldown", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Iliac Lat Pulldown", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "T-Bar Row Machine", primaryMuscle: "back", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Dumbbell Shrug", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Y-Raises", primaryMuscle: "shoulders", sets: 2, repsMin: 10, repsMax: 15 },
];

export const ARNOLD_UL_LEGS_CORE_EXERCISES: ImportedPlanExercise[] = [
  { name: "Back Squat", primaryMuscle: "quads", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Leg Extension", primaryMuscle: "quads", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Lying Leg Curl", primaryMuscle: "hamstrings", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Leg Adduction", primaryMuscle: "quads", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Calf Raises", primaryMuscle: "calves", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Cable Crunch", primaryMuscle: "core", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Back Extension", primaryMuscle: "back", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Pallof Press", primaryMuscle: "core", sets: 2, repsMin: 10, repsMax: 15 },
];

export const ARNOLD_UL_SHOULDERS_ARMS_EXERCISES: ImportedPlanExercise[] = [
  { name: "Overhead Press", primaryMuscle: "shoulders", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Lateral Raises Machine", primaryMuscle: "shoulders", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Cable Rear-Delt Fly", primaryMuscle: "shoulders", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Preacher Curl Machine", primaryMuscle: "biceps", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Dumbbell Bicep Curl", primaryMuscle: "biceps", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Triceps Pushdown", primaryMuscle: "triceps", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Overhead Triceps Extension", primaryMuscle: "triceps", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Wrist Extension", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Flexion", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
];

export const ARNOLD_UL_UPPER_EXERCISES: ImportedPlanExercise[] = [
  { name: "Incline Chest Press", primaryMuscle: "chest", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Chest Press Machine", primaryMuscle: "chest", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Wide Grip Lat Pulldown", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Iliac Lat Pulldown", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "T-Bar Row Machine", primaryMuscle: "back", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Dumbbell Shrug", primaryMuscle: "back", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Preacher Curl Machine", primaryMuscle: "biceps", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Triceps Pushdown", primaryMuscle: "triceps", sets: 2, repsMin: 8, repsMax: 12 },
];

export const ARNOLD_UL_LOWER_EXERCISES: ImportedPlanExercise[] = [
  { name: "Y-Raises", primaryMuscle: "shoulders", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Wrist Extension", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Wrist Flexion", primaryMuscle: "biceps", sets: 2, repsMin: 12, repsMax: 15 },
  { name: "Leg Press Machine", primaryMuscle: "quads", sets: 2, repsMin: 6, repsMax: 10 },
  { name: "Seated Leg Curl", primaryMuscle: "hamstrings", sets: 2, repsMin: 8, repsMax: 12 },
  { name: "Walking Lunge", primaryMuscle: "quads", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Leg Extension", primaryMuscle: "quads", sets: 1, repsMin: 8, repsMax: 12 },
  { name: "Leg Adduction", primaryMuscle: "quads", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Cable Crunch", primaryMuscle: "core", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Back Extension", primaryMuscle: "back", sets: 2, repsMin: 10, repsMax: 15 },
  { name: "Pallof Press", primaryMuscle: "core", sets: 2, repsMin: 10, repsMax: 15 },
];

export const ARNOLD_UL_SPLIT_PLAN: ImportedPlan = {
  title: "Arnold + Upper / Lower",
  warnings: [],
  days: [
    {
      weekday: "saturday",
      workoutType: "custom",
      title: "Chest & Back",
      focus: "Chest · Back · Upper Traps · Y-Raises",
      iconKey: "flame",
      colorKey: "indigo",
      notes: "الفلاي اختياري (سِت واحدة). الإلياك بول داون أو أي شكل إكستنشن، والتي بار أو أي تمرين قفل لوحين الكتف زي كيلسو شراجز أو باربيل روو.",
      exercises: ARNOLD_UL_CHEST_BACK_EXERCISES,
    },
    {
      weekday: "sunday",
      workoutType: "legs",
      title: "Legs & Core",
      focus: "Quads · Hamstrings · Adductors · Core",
      iconKey: "zap",
      colorKey: "emerald",
      notes: "بالوف بريس أو أي حركة روتيشن للبطن والكور.",
      exercises: ARNOLD_UL_LEGS_CORE_EXERCISES,
    },
    {
      weekday: "monday",
      workoutType: "custom",
      title: "Shoulders & Arms",
      focus: "Shoulders · Arms · Forearms",
      iconKey: "dumbbell",
      colorKey: "amber",
      notes: "للكتف الخلفي هايبر إكستنشن أو هوريزونتال أبداكشن بالكابل.",
      exercises: ARNOLD_UL_SHOULDERS_ARMS_EXERCISES,
    },
    {
      weekday: "tuesday",
      workoutType: "rest",
      title: "Rest",
      focus: "Recovery",
      iconKey: "moon",
      colorKey: "blue",
      notes: "",
      exercises: [],
    },
    {
      weekday: "wednesday",
      workoutType: "custom",
      title: "Upper",
      focus: "Chest · Back · Upper Traps · Arms",
      iconKey: "dumbbell",
      colorKey: "violet",
      notes: "الإلياك بول داون أو أي شكل إكستنشن، والتي بار أو أي تمرين قفل لوحين الكتف زي كيلسو شراجز أو باربيل روو.",
      exercises: ARNOLD_UL_UPPER_EXERCISES,
    },
    {
      weekday: "thursday",
      workoutType: "legs",
      title: "Lower",
      focus: "Y-Raises · Forearms · Legs · Core",
      iconKey: "flame",
      colorKey: "rose",
      notes: "بداية سريعة بالواي ريزس والساعد، وبعدها رجل وكور. بالوف بريس أو أي حركة روتيشن.",
      exercises: ARNOLD_UL_LOWER_EXERCISES,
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

export function isArnoldUlSplitActive(days: SplitDayWithDetails[]): boolean {
  const training = days.filter((day) => day.workoutType !== "rest");
  if (training.length !== 5) return false;
  const titles = new Set(training.map((day) => (day.displayName ?? "").trim().toLowerCase()));
  if (
    titles.has("chest & back") &&
    titles.has("legs & core") &&
    titles.has("shoulders & arms") &&
    titles.has("upper") &&
    titles.has("lower")
  ) {
    return true;
  }
  const allExerciseNames = new Set(
    training.flatMap((day) => day.exercises.map((item) => item.exercise.name.trim().toLowerCase())),
  );
  return (
    allExerciseNames.has("iliac lat pulldown") &&
    allExerciseNames.has("pallof press") &&
    allExerciseNames.has("y-raises")
  );
}
