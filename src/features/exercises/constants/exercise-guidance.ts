export type EffortMode = "failure" | "rir_1_2" | "control";

export interface ExerciseEffortHint {
  mode: EffortMode;
  badgeAr: string;
  badgeEn: string;
  tipAr: string;
  tipEn: string;
}

const CONTROL_PATTERN = /dead\s*bug|plank|pallof|vacuum|bird\s*dog/i;
const RIR_PATTERN =
  /romanian\s*deadlift|\brdl\b|bulgarian|split\s*squat|leg\s*press|back\s*extension|hyperextension|incline.*press|t-?bar\s*row|squat|deadlift|barbell\s*row|bench\s*press|overhead\s*press|lunge/i;

export function getExerciseEffortHint(name: string, targetSets?: number): ExerciseEffortHint {
  const normalized = name.trim().toLowerCase();

  if (CONTROL_PATTERN.test(normalized)) {
    return {
      mode: "control",
      badgeAr: "تحكّم كامل",
      badgeEn: "Strict control",
      tipAr: "من غير فشل — ركّز على ثبات الضهر والتنفس",
      tipEn: "No failure — brace core and keep back flat",
    };
  }

  if (RIR_PATTERN.test(normalized)) {
    return {
      mode: "rir_1_2",
      badgeAr: "سيب 1–2 عدة",
      badgeEn: "1–2 RIR",
      tipAr: "قف قبل الفشل بعدة أو اتنين عشان الأداء والضهر بأمان",
      tipEn: "Stop 1–2 reps shy of failure to protect form and joints",
    };
  }

  if (targetSets === 1) {
    return {
      mode: "failure",
      badgeAr: "للفشل العضلي",
      badgeEn: "To failure",
      tipAr: "سِت واحدة عالية الشدة (0 RIR) — وصّل لآخر عدة بأداء نظيف",
      tipEn: "Single top set (0 RIR) — push to technical failure with clean form",
    };
  }

  return {
    mode: "failure",
    badgeAr: "قريب للفشل",
    badgeEn: "Near failure",
    tipAr: "آخر سِت قرّبها للفشل العضلي (0–1 RIR) مع الحفاظ على التحكم",
    tipEn: "Push the final set near failure (0–1 RIR) with controlled form",
  };
}

export function getExerciseVideoUrl(name: string): string {
  const query = `${name.trim()} proper form tutorial`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}
