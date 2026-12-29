"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Dumbbell, Flame, Loader2, Sparkles, X } from "lucide-react";
import { STORAGE_KEYS } from "@/config/storage";
import { useLanguage } from "@/contexts/language-context";
import { ExercisePhoto } from "@/features/exercises/components/ExercisePhoto";
import { ExerciseVideoButton } from "@/features/exercises/components/ExerciseVideoButton";
import { getExerciseEffortHint } from "@/features/exercises/constants/exercise-guidance";
import { getLocalizedErrorMessage, muscleLabel, translateExerciseName } from "@/lib/localization";
import type { UUID } from "@/types";
import {
  BEBA_SPLIT_KEY,
  BEBA_SPLIT_LOWER_A_EXERCISES,
  BEBA_SPLIT_LOWER_B_EXERCISES,
  BEBA_SPLIT_UPPER_EXERCISES,
  isBebaSplitActive,
} from "../constants/beba-split";
import { applySplitTemplate, fetchPersonalSplit } from "../services/split.service";

type PreviewTab = "lower_a" | "upper" | "lower_b";

const PREVIEW_TABS: Array<{
  key: PreviewTab;
  titleAr: string;
  titleEn: string;
  dayAr: string;
  dayEn: string;
  exercises: typeof BEBA_SPLIT_UPPER_EXERCISES;
}> = [
  {
    key: "lower_a",
    titleAr: "Lower A",
    titleEn: "Lower A",
    dayAr: "السبت · 2–3 سِتات",
    dayEn: "Sat · 2–3 sets",
    exercises: BEBA_SPLIT_LOWER_A_EXERCISES,
  },
  {
    key: "upper",
    titleAr: "Upper A & B",
    titleEn: "Upper A & B",
    dayAr: "الأحد والأربعاء · 1–2 سِت",
    dayEn: "Sun & Wed · 1–2 sets",
    exercises: BEBA_SPLIT_UPPER_EXERCISES,
  },
  {
    key: "lower_b",
    titleAr: "Lower B",
    titleEn: "Lower B",
    dayAr: "الثلاثاء · 2–3 سِتات",
    dayEn: "Tue · 2–3 sets",
    exercises: BEBA_SPLIT_LOWER_B_EXERCISES,
  },
];

function getSeenKey(userId: UUID): string {
  return `${STORAGE_KEYS.bebaSplitPromptSeenPrefix}:${userId}`;
}

export function BebaSplitPromptModal({ userId }: { userId: UUID }) {
  const router = useRouter();
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PreviewTab>("lower_a");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    try {
      if (window.localStorage.getItem(getSeenKey(userId)) === "1") return;
    } catch {
      return;
    }

    void fetchPersonalSplit(userId)
      .then((days) => {
        if (!active) return;
        if (isBebaSplitActive(days)) {
          try {
            window.localStorage.setItem(getSeenKey(userId), "1");
          } catch {
            // Ignore storage errors.
          }
          return;
        }
        setOpen(true);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [userId]);

  function markSeen() {
    try {
      window.localStorage.setItem(getSeenKey(userId), "1");
    } catch {
      // Ignore storage errors.
    }
  }

  function dismiss() {
    if (busy) return;
    markSeen();
    setOpen(false);
  }

  async function applyPlan() {
    setBusy(true);
    setError(null);
    try {
      await applySplitTemplate(BEBA_SPLIT_KEY);
      markSeen();
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(
        getLocalizedErrorMessage(
          caught,
          language,
          "معرفناش نطبّق بيبه سبليت دلوقتي. جرّب من صفحة جدولي.",
          "Could not apply Beba Split right now. Try again from My Split.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  const currentTab = PREVIEW_TABS.find((item) => item.key === activeTab) ?? PREVIEW_TABS[0];

  return (
    <div
      className="gc-modal-backdrop fixed inset-0 z-[95] flex items-end p-2 sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("اقتراح بيبه سبليت", "Beba Split suggestion")}
      onClick={dismiss}
    >
      <section
        className="gc-modal-card gc-beba-modal w-full max-w-lg rounded-[26px] p-4 sm:p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="gc-beba-badge-icon shrink-0">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <span className="gc-beba-pill">{t("سبليت مقترح", "Featured split")}</span>
            <h2 className="mt-1.5 text-xl font-black tracking-[-0.03em]">
              {t("بيبه سبليت (Beba Split)", "Beba Split")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-neutral-500">
              {t(
                "تحب تبدأ بالجدول ده؟ سبت لوور · أحد أبر · راحة · ثلاثاء لوور · أربعاء أبر · راحة · راحة.",
                "Want to start with this split? Sat Lower · Sun Upper · Rest · Tue Lower · Wed Upper · Rest · Rest.",
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={dismiss}
            className="gc-icon-button shrink-0 rounded-full"
            aria-label={t("اقفل", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="gc-beba-day-strip mt-3.5" aria-label={t("توزيع أيام بيبه سبليت", "Beba Split weekly schedule")}>
          {[
            { ar: "سبت", en: "Sat", label: "Lower A", rest: false },
            { ar: "أحد", en: "Sun", label: "Upper A", rest: false },
            { ar: "اتنين", en: "Mon", label: t("راحة", "Rest"), rest: true },
            { ar: "تلات", en: "Tue", label: "Lower B", rest: false },
            { ar: "أربع", en: "Wed", label: "Upper B", rest: false },
            { ar: "خميس", en: "Thu", label: t("راحة", "Rest"), rest: true },
            { ar: "جمعة", en: "Fri", label: t("راحة", "Rest"), rest: true },
          ].map((day) => (
            <span key={day.en} className={`gc-beba-day-chip ${day.rest ? "gc-beba-day-chip-rest" : ""}`}>
              <small>{t(day.ar, day.en)}</small>
              <strong>{day.label}</strong>
            </span>
          ))}
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-soft)] p-1" role="tablist">
          {PREVIEW_TABS.map((tab) => {
            const selected = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-xl px-2 py-2 text-center transition ${
                  selected
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm"
                    : "text-[var(--muted-strong)]"
                }`}
              >
                <strong className="block text-xs font-black">
                  {t(tab.titleAr, tab.titleEn)} · {tab.exercises.length}
                </strong>
                <span className="mt-0.5 block truncate text-[9px] font-semibold opacity-80">
                  {t(tab.dayAr, tab.dayEn)}
                </span>
              </button>
            );
          })}
        </div>

        <ul className="gc-beba-preview-list mt-3" aria-label={t("تمارين اليوم", "Day exercises")}>
          {currentTab.exercises.map((exercise) => {
            const hint = getExerciseEffortHint(exercise.name, exercise.sets);
            return (
            <li key={exercise.name} className="gc-beba-preview-row">
              <ExercisePhoto name={exercise.name} muscle={exercise.primaryMuscle} size="sm" />
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-xs font-extrabold">
                  {translateExerciseName(exercise.name, language)}
                </strong>
                <span className="mt-0.5 block truncate text-[11px] font-semibold text-[var(--muted)]">
                  {muscleLabel(exercise.primaryMuscle, language)} · <bdi dir="ltr" className="inline-block tabular-nums">{exercise.repsMin}–{exercise.repsMax}</bdi>{" "}
                  {t("عدات", "reps")} ·{" "}
                  <span className={hint.mode === "rir_1_2" ? "font-bold text-amber-700 dark:text-amber-300" : hint.mode === "control" ? "font-bold text-sky-700 dark:text-sky-300" : "font-bold text-emerald-700 dark:text-emerald-300"}>
                    {t(hint.badgeAr, hint.badgeEn)}
                  </span>
                </span>
              </div>
              <ExerciseVideoButton name={exercise.name} compact />
              <span className="gc-beba-sets-pill shrink-0">
                {exercise.sets === 1 ? (
                  <><Dumbbell className="h-3 w-3" /> {t("1 سِت", "1 set")}</>
                ) : (
                  <><Flame className="h-3 w-3" /> {t(`${exercise.sets} سِتات`, `${exercise.sets} sets`)}</>
                )}
              </span>
            </li>
            );
          })}
        </ul>

        <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--surface-overlay)] px-3 py-2 text-[11px] font-semibold text-neutral-500">
          <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
          <span>
            {t(
              "مرن بالكامل: تقدر تشيل أو تبدّل أو تعدّل أي تمرين أو عدد سِتات في أي وقت.",
              "Fully flexible: remove, swap, or edit any exercise or set count anytime.",
            )}
          </span>
        </div>

        {error ? (
          <p className="mt-3 rounded-xl border border-red-400/20 bg-red-400/10 p-2.5 text-xs font-semibold text-red-400">
            {error}
          </p>
        ) : null}

        <div className="mt-3.5 grid gap-2 sm:grid-cols-[1fr_auto]">
          <button
            type="button"
            disabled={busy}
            onClick={() => void applyPlan()}
            className="gc-primary-button min-h-12 w-full disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? t("بنطبّق بيبه سبليت…", "Applying Beba Split…") : t("طبّق بيبه سبليت", "Apply Beba Split")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={dismiss}
            className="gc-secondary-button min-h-12 px-4 disabled:opacity-50"
          >
            {t("لا، شكراً", "Not now")}
          </button>
        </div>
      </section>
    </div>
  );
}
