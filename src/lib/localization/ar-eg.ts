import type { MuscleGroup, Weekday, WorkoutType } from "@/types";
import type { AppLanguage } from "./runtime";

export const WEEKDAY_LABELS_AR: Record<Weekday, string> = {
  saturday: "السبت",
  sunday: "الأحد",
  monday: "الاثنين",
  tuesday: "الثلاثاء",
  wednesday: "الأربعاء",
  thursday: "الخميس",
  friday: "الجمعة",
};

export const WEEKDAY_LABELS_EN: Record<Weekday, string> = {
  saturday: "Saturday",
  sunday: "Sunday",
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
};

export const WEEKDAY_SHORT_LABELS_AR: Record<Weekday, string> = {
  saturday: "سبت",
  sunday: "أحد",
  monday: "اتنين",
  tuesday: "تلات",
  wednesday: "أربع",
  thursday: "خميس",
  friday: "جمعة",
};

export const WEEKDAY_SHORT_LABELS_EN: Record<Weekday, string> = {
  saturday: "Sat",
  sunday: "Sun",
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
};

export const WORKOUT_TYPE_LABELS_AR: Record<WorkoutType, string> = {
  push: "بوش",
  pull: "بول",
  legs: "رجل",
  rest: "راحة",
  custom: "مخصص",
};

export const WORKOUT_TYPE_LABELS_EN: Record<WorkoutType, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Legs",
  rest: "Rest",
  custom: "Custom",
};

export function weekdayLabel(day: Weekday, language: AppLanguage = "ar"): string {
  return language === "ar" ? WEEKDAY_LABELS_AR[day] : WEEKDAY_LABELS_EN[day];
}

export function weekdayShortLabel(day: Weekday, language: AppLanguage = "ar"): string {
  return language === "ar" ? WEEKDAY_SHORT_LABELS_AR[day] : WEEKDAY_SHORT_LABELS_EN[day];
}

export function workoutTypeLabel(type: WorkoutType, language: AppLanguage = "ar"): string {
  return language === "ar" ? WORKOUT_TYPE_LABELS_AR[type] : WORKOUT_TYPE_LABELS_EN[type];
}

export function formatLocalizedDate(
  value: Date | string,
  language: AppLanguage = "ar",
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = typeof value === "string" ? new Date(`${value.slice(0, 10)}T12:00:00`) : value;
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", options ?? {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateArEg(
  value: Date | string,
  options?: Intl.DateTimeFormatOptions,
  language: AppLanguage = "ar",
): string {
  return formatLocalizedDate(value, language, options);
}

export function formatLocalizedRelativeTime(
  value: Date | string,
  language: AppLanguage = "ar",
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSeconds);
  const formatter = new Intl.RelativeTimeFormat(language === "ar" ? "ar-EG" : "en-US", { numeric: "auto" });

  if (abs < 60) return formatter.format(diffSeconds, "second");
  if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 86400) return formatter.format(Math.round(diffSeconds / 3600), "hour");
  if (abs < 604800) return formatter.format(Math.round(diffSeconds / 86400), "day");
  return formatter.format(Math.round(diffSeconds / 604800), "week");
}

export function formatRelativeTimeArEg(value: Date | string, language: AppLanguage = "ar"): string {
  return formatLocalizedRelativeTime(value, language);
}

export function setsLabel(count: number, language: AppLanguage = "ar"): string {
  if (language === "en") return `${count} ${count === 1 ? "set" : "sets"}`;
  if (count === 1) return "سِت واحدة";
  if (count === 2) return "سِتين";
  return `${count} سِتات`;
}

export function repsLabel(count: number, language: AppLanguage = "ar"): string {
  if (language === "en") return `${count} ${count === 1 ? "rep" : "reps"}`;
  if (count === 1) return "عدة واحدة";
  if (count === 2) return "عدتين";
  return `${count} عدات`;
}

export function exercisesLabel(count: number, language: AppLanguage = "ar"): string {
  if (language === "en") return `${count} ${count === 1 ? "exercise" : "exercises"}`;
  if (count === 1) return "تمرين واحد";
  if (count === 2) return "تمرينين";
  return `${count} تمارين`;
}

export const MUSCLE_LABELS_AR: Record<MuscleGroup, string> = {
  chest: "الصدر",
  back: "الضهر",
  shoulders: "الكتف",
  biceps: "الباي",
  triceps: "التراي",
  quads: "فخذ أمامي",
  hamstrings: "فخذ خلفي",
  glutes: "المؤخرة",
  calves: "السمانة",
  core: "البطن والكور",
};

export const MUSCLE_LABELS_EN: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  core: "Core",
};

const EXERCISE_NAMES_AR: Record<string, string> = {
  "bench press": "بنش بريس",
  "incline chest press": "إنكلاين شيست بريس",
  "chest press machine": "شيست بريس جهاز",
  "incline dumbbell press": "بنش عالي دمبل",
  "chest fly": "تفتيح صدر",
  "overhead press": "ضغط كتف فوق الرأس",
  "lateral raise": "رفرفة جانبي",
  "triceps pushdown": "تراي بالكابل لتحت",
  dips: "متوازي",
  "lat pulldown": "سحب عالي",
  "iliac lat pulldown": "إلياك لات بول داون",
  "y-raises": "واي ريزس (Y-Raises)",
  "pallof press": "بالوف بريس (Pallof Press)",
  "overhead triceps extension": "تراي أوفر هيد",
  "pull-up": "عقلة",
  "pull up": "عقلة",
  "barbell row": "تجديف بار",
  "seated cable row": "تجديف كابل قاعد",
  "face pull": "فيس بول",
  "barbell curl": "باي بار",
  "hammer curl": "هامر كيرل",
  "rear delt fly": "تفتيح كتف خلفي",
  "back squat": "سكوات بار خلفي",
  "leg press": "ليج بريس",
  "romanian deadlift": "ديدليفت روماني",
  "leg extension": "فرد رجل",
  "leg curl": "خلفيات رجل",
  "hip thrust": "هيب ثرست",
  "standing calf raise": "سمانة واقف",
  "walking lunge": "لانجز مشي",
  "cable crunch": "بطن كابل",
  "incline dumbbell chest press": "بنش عالي دمبل",
  "flat machine chest fly": "تفتيح صدر جهاز",
  "decline machine chest press": "بنش سفلي جهاز",
  "wide grip lat pulldown": "سحب عالي واسع",
  "wide-grip lat pulldown": "سحب عالي واسع",
  "wide-grip lat pulldown machine": "سحب عالي واسع جهاز",
  "close-grip lat pulldown": "سحب عالي قبضة ضيقة",
  "close grip seated row": "تجديف أرضي قبضة ضيقة",
  "t-bar row machine": "تجديف تي بار جهاز",
  "t-bar row": "تجديف تي بار",
  "dumbbell front raises": "رفرفة أمامي دمبل",
  "lateral raises machine": "رفرفة جانبي جهاز",
  "machine lateral raise": "رفرفة جانبي جهاز",
  "rear-delt fly machine": "تفتيح كتف خلفي جهاز",
  "cable rear-delt fly": "تفتيح كتف خلفي بالكابل",
  "preacher curl machine": "باي ارتكاز جهاز (بريتشر)",
  "dumbbell preacher curl": "باي ارتكاز دمبل (بريتشر)",
  "dumbbell bicep curl": "باي كيرل دمبل",
  "rope hammer curl": "هامر كيرل بالحبل",
  "single-arm triceps pushdown": "تراي كابل يد واحدة",
  "dumbbell skull crusher": "تراي سكل كراشر دمبل",
  "dumbbell shrug": "ترابيس دمبل (شراج)",
  "dead bug": "ديد باج (كور عميق)",
  "leg press machine": "ليج بريس جهاز",
  "lying leg curl": "خلفيات رجل نايم",
  "seated leg curl": "خلفيات رجل قاعد",
  "leg adduction": "ضامة رجل (أداكشن)",
  "hip adduction machine": "ضامة رجل جهاز",
  "leg abduction": "أبعاد رجل (أبداكشن)",
  "hip abduction": "أبعاد رجل (أبداكشن)",
  "good morning squat": "جود مورنينج سكوات",
  "calf raises": "سمانة",
  "leg press calf raise": "سمانة على الليج بريس",
  "wrist flexion": "ساعد داخلي (ثني الرسغ)",
  "wrist extension": "ساعد خارجي (فرد الرسغ)",
  "back extension": "قطنية (باك إكستنشن)",
  "hack squat machine": "هاك سكوات جهاز",
  "hack squat": "هاك سكوات",
  "bulgarian split squat": "بلغاريان سبليت سكوات",
  "cable glute kickback": "كيك باك جلوتس بالكابل",
  "kickback": "كيك باك جلوتس بالكابل",
};

const EXERCISE_NAMES_EN: Record<string, string> = Object.entries(EXERCISE_NAMES_AR).reduce<Record<string, string>>(
  (acc, [en, ar]) => {
    if (!acc[ar]) {
      acc[ar] = en.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
    return acc;
  },
  {},
);

export function translateExerciseName(name: string, language: AppLanguage = "ar"): string {
  const trimmed = name.trim();
  if (language === "en") {
    return EXERCISE_NAMES_EN[trimmed] ?? trimmed;
  }
  return EXERCISE_NAMES_AR[trimmed.toLowerCase()] ?? trimmed;
}

export function muscleLabel(muscle: MuscleGroup | string, language: AppLanguage = "ar"): string {
  const map = language === "ar" ? MUSCLE_LABELS_AR : MUSCLE_LABELS_EN;
  return map[muscle as MuscleGroup] ?? muscle;
}

export function muscleLabelAr(muscle: MuscleGroup | string, language: AppLanguage = "ar"): string {
  return muscleLabel(muscle, language);
}

export const WORKOUT_STATUS_LABELS_AR: Record<string, string> = {
  planned: "متخطط لها",
  in_progress: "شغالة دلوقتي",
  completed: "خلصت",
  cancelled: "اتلغت",
};

export const WORKOUT_STATUS_LABELS_EN: Record<string, string> = {
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const PERSONAL_RECORD_TYPE_LABELS_AR: Record<string, string> = {
  max_weight: "أعلى وزن",
  max_reps: "أعلى عدات",
  max_volume: "أعلى حجم تمرين",
};

export const PERSONAL_RECORD_TYPE_LABELS_EN: Record<string, string> = {
  max_weight: "Max weight",
  max_reps: "Max reps",
  max_volume: "Max volume",
};

const WORKOUT_LABELS_AR: Record<string, string> = {
  "push day": "بوش",
  push: "بوش",
  "pull day": "بول",
  pull: "بول",
  "legs day": "رجل",
  legs: "رجل",
  "leg day": "رجل",
  "upper body": "أبر",
  upper: "أبر",
  "upper a": "أبر A",
  "upper b": "أبر B",
  "lower body": "لوور",
  lower: "لوور",
  "lower a": "لوور A",
  "lower b": "لوور B",
  "full body": "فل بادي",
  "chest & back": "بنج وظهر",
  "legs & core": "رجل وكور",
  "shoulders & arms": "كتف ودراع",
  "بنج وظهر": "بنج وظهر",
  "رجل وكور": "رجل وكور",
  "كتف ودراع": "كتف ودراع",
  "rest day": "راحة",
  recovery: "راحة",
  rest: "راحة",
  custom: "مخصص",
  "بوش": "بوش",
  "بول": "بول",
  "رجل": "رجل",
  "أبر": "أبر",
  "لوور": "لوور",
  "فل بادي": "فل بادي",
  "راحة": "راحة",
  "مخصص": "مخصص",
};

const WORKOUT_LABELS_EN: Record<string, string> = {
  "push day": "Push",
  push: "Push",
  "بوش": "Push",
  "pull day": "Pull",
  pull: "Pull",
  "بول": "Pull",
  "legs day": "Legs",
  legs: "Legs",
  "leg day": "Legs",
  "رجل": "Legs",
  "upper body": "Upper",
  upper: "Upper",
  "upper a": "Upper A",
  "upper b": "Upper B",
  "أبر": "Upper",
  "أبر a": "Upper A",
  "أبر b": "Upper B",
  "lower body": "Lower",
  lower: "Lower",
  "lower a": "Lower A",
  "lower b": "Lower B",
  "لوور": "Lower",
  "لوور a": "Lower A",
  "لوور b": "Lower B",
  "full body": "Full Body",
  "فل بادي": "Full Body",
  "chest & back": "Chest & Back",
  "بنج وظهر": "Chest & Back",
  "legs & core": "Legs & Core",
  "رجل وكور": "Legs & Core",
  "shoulders & arms": "Shoulders & Arms",
  "كتف ودراع": "Shoulders & Arms",
  "rest day": "Rest",
  recovery: "Recovery",
  rest: "Rest",
  "راحة": "Rest",
  custom: "Custom",
  "مخصص": "Custom",
};

export function translateWorkoutLabel(
  label: string | null | undefined,
  language: AppLanguage = "ar",
): string {
  if (!label) return "";
  const key = label.trim().toLowerCase();
  return (language === "ar" ? WORKOUT_LABELS_AR[key] : WORKOUT_LABELS_EN[key]) ?? label;
}

export function workoutStatusLabel(status: string, language: AppLanguage = "ar"): string {
  return (language === "ar" ? WORKOUT_STATUS_LABELS_AR[status] : WORKOUT_STATUS_LABELS_EN[status]) ?? status;
}

export function workoutStatusLabelAr(status: string, language: AppLanguage = "ar"): string {
  return workoutStatusLabel(status, language);
}

export function personalRecordTypeLabel(type: string, language: AppLanguage = "ar"): string {
  return (language === "ar" ? PERSONAL_RECORD_TYPE_LABELS_AR[type] : PERSONAL_RECORD_TYPE_LABELS_EN[type]) ?? type;
}

export function personalRecordTypeLabelAr(type: string, language: AppLanguage = "ar"): string {
  return personalRecordTypeLabel(type, language);
}
