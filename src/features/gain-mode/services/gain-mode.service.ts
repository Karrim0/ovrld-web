import { createClient } from "@/lib/supabase/client";
import { fetchBodyProgress } from "@/features/body-progress/services/body-progress.service";
import { fetchAdherenceSummary } from "@/features/progress/services/progress.service";
import { fetchProgressIntelligence } from "@/features/progress/services/progress-intelligence.service";
import { fetchPlanAudit, type PlanMuscleLoad } from "@/features/splits/services/plan-audit.service";
import type { MuscleGroup, UUID } from "@/types";
import { fetchGainNutritionDay, summarizeNutritionDay } from "./nutrition.service";
import { getTodayISODate } from "@/lib/dates";
import { muscleLabel, type AppLanguage } from "@/lib/localization";
import type {
  GainActivityLevel,
  GainAppetiteLevel,
  GainDietPattern,
  GainEquationSex,
  GainPhysiqueFocus,
  GainPlanCompatibility,
  GainModeProfile,
  GainModeSnapshot,
  GainModeStatus,
  GainWeeklyReview,
  GainNutritionMode,
  GainTrainingSummary,
} from "../types";

type GainModeRow = {
  user_id: string;
  status: GainModeStatus;
  age_years: number;
  activity_level: GainActivityLevel;
  appetite_level: GainAppetiteLevel;
  meal_size_difficulty: boolean;
  diet_pattern: GainDietPattern;
  nutrition_mode: GainNutritionMode;
  equation_sex: GainEquationSex | null | undefined;
  physique_focus: GainPhysiqueFocus | null | undefined;
  support_name: string | null | undefined;
  support_note: string | null | undefined;
  calorie_target_kcal: number | null;
  protein_target_grams: number | string | null;
  created_at: string;
  updated_at: string;
};

function mapProfile(row: GainModeRow): GainModeProfile {
  return {
    userId: row.user_id,
    status: row.status,
    ageYears: row.age_years,
    activityLevel: row.activity_level,
    appetiteLevel: row.appetite_level,
    mealSizeDifficulty: row.meal_size_difficulty,
    dietPattern: row.diet_pattern,
    nutritionMode: row.nutrition_mode,
    equationSex: row.equation_sex === "male" ? "male" : "female",
    physiqueFocus: row.physique_focus === "lower_body" || row.physique_focus === "glutes_legs" ? row.physique_focus : "balanced",
    supportName: row.support_name?.trim() || null,
    supportNote: row.support_note?.trim() || null,
    calorieTargetKcal: row.calorie_target_kcal == null ? null : Number(row.calorie_target_kcal),
    proteinTargetGrams: row.protein_target_grams == null ? null : Number(row.protein_target_grams),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface SaveGainModeProfileInput {
  ageYears: number;
  activityLevel: GainActivityLevel;
  appetiteLevel: GainAppetiteLevel;
  mealSizeDifficulty: boolean;
  dietPattern: GainDietPattern;
  equationSex: GainEquationSex;
  physiqueFocus?: GainPhysiqueFocus;
  supportName?: string | null;
  supportNote?: string | null;
  nutritionMode?: GainNutritionMode;
}

export async function saveGainModeProfile(userId: UUID, input: SaveGainModeProfileInput): Promise<GainModeProfile> {
  const supabase = createClient();

  const payload = {
    status: "active" as const,
    age_years: input.ageYears,
    activity_level: input.activityLevel,
    appetite_level: input.appetiteLevel,
    meal_size_difficulty: input.mealSizeDifficulty,
    diet_pattern: input.dietPattern,
    equation_sex: input.equationSex,
    physique_focus: input.physiqueFocus ?? "balanced",
    support_name: input.supportName?.trim().slice(0, 40) || null,
    support_note: input.supportNote?.trim().slice(0, 240) || null,
    nutrition_mode: input.nutritionMode ?? "simple",
  };

  // Keep Phase 8 nutrition target overrides intact when the user edits the older Gain Mode settings.
  const { data: existing, error: lookupError } = await supabase
    .from("gain_mode_profiles")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (lookupError) throw new Error(lookupError.message);

  const query = existing
    ? supabase.from("gain_mode_profiles").update(payload).eq("user_id", userId)
    : supabase.from("gain_mode_profiles").insert({ user_id: userId, ...payload });
  const { data, error } = await query.select("*").single();

  if (error) throw new Error(error.message);
  return mapProfile(data as GainModeRow);
}

export async function pauseGainModeProfile(userId: UUID): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("gain_mode_profiles")
    .update({ status: "paused" })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function fetchGainModeProfile(userId: UUID): Promise<GainModeProfile | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("gain_mode_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapProfile(data as GainModeRow) : null;
}

/**
 * Protein reference target for strength & muscle building (~1.9–2.0 g/kg), rounded
 * to the nearest 5 g for practical daily logging.
 */
export function estimateProteinTarget(weightKg: number | null): number | null {
  if (!weightKg || weightKg <= 0) return null;
  return Math.round((weightKg * 1.95) / 5) * 5;
}

/**
 * Balanced carb & healthy-fat guidance from daily calorie and protein targets:
 * ~25% calories from fats (min 45 g) and the remainder from carbohydrates (min 50 g).
 */
export function estimateMacroTargets(
  calorieTargetKcal: number | null,
  proteinTargetGrams: number | null,
): { carbsGrams: number; fatGrams: number } | null {
  if (!calorieTargetKcal || calorieTargetKcal <= 0 || !proteinTargetGrams || proteinTargetGrams <= 0) {
    return null;
  }
  const fatGrams = Math.max(45, Math.round(((calorieTargetKcal * 0.25) / 9) / 5) * 5);
  const carbsGrams = Math.max(
    50,
    Math.round(((calorieTargetKcal - proteinTargetGrams * 4 - fatGrams * 9) / 4) / 5) * 5,
  );
  return { carbsGrams, fatGrams };
}

/**
 * Starting calorie estimate using Mifflin-St Jeor REE, a broad activity multiplier,
 * then a conservative +300 kcal starting surplus. `equationSex` is used only for the
 * equation constant; Gain Mode itself is available to everyone.
 */
export function estimateCalorieTarget(input: {
  weightKg: number | null;
  heightCm: number | null;
  ageYears: number;
  activityLevel: GainActivityLevel;
  equationSex: GainEquationSex;
}): number | null {
  const { weightKg, heightCm, ageYears, activityLevel, equationSex } = input;
  if (!weightKg || !heightCm || !ageYears || weightKg <= 0 || heightCm <= 0 || ageYears <= 0) return null;
  const sexConstant = equationSex === "male" ? 5 : -161;
  const ree = 10 * weightKg + 6.25 * heightCm - 5 * ageYears + sexConstant;
  const factor = activityLevel === "light" ? 1.35 : activityLevel === "high" ? 1.7 : 1.5;
  const target = ree * factor + 300;
  return Math.max(800, Math.min(6000, Math.round(target / 50) * 50));
}

function strategyFor(
  profile: GainModeProfile,
  language: AppLanguage = "ar",
): Pick<GainModeSnapshot, "primaryNutritionAction" | "supportDetail"> {
  const ar = language === "ar";
  if (profile.appetiteLevel === "low" || profile.mealSizeDifficulty) {
    return {
      primaryNutritionAction: ar ? "قسّم الأكل بدل ما تكبّر الوجبة" : "Split food into smaller meals",
      supportDetail: ar
        ? "وجبات أصغر وسناكس أكتر غالبًا أسهل من إجبار نفسك على وجبة ضخمة."
        : "Smaller meals and extra snacks are usually easier than forcing one huge meal.",
    };
  }
  if (profile.activityLevel === "high") {
    return {
      primaryNutritionAction: ar ? "ثبّت أكلك في الأيام النشيطة" : "Stay consistent on active days",
      supportDetail: ar
        ? "النشاط العالي ممكن يستهلك الزيادة بسهولة، فخلّي التسجيل والوجبات ثابتين."
        : "High activity can burn through your surplus quickly, so keep meals and logging steady.",
    };
  }
  return {
    primaryNutritionAction: ar ? "ثبّت الزيادة اليومية" : "Keep your daily surplus steady",
    supportDetail: ar
      ? "خلّي الأرقام ثابتة الأول، وبعدها اتجاه الوزن هو اللي يحدد لو محتاجين تعديل."
      : "Hold your numbers steady first, then let the weight trend guide any adjustment.",
  };
}

function dietSupportFor(profile: GainModeProfile, language: AppLanguage = "ar"): string | null {
  const ar = language === "ar";
  if (profile.dietPattern === "vegan") {
    return ar
      ? "وزّع مصادر البروتين والطاقة النباتية على اليوم: صويا/توفو، بقول، مكسرات وزبداتها، وحبوب أو بدائل مناسبة ليك."
      : "Spread plant protein and energy across the day: soy/tofu, legumes, nuts and nut butters, and grains or alternatives that fit you.";
  }
  if (profile.dietPattern === "vegetarian") {
    return ar
      ? "وزّع مصادر البروتين المناسبة ليك على اليوم؛ ألبان/بيض لو بتستخدمهم، ومعاهم بقول وصويا ومكسرات."
      : "Spread protein sources across the day: dairy/eggs if you include them, alongside legumes, soy, and nuts.";
  }
  return null;
}

export function estimateRecentWeeklyWeightChange(
  measurements: Array<{ measuredAt: string; weightKg: number }>,
): number | null {
  if (measurements.length < 3) return null;

  const chronological = [...measurements]
    .filter((item) => Number.isFinite(item.weightKg) && Number.isFinite(new Date(item.measuredAt).getTime()))
    .sort((left, right) => new Date(left.measuredAt).getTime() - new Date(right.measuredAt).getTime());
  if (chronological.length < 3) return null;

  const latestAt = new Date(chronological.at(-1)!.measuredAt).getTime();
  const recent = chronological.filter((item) => latestAt - new Date(item.measuredAt).getTime() <= 21 * 86_400_000);
  if (recent.length < 3) return null;

  const firstAt = new Date(recent[0].measuredAt).getTime();
  const lastAt = new Date(recent.at(-1)!.measuredAt).getTime();
  const spanDays = (lastAt - firstAt) / 86_400_000;
  if (spanDays < 14) return null;

  const xs = recent.map((item) => (new Date(item.measuredAt).getTime() - firstAt) / 86_400_000);
  const ys = recent.map((item) => item.weightKg);
  const xMean = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const yMean = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  const numerator = xs.reduce((sum, value, index) => sum + (value - xMean) * (ys[index] - yMean), 0);
  const denominator = xs.reduce((sum, value) => sum + (value - xMean) ** 2, 0);
  if (denominator <= 0) return null;

  return (numerator / denominator) * 7;
}

function buildWeeklyReview(
  profile: GainModeProfile,
  body: Awaited<ReturnType<typeof fetchBodyProgress>>,
  adherence: Awaited<ReturnType<typeof fetchAdherenceSummary>>,
  intelligence: Awaited<ReturnType<typeof fetchProgressIntelligence>>,
  language: AppLanguage = "ar",
): GainWeeklyReview {
  const ar = language === "ar";
  const latest = body.latest;
  if (!latest || (body.nextWeighInAt && new Date(body.nextWeighInAt).getTime() <= Date.now())) {
    return {
      tone: "collect",
      title: latest ? (ar ? "معاد الوزن جه" : "Weigh-in due") : (ar ? "سجّل نقطة البداية" : "Log your baseline"),
      detail: ar ? "سجّل الوزن في ظروف متشابهة قدر الإمكان." : "Weigh in under similar conditions when possible.",
      cta: ar ? "سجّل الوزن" : "Log weight",
      href: "/progress/body",
      weeklyWeightChangeKg: null,
    };
  }

  const targetWeight = body.goal?.targetWeightKg ?? null;
  if (targetWeight !== null && latest.weightKg >= targetWeight) {
    return {
      tone: "steady",
      title: ar ? "وصلت للهدف المسجل 🎯" : "Target weight reached 🎯",
      detail: ar ? "راجع اتجاه الوزن والقوة قبل اختيار هدف جديد." : "Review your weight and strength trend before picking a new target.",
      cta: ar ? "راجع الوزن" : "Review weight",
      href: "/progress/body",
      weeklyWeightChangeKg: null,
    };
  }

  const weeklyWeightChangeKg = estimateRecentWeeklyWeightChange(body.measurements);
  if (weeklyWeightChangeKg === null) {
    return {
      tone: "collect",
      title: ar ? "بنبني اتجاه الوزن" : "Building weight trend",
      detail: ar ? "3 قراءات عبر حوالي أسبوعين تدي إشارة أحسن من قراءة واحدة." : "3 weigh-ins over ~2 weeks give a clearer signal than a single reading.",
      cta: ar ? "سجّل الوزن" : "Log weight",
      href: "/progress/body",
      weeklyWeightChangeKg: null,
    };
  }

  if (weeklyWeightChangeKg <= 0.05) {
    const lowAdherence = adherence.weeklyScheduled > 0 && adherence.weekly !== null && adherence.weekly < 0.67;
    if (lowAdherence) {
      return {
        tone: "training",
        title: ar ? "ثبّت الأسبوع الأول" : "Lock in training first",
        detail: ar ? "ثبّت التمرين والتسجيل قبل تغيير الهدف الغذائي." : "Stabilize workouts and logging before changing nutrition targets.",
        cta: ar ? "افتح التمرين" : "Open workout",
        href: "/workout/today",
        weeklyWeightChangeKg,
      };
    }
    if (profile.appetiteLevel === "low" || profile.mealSizeDifficulty) {
      return {
        tone: "adjust",
        title: ar ? "الوزن ثابت · إضافة سهلة" : "Weight is flat · easy addition",
        detail: ar ? "زوّد سناك أو إضافة ثابتة بدل وجبة أكبر." : "Add a small steady snack instead of forcing larger meals.",
        cta: ar ? "سجّل أكلك" : "Log food",
        href: "/progress/gain/nutrition",
        weeklyWeightChangeKg,
      };
    }
    return {
      tone: "adjust",
      title: ar ? "الوزن ثابت · راجع الأكل" : "Weight is flat · check intake",
      detail: ar ? "ثبّت هدف السعرات كام يوم قبل أي قفزة كبيرة." : "Hold your calorie target steady for a few days before a big jump.",
      cta: ar ? "راجع اليوم" : "Review today",
      href: "/progress/gain/nutrition",
      weeklyWeightChangeKg,
    };
  }

  if (intelligence.improvingCount > 0) {
    return {
      tone: "steady",
      title: ar ? "الوزن والقوة بيتحسنوا" : "Weight & strength moving up",
      detail: ar ? "الاتجاه كويس؛ خليك ثابت بدل تغيير الخطة بسرعة." : "Trend looks solid; stay consistent instead of changing too soon.",
      cta: ar ? "شوف التقدم" : "View progress",
      href: "/progress",
      weeklyWeightChangeKg,
    };
  }

  return {
    tone: "steady",
    title: ar ? "الوزن بيتحرك صح" : "Weight is trending well",
    detail: ar ? "كمّل بنفس الإيقاع وراقب القوة مع الوزن." : "Keep the pace steady and watch strength alongside weight.",
    cta: ar ? "شوف الوزن" : "View weight",
    href: "/progress/body",
    weeklyWeightChangeKg,
  };
}

function focusLabel(focus: GainPhysiqueFocus, language: AppLanguage = "ar"): string {
  if (focus === "lower_body") return "Lower body";
  if (focus === "glutes_legs") return "Glutes + legs";
  return language === "ar" ? "متوازن" : "Balanced";
}

export function buildGainPlanCompatibility(
  focus: GainPhysiqueFocus,
  plan: Awaited<ReturnType<typeof fetchPlanAudit>>,
  language: AppLanguage = "ar",
): GainPlanCompatibility {
  const ar = language === "ar";
  if (plan.trainingDays === 0 || plan.exerciseSlots === 0) {
    return {
      state: "setup",
      score: null,
      focus,
      focusLabel: focusLabel(focus, language),
      title: ar ? "محتاج جدول فعلي" : "Needs an active split",
      detail: ar
        ? "اختار جدولك الأول، وبعدها Gain Mode يراجع توزيع السِتات حسب تركيز جسمك."
        : "Choose your split first so Gain Mode can evaluate set distribution for your focus.",
      lowerBodyShare: null,
      priorityLoads: [],
      maintenanceLoads: [],
      insights: [],
    };
  }

  const byMuscle = new Map<MuscleGroup, PlanMuscleLoad>(plan.muscles.map((item) => [item.muscle, item]));
  const get = (muscle: MuscleGroup): PlanMuscleLoad => byMuscle.get(muscle) ?? { muscle, directSets: 0, secondarySets: 0, weightedSets: 0, exposureDays: 0 };
  const lowerKeys: MuscleGroup[] = ["glutes", "quads", "hamstrings"];
  const total = Math.max(0.01, plan.muscles.reduce((sum, item) => sum + item.weightedSets, 0));
  const lowerLoad = lowerKeys.reduce((sum, key) => sum + get(key).weightedSets, 0);
  const lowerBodyShare = Math.round((lowerLoad / total) * 100);

  const priorityKeys: MuscleGroup[] = focus === "balanced" ? ["chest", "back", "shoulders", ...lowerKeys] : lowerKeys;
  const maintenanceKeys: MuscleGroup[] = focus === "balanced" ? ["biceps", "triceps", "calves", "core"] : ["chest", "back", "shoulders"];
  const priorityLoads = priorityKeys.map((muscle) => ({ muscle: muscleLabel(muscle, language), sets: Math.round(get(muscle).weightedSets * 10) / 10, exposureDays: get(muscle).exposureDays }));
  const maintenanceLoads = maintenanceKeys.map((muscle) => ({ muscle: muscleLabel(muscle, language), sets: Math.round(get(muscle).weightedSets * 10) / 10, exposureDays: get(muscle).exposureDays }));

  let score = 100;
  const insights: string[] = [];

  if (focus === "balanced") {
    const missing = priorityKeys.filter((muscle) => get(muscle).weightedSets < 4);
    score -= missing.length * 12;
    if (missing.length) {
      insights.push(
        ar
          ? `${missing.length} مناطق أساسية حجمها قليل نسبيًا.`
          : `${missing.length} key areas have relatively low weekly volume.`,
      );
    }
    const single = priorityKeys.filter((muscle) => get(muscle).weightedSets >= 6 && get(muscle).exposureDays < 2);
    score -= single.length * 5;
    if (single.length >= 2) {
      insights.push(
        ar
          ? "بعض العضلات كلها متجمعة في يوم واحد؛ توزيعها ممكن يحسن جودة السِتات."
          : "Some muscles are packed into a single day; splitting exposure can improve set quality.",
      );
    }
  } else {
    const glutes = get("glutes");
    const quads = get("quads");
    const hamstrings = get("hamstrings");
    if (glutes.weightedSets < 10) { score -= 18; insights.push(ar ? "الجلووتس أقل من حجم عملي قوي للتركيز الحالي." : "Glute volume is below a strong target for this focus."); }
    if (quads.weightedSets < 8) { score -= 12; insights.push(ar ? "الفخذ الأمامي محتاج حجم أسبوعي أوضح." : "Quads could use clearer weekly volume."); }
    if (hamstrings.weightedSets < 7) { score -= 12; insights.push(ar ? "الفخذ الخلفي أقل من المطلوب لتوازن الرجل." : "Hamstrings are lower than ideal for balanced legs."); }
    if (glutes.exposureDays < 2) { score -= 10; insights.push(ar ? "الجلووتس محتاجة تتوزع على يومين على الأقل بدل يوم واحد مزدحم." : "Spread glute work across at least 2 days instead of packing it into one."); }
    if (lowerBodyShare < 45) { score -= 12; insights.push(ar ? "نسبة شغل الـlower body قليلة مقارنة بتركيزك المختار." : "Lower-body share is low for your selected focus."); }
    if (lowerBodyShare > 78) { score -= 6; insights.push(ar ? "الـlower body واخد معظم الخطة؛ حافظ على شغل upper بسيط للتوازن والمفاصل." : "Lower body takes most of the plan; keep minimal upper work for balance."); }
    const chest = get("chest").weightedSets;
    const back = get("back").weightedSets;
    if (chest < 4 || back < 4) { score -= 8; insights.push(ar ? "حافظ على حد أدنى للصدر والظهر حتى مع تركيز الرجل." : "Keep minimum chest and back volume even with a lower-body focus."); }
    if (get("shoulders").weightedSets > 12 && focus === "glutes_legs") { score -= 4; insights.push(ar ? "حجم الكتف عالي نسبيًا مقارنة بتركيز Glutes + legs." : "Shoulder volume is relatively high for a Glutes + legs focus."); }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const state = score >= 82 ? "good" : score >= 65 ? "partial" : "needs_work";
  const title = state === "good"
    ? (ar ? "الخطة متوافقة مع تركيزك" : "Plan fits your focus")
    : state === "partial"
      ? (ar ? "الخطة قريبة وعايزة تظبيط" : "Close fit, minor tweaks help")
      : (ar ? "الخطة محتاجة إعادة توزيع" : "Plan needs rebalancing");
  const detail = focus === "balanced"
    ? (ar
      ? `تغطية الخطة ${plan.coveredMuscles}/10 مناطق · ${plan.trainingDays} أيام تمرين.`
      : `Covers ${plan.coveredMuscles}/10 muscle groups · ${plan.trainingDays} training days.`)
    : (ar
      ? `الـlower body حوالي ${lowerBodyShare}% من الحمل المحسوب · ${plan.trainingDays} أيام تمرين.`
      : `Lower body is ~${lowerBodyShare}% of weighted volume · ${plan.trainingDays} training days.`);

  return { state, score, focus, focusLabel: focusLabel(focus, language), title, detail, lowerBodyShare, priorityLoads, maintenanceLoads, insights: insights.slice(0, 4) };
}

function buildTrainingSummary(
  focus: GainPhysiqueFocus,
  adherence: Awaited<ReturnType<typeof fetchAdherenceSummary>>,
  intelligence: Awaited<ReturnType<typeof fetchProgressIntelligence>>,
  plan: Awaited<ReturnType<typeof fetchPlanAudit>>,
  language: AppLanguage = "ar",
): GainTrainingSummary {
  const ar = language === "ar";
  const compatibility = buildGainPlanCompatibility(focus, plan, language);
  if (plan.trainingDays === 0 || plan.exerciseSlots === 0) {
    return {
      state: "setup",
      title: ar ? "التمرين محتاج خطة" : "Training needs a plan",
      detail: ar ? "اربط Gain Mode بجدول تمرين فعلي عشان نقدر نقارن زيادة الوزن بالقوة والالتزام." : "Connect an active workout split so Gain Mode can compare weight gain against strength and adherence.",
      href: "/split/personal",
      cta: ar ? "ظبّط الجدول" : "Set up split",
      trainingDays: plan.trainingDays, plannedSets: plan.plannedSets, exerciseSlots: plan.exerciseSlots,
      workoutsCompleted: adherence.weeklyCompleted, workoutsScheduled: adherence.weeklyScheduled, adherence: adherence.weekly,
      improvingExercises: intelligence.improvingCount, plateauExercises: intelligence.plateauCount, slippingExercises: intelligence.slippingCount, trackedExercises: intelligence.trackedExercises,
      compatibility,
    };
  }

  if (adherence.weeklyScheduled > 0 && adherence.weekly !== null && adherence.weekly < 0.67) {
    return {
      state: "attention",
      title: ar ? "ثبّت التمرين الأسبوعي" : "Stabilize weekly training",
      detail: ar ? "قبل ما نحكم على الأكل أو السعرات، خلّي تنفيذ الجدول أقرب للخطة." : "Before adjusting food or calories, bring workout completion closer to plan.",
      href: "/workout/today", cta: ar ? "افتح التمرين" : "Open workout",
      trainingDays: plan.trainingDays, plannedSets: plan.plannedSets, exerciseSlots: plan.exerciseSlots,
      workoutsCompleted: adherence.weeklyCompleted, workoutsScheduled: adherence.weeklyScheduled, adherence: adherence.weekly,
      improvingExercises: intelligence.improvingCount, plateauExercises: intelligence.plateauCount, slippingExercises: intelligence.slippingCount, trackedExercises: intelligence.trackedExercises,
      compatibility,
    };
  }

  if (intelligence.trackedExercises < 2) {
    return {
      state: "collecting",
      title: ar ? "بنبني خط القوة" : "Building strength baseline",
      detail: ar ? "سجّل الأوزان والعدات كام تمرينة، وبعدها Gain Mode هيقارن الوزن بتطور الأداء." : "Log a few sessions with weights and reps so Gain Mode can pair weight with performance.",
      href: "/workout/today", cta: ar ? "سجّل التمرين" : "Log workout",
      trainingDays: plan.trainingDays, plannedSets: plan.plannedSets, exerciseSlots: plan.exerciseSlots,
      workoutsCompleted: adherence.weeklyCompleted, workoutsScheduled: adherence.weeklyScheduled, adherence: adherence.weekly,
      improvingExercises: intelligence.improvingCount, plateauExercises: intelligence.plateauCount, slippingExercises: intelligence.slippingCount, trackedExercises: intelligence.trackedExercises,
      compatibility,
    };
  }

  const attention = intelligence.slippingCount + intelligence.plateauCount;
  return {
    state: attention > intelligence.improvingCount && attention > 0 ? "attention" : "on_track",
    title: attention > intelligence.improvingCount && attention > 0
      ? (ar ? "فيه أداء محتاج عين" : "Some lifts need attention")
      : (ar ? "التمرين مربوط بالرحلة" : "Training synced with your goal"),
    detail: attention > intelligence.improvingCount && attention > 0
      ? (ar ? "راجع اتجاه التمارين اللي واقفة قبل ما تغيّر الخطة كلها." : "Review stalled exercises before changing your whole plan.")
      : (ar ? "الوزن، الالتزام والقوة بيتقارنوا مع بعض بدل ما نعتمد على الميزان لوحده." : "Weight, adherence, and strength are evaluated together instead of scale weight alone."),
    href: "/progress", cta: ar ? "شوف التقدم" : "View progress",
    trainingDays: plan.trainingDays, plannedSets: plan.plannedSets, exerciseSlots: plan.exerciseSlots,
    workoutsCompleted: adherence.weeklyCompleted, workoutsScheduled: adherence.weeklyScheduled, adherence: adherence.weekly,
    improvingExercises: intelligence.improvingCount, plateauExercises: intelligence.plateauCount, slippingExercises: intelligence.slippingCount, trackedExercises: intelligence.trackedExercises,
    compatibility,
  };
}

export function getDailyNutritionStatus(
  snapshot: Pick<GainModeSnapshot, "todayNutrition">,
  language: "ar" | "en" = "ar",
): string {
  const ar = language === "ar";
  const day = snapshot.todayNutrition;
  const caloriesLeft = day.calorieTargetKcal === null ? null : Math.max(0, day.calorieTargetKcal - day.caloriesKcal);
  const proteinLeft = day.proteinTargetGrams === null ? null : Math.max(0, Math.round(day.proteinTargetGrams - day.proteinGrams));
  if (day.entries.length === 0) return ar ? "لسه مسجلتش أكل النهارده" : "Nothing logged today yet";
  if ((day.calorieProgress ?? 0) >= 0.95 && (day.proteinProgress ?? 0) >= 0.9) return ar ? "يومك قريب جدًا من الخطة" : "Right on target today";
  if (caloriesLeft !== null && proteinLeft !== null) return ar ? `باقي ${caloriesLeft} kcal · ${proteinLeft}g بروتين` : `${caloriesLeft} kcal · ${proteinLeft}g protein left`;
  if (caloriesLeft !== null) return ar ? `باقي ${caloriesLeft} kcal` : `${caloriesLeft} kcal left`;
  return ar ? "كمّل تسجيل اليوم" : "Keep logging today";
}

export async function fetchGainModeSnapshot(
  userId: UUID,
  language: AppLanguage = "ar",
): Promise<GainModeSnapshot | null> {
  const profile = await fetchGainModeProfile(userId);
  if (!profile || profile.status !== "active") return null;

  const [body, adherence, intelligence, plan] = await Promise.all([
    fetchBodyProgress(userId),
    fetchAdherenceSummary(userId),
    fetchProgressIntelligence(userId),
    fetchPlanAudit(userId),
  ]);
  const weightKg = body.latest?.weightKg ?? body.start?.weightKg ?? null;
  const estimatedCalories = estimateCalorieTarget({
    weightKg,
    heightCm: body.goal?.heightCm ?? null,
    ageYears: profile.ageYears,
    activityLevel: profile.activityLevel,
    equationSex: profile.equationSex,
  });
  const estimatedProtein = estimateProteinTarget(weightKg);
  const calorieTargetKcal = profile.calorieTargetKcal ?? estimatedCalories;
  const proteinTargetGrams = profile.proteinTargetGrams ?? estimatedProtein;
  let nutritionAvailable = true;
  const todayNutrition = await fetchGainNutritionDay(userId, undefined, calorieTargetKcal, proteinTargetGrams).catch(() => {
    nutritionAvailable = false;
    return summarizeNutritionDay(getTodayISODate(), [], calorieTargetKcal, proteinTargetGrams);
  });
  const strategy = strategyFor(profile, language);

  return {
    profile,
    body,
    calorieTargetKcal,
    calorieTargetIsEstimate: profile.calorieTargetKcal === null,
    proteinTargetGrams,
    proteinTargetIsEstimate: profile.proteinTargetGrams === null,
    todayNutrition,
    nutritionAvailable,
    ...strategy,
    dietSupportDetail: dietSupportFor(profile, language),
    review: buildWeeklyReview(profile, body, adherence, intelligence, language),
    training: buildTrainingSummary(profile.physiqueFocus, adherence, intelligence, plan, language),
  };
}
