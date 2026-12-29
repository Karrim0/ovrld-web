import { fetchBodyProgress } from "@/features/body-progress/services/body-progress.service";
import type { BodyGoalType } from "@/features/body-progress/types";
import type { AppLanguage } from "@/lib/localization/runtime";
import type { MuscleGroup, UUID } from "@/types";
import { fetchPersonalSplit } from "./split.service";

export type PlanAlignment = "good" | "partial" | "needs_work" | "not_enough_data";

export interface PlanMuscleLoad {
  muscle: MuscleGroup;
  directSets: number;
  secondarySets: number;
  weightedSets: number;
  exposureDays: number;
}

export interface PlanAuditInsight {
  id: string;
  tone: "positive" | "neutral" | "watch";
  title: string;
  detail: string;
}

export interface PlanAuditResult {
  alignment: PlanAlignment;
  goalType: BodyGoalType | null;
  trainingDays: number;
  restDays: number;
  plannedSets: number;
  exerciseSlots: number;
  coveredMuscles: number;
  upperSharePct: number;
  lowerSharePct: number;
  avgMinutesPerSession: number;
  muscles: PlanMuscleLoad[];
  insights: PlanAuditInsight[];
}

const UPPER_MUSCLES: MuscleGroup[] = ["chest", "back", "shoulders", "biceps", "triceps"];
const LOWER_MUSCLES: MuscleGroup[] = ["quads", "hamstrings", "glutes", "calves"];

const MUSCLES: MuscleGroup[] = [
  "chest", "back", "shoulders", "biceps", "triceps",
  "quads", "hamstrings", "glutes", "calves", "core",
];

const BIG_AREAS: MuscleGroup[] = ["chest", "back", "shoulders", "quads", "hamstrings", "glutes"];

function goalContext(goalType: BodyGoalType | null, language: AppLanguage): PlanAuditInsight | null {
  const ar = language === "ar";
  if (goalType === "gain_weight" || goalType === "lose_weight" || goalType === "maintain_weight") {
    const verb = ar
      ? (goalType === "gain_weight" ? "زيادة الوزن" : goalType === "lose_weight" ? "خسارة الوزن" : "تثبيت الوزن")
      : (goalType === "gain_weight" ? "weight gain" : goalType === "lose_weight" ? "weight loss" : "weight maintenance");
    return {
      id: "scale-goal-context",
      tone: "neutral",
      title: ar ? `الجدول لوحده مش بيحكم على ${verb}` : `Your split alone doesn't determine ${verb}`,
      detail: ar
        ? "OVRLD يقدر يراجع توزيع التمرين والتقدم، لكن اتجاه الوزن محتاج قياسات جسم منتظمة وعوامل خارج الجدول كمان."
        : "OVRLD evaluates training distribution and progress, while weight trends also depend on nutrition and recovery.",
    };
  }
  if (goalType === "muscle_gain" || goalType === "recomposition") {
    return {
      id: "muscle-goal-context",
      tone: "positive",
      title: ar ? "هنقارن الخطة بالتغطية والتكرار" : "Checking coverage & frequency",
      detail: ar
        ? "لأن هدفك مرتبط ببناء العضلات، التدقيق بيركز على العضلات اللي بتوصلها الخطة وعدد مرات ظهورها."
        : "Because your goal is muscle building, this audit checks which muscles your split hits and how often.",
    };
  }
  return null;
}

export async function fetchPlanAudit(
  userId: UUID,
  language: AppLanguage = "ar",
): Promise<PlanAuditResult> {
  const ar = language === "ar";
  const [days, body] = await Promise.all([
    fetchPersonalSplit(userId),
    fetchBodyProgress(userId).catch(() => null),
  ]);
  const trainingDays = days.filter((day) => day.workoutType !== "rest");
  const loads = new Map<MuscleGroup, PlanMuscleLoad>(MUSCLES.map((muscle) => [muscle, {
    muscle,
    directSets: 0,
    secondarySets: 0,
    weightedSets: 0,
    exposureDays: 0,
  }]));

  let plannedSets = 0;
  let exerciseSlots = 0;

  for (const day of trainingDays) {
    const musclesSeenToday = new Set<MuscleGroup>();
    for (const item of day.exercises) {
      plannedSets += item.targetSets;
      exerciseSlots += 1;
      const primary = loads.get(item.exercise.primaryMuscle)!;
      primary.directSets += item.targetSets;
      primary.weightedSets += item.targetSets;
      musclesSeenToday.add(item.exercise.primaryMuscle);

      for (const secondaryMuscle of item.exercise.secondaryMuscles) {
        const secondary = loads.get(secondaryMuscle)!;
        secondary.secondarySets += item.targetSets;
        secondary.weightedSets += item.targetSets * 0.5;
        musclesSeenToday.add(secondaryMuscle);
      }
    }
    for (const muscle of musclesSeenToday) loads.get(muscle)!.exposureDays += 1;
  }

  const muscles = MUSCLES.map((muscle) => loads.get(muscle)!).sort((a, b) => b.weightedSets - a.weightedSets);
  const coveredMuscles = muscles.filter((item) => item.weightedSets > 0).length;
  const missingBigAreas = BIG_AREAS.filter((muscle) => (loads.get(muscle)?.weightedSets ?? 0) === 0);
  const oneTouchAreas = BIG_AREAS.filter((muscle) => {
    const item = loads.get(muscle)!;
    return item.weightedSets > 0 && item.exposureDays === 1;
  });
  const top = muscles[0];
  const totalWeighted = muscles.reduce((sum, item) => sum + item.weightedSets, 0);
  const insights: PlanAuditInsight[] = [];

  const context = goalContext(body?.goal?.goalType ?? null, language);
  if (context) insights.push(context);

  if (trainingDays.length === 0) {
    insights.push({
      id: "no-training-days",
      tone: "watch",
      title: ar ? "لسه مفيش أيام تمرين" : "No training days yet",
      detail: ar ? "اختار أيامك وحط التمارين الأول، وبعدها التدقيق يبقى له معنى." : "Add workout days and exercises first to get useful insights.",
    });
  } else if (exerciseSlots === 0) {
    insights.push({
      id: "empty-training-days",
      tone: "watch",
      title: ar ? "أيام التمرين فاضية" : "Training days are empty",
      detail: ar ? "عندك أيام تمرين، بس مفيش تمارين محفوظة جواها لسه." : "You have training days configured, but no exercises added yet.",
    });
  } else {
    if (missingBigAreas.length > 0) {
      insights.push({
        id: "missing-big-areas",
        tone: "watch",
        title: ar ? `${missingBigAreas.length} مناطق كبيرة مش ظاهرة في الخطة` : `${missingBigAreas.length} major areas aren't covered`,
        detail: ar
          ? "ده مش معناه تلقائيًا إن الجدول غلط، لكنه شيء يستاهل تبص عليه لو هدفك جسم متوازن."
          : "Not automatically a flaw, but worth checking if you want balanced full-body development.",
      });
    } else {
      insights.push({
        id: "big-area-coverage",
        tone: "positive",
        title: ar ? "المناطق الكبيرة كلها موجودة" : "All major muscle groups covered",
        detail: ar
          ? "الخطة فيها شغل مباشر أو مساعد للصدر والظهر والكتف والرجل الأمامية والخلفية والجلووتس."
          : "Chest, back, shoulders, quads, hamstrings, and glutes all get direct or supporting work.",
      });
    }

    if (oneTouchAreas.length >= 3) {
      insights.push({
        id: "single-exposure",
        tone: "neutral",
        title: ar ? `${oneTouchAreas.length} مناطق بتظهر في يوم واحد بس` : `${oneTouchAreas.length} areas are trained only once per cycle`,
        detail: ar
          ? "لو التقدم فيها واقف بعد فترة، التكرار الأسبوعي يبقى من أول الحاجات اللي تستاهل المراجعة."
          : "If progress stalls there, increasing frequency is one of the easiest levers to review.",
      });
    }

    if (top && totalWeighted > 0 && top.weightedSets / totalWeighted >= 0.25) {
      insights.push({
        id: "concentrated-load",
        tone: "neutral",
        title: ar ? "جزء كبير من الخطة مركز في عضلة واحدة" : "Volume is heavily concentrated on one area",
        detail: ar
          ? "مش مشكلة لو ده مقصود، لكن OVRLD بيعلّمهولك عشان يبقى قرار واعي."
          : "Totally fine if intentional—just highlighted so it's a conscious choice.",
      });
    }

    const chest = loads.get("chest")!.weightedSets;
    const back = loads.get("back")!.weightedSets;
    if (Math.max(chest, back) > 0 && Math.min(chest, back) > 0 && Math.max(chest, back) / Math.min(chest, back) >= 2) {
      insights.push({
        id: "upper-balance",
        tone: "neutral",
        title: ar ? "في فرق واضح بين شغل الصدر والظهر" : "Noticeable chest vs. back imbalance",
        detail: ar
          ? "لو الفرق مقصود تمام؛ لو مش مقصود، راجع توزيع التمارين."
          : "Fine if intentional; otherwise consider balancing push and pull volume.",
      });
    }
  }

  let alignment: PlanAlignment = "not_enough_data";
  if (trainingDays.length > 0 && exerciseSlots > 0) {
    if (missingBigAreas.length >= 3) alignment = "needs_work";
    else if (missingBigAreas.length > 0 || oneTouchAreas.length >= 4) alignment = "partial";
    else alignment = "good";
  }

  const upperDirect = UPPER_MUSCLES.reduce((sum, m) => sum + (loads.get(m)?.directSets ?? 0), 0);
  const lowerDirect = LOWER_MUSCLES.reduce((sum, m) => sum + (loads.get(m)?.directSets ?? 0), 0);
  const upperLowerTotal = upperDirect + lowerDirect;
  const upperSharePct = upperLowerTotal > 0 ? Math.round((upperDirect / upperLowerTotal) * 100) : 0;
  const lowerSharePct = upperLowerTotal > 0 ? 100 - upperSharePct : 0;
  const avgMinutesPerSession = trainingDays.length > 0
    ? Math.round((plannedSets * 2.5 + exerciseSlots * 1) / trainingDays.length)
    : 0;

  return {
    alignment,
    goalType: body?.goal?.goalType ?? null,
    trainingDays: trainingDays.length,
    restDays: Math.max(0, 7 - trainingDays.length),
    plannedSets,
    exerciseSlots,
    coveredMuscles,
    upperSharePct,
    lowerSharePct,
    avgMinutesPerSession,
    muscles,
    insights: insights.slice(0, 4),
  };
}
