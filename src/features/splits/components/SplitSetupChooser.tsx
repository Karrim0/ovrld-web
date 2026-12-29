"use client";

import { getLocalizedErrorMessage, muscleLabel, setsLabel, translateExerciseName } from "@/lib/localization";
import { useLanguage } from "@/contexts/language-context";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Dumbbell,
  LayoutTemplate,
  Loader2,
  PencilRuler,
  Sparkles,
  X,
} from "lucide-react";
import { ExercisePhoto } from "@/features/exercises/components/ExercisePhoto";
import { ExerciseVideoButton } from "@/features/exercises/components/ExerciseVideoButton";
import { getExerciseEffortHint } from "@/features/exercises/constants/exercise-guidance";
import {
  ARNOLD_UL_CHEST_BACK_EXERCISES,
  ARNOLD_UL_LEGS_CORE_EXERCISES,
  ARNOLD_UL_LOWER_EXERCISES,
  ARNOLD_UL_SHOULDERS_ARMS_EXERCISES,
  ARNOLD_UL_SPLIT_PLAN,
  ARNOLD_UL_UPPER_EXERCISES,
} from "../constants/arnold-ul-split";
import {
  BEBA_SPLIT_LOWER_A_EXERCISES,
  BEBA_SPLIT_LOWER_B_EXERCISES,
  BEBA_SPLIT_UPPER_EXERCISES,
} from "../constants/beba-split";
import type { StarterPlanKey } from "../types";
import { STARTER_PLANS } from "../constants/starter-plans";
import { applySplitTemplate } from "../services/split.service";

interface SplitSetupChooserProps {
  onChanged: () => Promise<void>;
}

const STARTERS = STARTER_PLANS;

export function SplitSetupChooser({ onChanged }: SplitSetupChooserProps) {
  const { language } = useLanguage();
  const ar = language === "ar";
  const [starterOpen, setStarterOpen] = useState(false);
  const [bebaPreviewOpen, setBebaPreviewOpen] = useState(false);
  const [bebaPreviewTab, setBebaPreviewTab] = useState<"lower_a" | "upper" | "lower_b">("lower_a");
  const [arnoldPreviewOpen, setArnoldPreviewOpen] = useState(false);
  const [arnoldPreviewTab, setArnoldPreviewTab] = useState<
    "chest_back" | "legs_core" | "shoulders_arms" | "upper" | "lower"
  >("chest_back");
  const [busyKey, setBusyKey] = useState<StarterPlanKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  const bebaTabs = [
    { key: "lower_a" as const, title: "Lower A", exercises: BEBA_SPLIT_LOWER_A_EXERCISES },
    { key: "upper" as const, title: "Upper A/B", exercises: BEBA_SPLIT_UPPER_EXERCISES },
    { key: "lower_b" as const, title: "Lower B", exercises: BEBA_SPLIT_LOWER_B_EXERCISES },
  ];
  const activeBebaTab = bebaTabs.find((tab) => tab.key === bebaPreviewTab) ?? bebaTabs[0];

  const arnoldTabs = [
    {
      key: "chest_back" as const,
      title: ar ? "بنج وظهر" : "Chest & Back",
      dayLabel: ar ? "السبت" : "Sat",
      notes: ARNOLD_UL_SPLIT_PLAN.days[0]?.notes ?? "",
      exercises: ARNOLD_UL_CHEST_BACK_EXERCISES,
    },
    {
      key: "legs_core" as const,
      title: ar ? "رجل وكور" : "Legs & Core",
      dayLabel: ar ? "الأحد" : "Sun",
      notes: ARNOLD_UL_SPLIT_PLAN.days[1]?.notes ?? "",
      exercises: ARNOLD_UL_LEGS_CORE_EXERCISES,
    },
    {
      key: "shoulders_arms" as const,
      title: ar ? "كتف ودراع" : "Shoulders & Arms",
      dayLabel: ar ? "الاتنين" : "Mon",
      notes: ARNOLD_UL_SPLIT_PLAN.days[2]?.notes ?? "",
      exercises: ARNOLD_UL_SHOULDERS_ARMS_EXERCISES,
    },
    {
      key: "upper" as const,
      title: ar ? "أبر" : "Upper",
      dayLabel: ar ? "الأربع" : "Wed",
      notes: ARNOLD_UL_SPLIT_PLAN.days[4]?.notes ?? "",
      exercises: ARNOLD_UL_UPPER_EXERCISES,
    },
    {
      key: "lower" as const,
      title: ar ? "لوور" : "Lower",
      dayLabel: ar ? "الخميس" : "Thu",
      notes: ARNOLD_UL_SPLIT_PLAN.days[5]?.notes ?? "",
      exercises: ARNOLD_UL_LOWER_EXERCISES,
    },
  ];
  const activeArnoldTab = arnoldTabs.find((tab) => tab.key === arnoldPreviewTab) ?? arnoldTabs[0];

  const arnoldPlan = STARTERS.find((plan) => plan.key === "arnold_ul_5");

  async function apply(key: StarterPlanKey) {
    const selected = STARTERS.find((plan) => plan.key === key);
    const warning = key === "manual"
      ? ar
        ? "تبدأ بجدول فاضي؟ جدولك الأساسي الحالي هيتبدّل، وتقدر تضيف الأيام والتمارين بعدها."
        : "Start with an empty plan? Your current base plan will be replaced and you can build it from there."
      : ar
        ? `تستخدم ${selected?.titleAr ?? "الجدول ده"}؟ جدولك الأساسي الحالي هيتبدّل، وتقدر تعدّل كل حاجة بعدين.`
        : `Use ${selected?.titleEn ?? "this plan"}? Your current base plan will be replaced, and you can edit everything later.`;
    if (!window.confirm(warning)) return;

    setBusyKey(key);
    setError(null);
    try {
      await applySplitTemplate(key);
      await onChanged();
      setStarterOpen(false);
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نعمل الجدول.", "We could not apply this plan. Please try again."));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div>
      <section className="gc-plan-builder rounded-[24px] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="gc-plan-builder-icon"><LayoutTemplate className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="gc-eyebrow">{ar ? "إعداد الجدول" : "Plan setup"}</p>
            <h2 className="mt-1 text-xl font-black tracking-[-0.025em]">
              {ar ? "ابدأ من نقطة واضحة" : "Choose a clear starting point"}
            </h2>
            <p className="mt-1 text-sm leading-6 text-neutral-500">
              {ar
                ? "اختار خطة جاهزة، استورد جدولك الحالي، أو ابدأ من الصفر. أي اختيار تقدر تعدّله بعدين."
                : "Choose a ready plan, import the plan you already use, or build from scratch. Every option stays editable."}
            </p>
          </div>
        </div>

        {arnoldPlan ? (
          <div className="gc-plan-recommended mt-4">
            <div className="flex items-start gap-3">
              <span className="gc-plan-recommended-mark"><Dumbbell className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm font-black">{ar ? arnoldPlan.titleAr : arnoldPlan.titleEn}</strong>
                  <span className="gc-beba-pill">{ar ? "جدول مميز" : "Featured"}</span>
                  <span className="gc-plan-chip"><bdi dir="ltr">5</bdi> {ar ? "أيام" : "days"}</span>
                </div>
                <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{ar ? arnoldPlan.detailAr : arnoldPlan.detailEn}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {arnoldTabs.map((tab) => (
                    <span key={tab.key} className="gc-plan-chip">
                      {tab.dayLabel} · {tab.title} · <bdi dir="ltr">{tab.exercises.length}</bdi>
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
              <button
                type="button"
                disabled={Boolean(busyKey)}
                onClick={() => void apply("arnold_ul_5")}
                className="gc-primary-button w-full"
              >
                {busyKey === "arnold_ul_5" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Dumbbell className="h-4 w-4" />}
                {busyKey === "arnold_ul_5"
                  ? ar ? "بنجهز أرنولد + أبر / لوور…" : "Preparing Arnold + Upper / Lower…"
                  : ar ? "طبّق أرنولد + أبر / لوور" : "Apply Arnold + Upper / Lower"}
              </button>
              <button
                type="button"
                onClick={() => setArnoldPreviewOpen((value) => !value)}
                className="gc-secondary-button px-3"
                aria-expanded={arnoldPreviewOpen}
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${arnoldPreviewOpen ? "rotate-180" : ""}`} />
                {ar ? "معاينة التمارين" : "Preview"}
              </button>
            </div>
            {arnoldPreviewOpen ? (
              <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                <div className="flex gap-1 overflow-x-auto rounded-xl bg-[var(--surface-soft)] p-1">
                  {arnoldTabs.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setArnoldPreviewTab(tab.key)}
                      className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-black transition ${
                        tab.key === arnoldPreviewTab
                          ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                          : "text-[var(--muted-strong)]"
                      }`}
                    >
                      {tab.title} · <bdi dir="ltr">{tab.exercises.length}</bdi>
                    </button>
                  ))}
                </div>
                {activeArnoldTab.notes ? (
                  <p className="rounded-xl bg-[var(--surface-soft)] px-3 py-2 text-[11px] font-semibold leading-5 text-[var(--muted-strong)]">
                    {activeArnoldTab.notes}
                  </p>
                ) : null}
                <ol className="gc-beba-preview-list">
                  {activeArnoldTab.exercises.map((exercise, index) => (
                    <li key={`${activeArnoldTab.key}-${exercise.name}`} className="gc-beba-preview-row">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[var(--surface-soft)] text-[11px] font-black text-[var(--muted-strong)] tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="truncate text-xs font-extrabold">{translateExerciseName(exercise.name, language)}</strong>
                          {exercise.notes ? (
                            <span className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted-strong)]">
                              {ar ? exercise.notes : "Optional"}
                            </span>
                          ) : null}
                        </div>
                        <span className="block truncate text-[10px] font-semibold text-[var(--muted)]">
                          {muscleLabel(exercise.primaryMuscle, language)}
                        </span>
                      </div>
                      <span className="gc-beba-sets-pill shrink-0">
                        {setsLabel(exercise.sets, language)} · <bdi dir="ltr" className="tabular-nums">{exercise.repsMin}–{exercise.repsMax}</bdi>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button type="button" disabled={Boolean(busyKey)} onClick={() => setStarterOpen(true)} className="gc-plan-path-card">
            <span className="gc-plan-path-icon"><LayoutTemplate className="h-4.5 w-4.5" /></span>
            <span className="min-w-0 flex-1 text-start">
              <strong>{ar ? "الخطط الجاهزة" : "Ready plans"}</strong>
              <small><bdi dir="ltr">3–6</bdi> {ar ? "أيام" : "days"}</small>
            </span>
            <ArrowRight className="gc-plan-path-arrow h-4 w-4" />
          </button>

          <button type="button" disabled={Boolean(busyKey)} onClick={() => void apply("manual")} className="gc-plan-path-card">
            <span className="gc-plan-path-icon"><PencilRuler className="h-4.5 w-4.5" /></span>
            <span className="min-w-0 flex-1 text-start">
              <strong>{ar ? "صمّم جدولك براحتك" : "Customize your split"}</strong>
              <small>{ar ? "أسبوع فاضي للتخصيص" : "Start from empty week"}</small>
            </span>
            {busyKey === "manual" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="gc-plan-path-arrow h-4 w-4" />}
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--surface-overlay)] px-3 py-2 text-[11px] font-semibold text-neutral-500">
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>{ar ? "مفيش اختيار نهائي: الأيام والتمارين والأهداف كلها قابلة للتعديل." : "Nothing is locked: days, exercises and targets can all be edited later."}</span>
        </div>

        {error ? <p className="mt-3 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm font-semibold text-red-300">{error}</p> : null}
      </section>

      {starterOpen ? (
        <div className="gc-modal-backdrop fixed inset-0 z-[85] flex items-end p-2 sm:items-center sm:justify-center sm:p-3" role="dialog" aria-modal="true" aria-label={ar ? "اختار جدول جاهز" : "Choose a ready plan"}>
          <section className="gc-modal-card w-full max-w-lg rounded-[24px] p-4 sm:rounded-[26px] sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="gc-eyebrow">{ar ? "الخطط الجاهزة" : "Ready plans"}</p>
                <h3 className="mt-1 text-xl font-black">{ar ? "اختار الهيكل الأقرب لهدفك" : "Choose the structure closest to your goal"}</h3>
                <p className="mt-1 text-sm leading-5 text-neutral-500">{ar ? "شوف عدد الأيام والتركيز قبل ما تطبق الخطة." : "Compare days and focus before applying a plan."}</p>
              </div>
              <button type="button" onClick={() => setStarterOpen(false)} className="gc-icon-button rounded-full" aria-label={ar ? "اقفل" : "Close"}><X className="h-5 w-5" /></button>
            </div>

            <div className="mt-4 max-h-[65dvh] space-y-2 overflow-y-auto pe-0.5">
              {STARTERS.map((starter) => {
                const isGirlsPlan = Boolean(starter.womenFocused);
                if (isGirlsPlan) {
                  return (
                    <div key={starter.key} className="gc-ready-plan-row-girls overflow-hidden">
                      <div className="flex items-start gap-3 p-3">
                        <span className="gc-ready-plan-days gc-girls-days-badge">
                          <strong>{starter.days}</strong>
                          <small>{ar ? "أيام" : "days"}</small>
                        </span>
                        <div className="min-w-0 flex-1 text-start">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="text-sm">{ar ? starter.titleAr : starter.titleEn}</strong>
                            <span className="gc-girls-pill">
                              <Sparkles className="h-3 w-3" />
                              {ar ? "مميز للبنات" : "For Girls"}
                            </span>
                          </div>
                          <small className="mt-1 block text-xs leading-5 text-[var(--muted)]">
                            {ar ? starter.detailAr : starter.detailEn}
                          </small>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => void apply(starter.key)}
                              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-pink-600 px-3 text-xs font-black text-white transition hover:bg-pink-700 disabled:opacity-50 dark:bg-pink-400 dark:text-[#2d0618] dark:hover:bg-pink-300"
                            >
                              {busyKey === starter.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                              {busyKey === starter.key
                                ? ar ? "بنجهز الجدول…" : "Preparing…"
                                : ar ? "طبّق الجدول" : "Apply plan"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setBebaPreviewOpen((value) => !value)}
                              aria-expanded={bebaPreviewOpen}
                              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-pink-400/35 bg-[var(--surface-elevated)] px-2.5 text-xs font-bold text-pink-700 transition hover:bg-pink-50 dark:text-pink-200 dark:hover:bg-pink-500/10"
                            >
                              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${bebaPreviewOpen ? "rotate-180" : ""}`} />
                              {ar ? "معاينة التمارين" : "Preview"}
                            </button>
                          </div>
                        </div>
                      </div>
                      {bebaPreviewOpen ? (
                        <div className="gc-girls-preview-box space-y-2 p-3">
                          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-soft)] p-1">
                            {bebaTabs.map((tab) => (
                              <button
                                key={tab.key}
                                type="button"
                                onClick={() => setBebaPreviewTab(tab.key)}
                                className={`rounded-lg px-2 py-1.5 text-[11px] font-black transition ${
                                  tab.key === bebaPreviewTab
                                    ? "gc-girls-tab-active"
                                    : "text-[var(--muted-strong)]"
                                }`}
                              >
                                {tab.title} · {tab.exercises.length}
                              </button>
                            ))}
                          </div>
                          <ul className="gc-beba-preview-list">
                            {activeBebaTab.exercises.map((exercise) => {
                              const hint = getExerciseEffortHint(exercise.name, exercise.sets);
                              return (
                                <li key={exercise.name} className="gc-beba-preview-row">
                                  <ExercisePhoto name={exercise.name} muscle={exercise.primaryMuscle} size="sm" />
                                  <div className="min-w-0 flex-1">
                                    <strong className="block truncate text-xs font-extrabold">{translateExerciseName(exercise.name, language)}</strong>
                                    <span className="block truncate text-[10px] font-semibold text-[var(--muted)]">
                                      {muscleLabel(exercise.primaryMuscle, language)} · {setsLabel(exercise.sets, language)} · <bdi dir="ltr" className="inline-block tabular-nums">{exercise.repsMin}–{exercise.repsMax}</bdi> ·{" "}
                                      <span className={hint.mode === "rir_1_2" ? "font-bold text-amber-700 dark:text-amber-300" : hint.mode === "control" ? "font-bold text-sky-700 dark:text-sky-300" : "font-bold text-emerald-700 dark:text-emerald-300"}>
                                        {ar ? hint.badgeAr : hint.badgeEn}
                                      </span>
                                    </span>
                                  </div>
                                  <ExerciseVideoButton name={exercise.name} compact />
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  );
                }

                return (
                  <button
                    key={starter.key}
                    type="button"
                    disabled={Boolean(busyKey)}
                    onClick={() => void apply(starter.key)}
                    className={`gc-ready-plan-row ${starter.featured || starter.recommendedForGain ? "gc-ready-plan-row-recommended" : ""}`}
                  >
                    <span className="gc-ready-plan-days"><strong>{starter.days}</strong><small>{ar ? "أيام" : "days"}</small></span>
                    <span className="min-w-0 flex-1 text-start">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-sm">{ar ? starter.titleAr : starter.titleEn}</strong>
                        {starter.featured ? <span className="gc-beba-pill">{ar ? "جدول مميز" : "Featured"}</span> : null}
                        {starter.recommendedForGain ? <span className="gc-plan-recommended-badge">{ar ? "زيادة وزن" : "Lean gain"}</span> : null}
                      </span>
                      <small className="mt-1 block text-xs leading-5 text-neutral-500">{ar ? starter.detailAr : starter.detailEn}</small>
                    </span>
                    {busyKey === starter.key ? <Loader2 className="h-5 w-5 animate-spin text-emerald-300" /> : <ArrowRight className="h-4 w-4 shrink-0 text-neutral-500" />}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
