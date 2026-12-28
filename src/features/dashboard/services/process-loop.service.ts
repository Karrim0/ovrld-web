import { fetchProgressIntelligence, type ProgressIntelligenceSummary } from "@/features/progress/services/progress-intelligence.service";
import { fetchAdherenceSummary, type AdherenceSummary } from "@/features/progress/services/progress.service";
import type { AppLanguage } from "@/lib/localization/runtime";
import type { UUID } from "@/types";

export type ProcessLoopTone = "positive" | "neutral" | "watch" | "body";
export type ProcessLoopActionKind = "body" | "attention" | "progress" | "adherence" | "collecting";

export interface ProcessLoopAction {
  id: string;
  kind: ProcessLoopActionKind;
  tone: ProcessLoopTone;
  eyebrow: string;
  title: string;
  detail: string;
  href: string;
  cta: string;
  exerciseName?: string;
}

export interface ProcessLoopSnapshot {
  action: ProcessLoopAction;
  weeklyCompleted: number;
  weeklyScheduled: number;
  weeklyAdherence: number | null;
  improvingCount: number;
  attentionCount: number;
  trackedExercises: number;
  bodyTrackingEnabled: boolean;
  bodyCheckInDue: boolean;
  insights: ProgressIntelligenceSummary["insights"];
}

function bodyCheckInIsDue(intelligence: ProgressIntelligenceSummary): boolean {
  const body = intelligence.body;
  if (!body?.goal) return false;
  if (!body.latest) return true;
  if (!body.nextWeighInAt) return false;
  return new Date(body.nextWeighInAt).getTime() <= Date.now();
}

function buildPrimaryAction(
  intelligence: ProgressIntelligenceSummary,
  adherence: AdherenceSummary,
  language: AppLanguage,
): ProcessLoopAction {
  const ar = language === "ar";
  const bodyDue = bodyCheckInIsDue(intelligence);
  if (bodyDue) {
    return {
      id: "body-checkin",
      kind: "body",
      tone: "body",
      eyebrow: ar ? "خطوة صغيرة دلوقتي" : "Quick step",
      title: intelligence.body?.latest
        ? (ar ? "معاد قراءة الوزن جه" : "Weigh-in due")
        : (ar ? "سجّل نقطة البداية" : "Log your starting weight"),
      detail: intelligence.body?.latest
        ? (ar ? "قراءة سريعة كفاية. الاتجاه أهم من رقم يوم واحد." : "A quick weigh-in is enough. The trend matters more than one day.")
        : (ar ? "عندك هدف جسم متسجل؛ أول قراءة هتفتح متابعة الاتجاه." : "You have a body goal set; your first weigh-in starts the trend."),
      href: "/progress/body",
      cta: ar ? "سجّل القراءة" : "Log weigh-in",
    };
  }

  const slipping = intelligence.exercises.find((item) => item.status === "slipping");
  const plateau = intelligence.exercises.find((item) => item.status === "plateau");
  const attention = slipping ?? plateau;
  if (attention) {
    return {
      id: `attention-${attention.exerciseId}`,
      kind: "attention",
      tone: "watch",
      eyebrow: ar ? "خلي عينك هنا" : "Watch this",
      title: ar ? "محتاج متابعة" : "Needs attention",
      exerciseName: attention.exerciseName,
      detail: attention.status === "slipping"
        ? (ar ? "الأداء نازل عن الفترة اللي قبلها. راقب التنفيذ والراحة كذا تمرينة قبل ما تغيّر الخطة." : "Performance dipped compared to the previous window. Watch recovery and form before changing your plan.")
        : (ar ? "الأرقام ثابتة بقالها كذا تسجيل. حاول تكسب عدة أو جودة تنفيذ قبل أي تغيير كبير." : "Numbers have stayed flat for a few logs. Aim for one extra rep or cleaner form before major changes."),
      href: `/progress/exercises/${attention.exerciseId}`,
      cta: ar ? "شوف الاتجاه" : "View trend",
    };
  }

  if (adherence.weeklyScheduled > 0 && adherence.weeklyCompleted < adherence.weeklyScheduled) {
    const remaining = Math.max(0, adherence.weeklyScheduled - adherence.weeklyCompleted);
    return {
      id: "weekly-loop",
      kind: "adherence",
      tone: "neutral",
      eyebrow: ar ? "حلقة الأسبوع" : "Weekly loop",
      title: ar
        ? (remaining === 1 ? "فاضلك تمرينة واحدة على الخطة" : `فاضلك ${remaining} تمرينات على الخطة`)
        : `${remaining} ${remaining === 1 ? "workout" : "workouts"} left on plan`,
      detail: ar
        ? "مش محتاج تعوّض كل حاجة مرة واحدة. كمّل أقرب تمرينة وخلي التسجيل هو المرجع."
        : "No need to make everything up at once. Just hit the next workout and keep logging.",
      href: "/workout/today",
      cta: ar ? "افتح تمرينة النهارده" : "Open today's workout",
    };
  }

  const improving = intelligence.exercises
    .filter((item) => item.status === "improving")
    .sort((a, b) => (b.strengthDeltaPercent ?? 0) - (a.strengthDeltaPercent ?? 0))[0];
  if (improving) {
    return {
      id: `improving-${improving.exerciseId}`,
      kind: "progress",
      tone: "positive",
      eyebrow: ar ? "العملية ماشية" : "Momentum",
      title: ar ? "بيتحسن" : "Improving",
      exerciseName: improving.exerciseName,
      detail: ar
        ? `مؤشر القوة أعلى بحوالي ${Math.abs(improving.strengthDeltaPercent ?? 0).toFixed(1)}%. خليك ثابت في التسجيل والتنفيذ.`
        : `Estimated strength is up about ${Math.abs(improving.strengthDeltaPercent ?? 0).toFixed(1)}%. Stay consistent.`,
      href: `/progress/exercises/${improving.exerciseId}`,
      cta: ar ? "شوف التقدم" : "View progress",
    };
  }

  if (intelligence.trackedExercises === 0) {
    return {
      id: "collect-first",
      kind: "collecting",
      tone: "neutral",
      eyebrow: ar ? "لسه بنبني الصورة" : "Building baseline",
      title: ar ? "أول كام تمرينة هما نقطة البداية" : "Your first few workouts set the baseline",
      detail: ar
        ? "سجّل الوزن والعدات زي ما حصلوا فعلًا. بعد كذا جلسة OVRLD هيبدأ يفرّق بين التقدم والتذبذب."
        : "Log weights and reps as they happen. After a few sessions OVRLD will separate progress from noise.",
      href: "/workout/today",
      cta: ar ? "افتح تمرينة النهارده" : "Open today's workout",
    };
  }

  return {
    id: "steady-process",
    kind: "progress",
    tone: "positive",
    eyebrow: ar ? "مفيش إنذار محتاج قرار" : "Steady",
    title: ar ? "كمّل بنفس الإيقاع" : "Keep the rhythm",
    detail: ar
      ? "الأرقام مستقرة ومفيش إشارة قوية تستاهل تغيّر الجدول دلوقتي."
      : "Numbers look steady with no signal that warrants changing your plan.",
    href: "/progress",
    cta: ar ? "راجع الاتجاه" : "Review trend",
  };
}

export async function fetchProcessLoop(
  userId: UUID,
  language: AppLanguage = "ar",
): Promise<ProcessLoopSnapshot> {
  const [intelligence, adherence] = await Promise.all([
    fetchProgressIntelligence(userId, language),
    fetchAdherenceSummary(userId),
  ]);

  return {
    action: buildPrimaryAction(intelligence, adherence, language),
    weeklyCompleted: adherence.weeklyCompleted,
    weeklyScheduled: adherence.weeklyScheduled,
    weeklyAdherence: adherence.weekly,
    improvingCount: intelligence.improvingCount,
    attentionCount: intelligence.plateauCount + intelligence.slippingCount,
    trackedExercises: intelligence.trackedExercises,
    bodyTrackingEnabled: Boolean(intelligence.body?.goal),
    bodyCheckInDue: bodyCheckInIsDue(intelligence),
    insights: intelligence.insights,
  };
}
