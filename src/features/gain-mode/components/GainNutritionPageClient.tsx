"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/language-context";
import { getTodayISODate } from "@/lib/dates";
import { fetchBodyProgress } from "@/features/body-progress/services/body-progress.service";
import type { UUID } from "@/types";
import { fetchGainModeSnapshot } from "../services/gain-mode.service";
import {
  fetchGainNutritionDay,
  readLocalNutritionTargets,
  summarizeNutritionDay,
} from "../services/nutrition.service";
import type { GainModeSnapshot } from "../types";
import { GainNutritionPanel } from "./GainNutritionPanel";

interface LoadedNutritionState {
  snapshot: GainModeSnapshot;
  hasGainProfile: boolean;
}

export function GainNutritionPageClient({ userId }: { userId: UUID }) {
  const { language, t } = useLanguage();
  const [state, setState] = useState<LoadedNutritionState | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    async function load() {
      const gainSnapshot = await fetchGainModeSnapshot(userId, language).catch(() => null);
      if (!active) return;
      if (gainSnapshot) {
        setState({ snapshot: gainSnapshot, hasGainProfile: true });
        return;
      }

      // Standalone food logging for ALL users (no Gain Mode activation required)
      const body = await fetchBodyProgress(userId).catch(() => ({
        goal: null,
        measurements: [],
        latest: null,
        previous: null,
        start: null,
        latestCircumference: null,
        previousCircumference: null,
        nextWeighInAt: null,
        nextBodyMeasurementAt: null,
      }));
      const localTargets = readLocalNutritionTargets(userId);
      const weightKg = body.latest?.weightKg ?? body.start?.weightKg ?? null;
      const estCalories = weightKg ? Math.round((weightKg * 30) / 50) * 50 : 2200;
      const estProtein = weightKg ? Math.round(weightKg * 1.6) : 140;
      const calorieTargetKcal = localTargets.calorieTargetKcal ?? estCalories;
      const proteinTargetGrams = localTargets.proteinTargetGrams ?? estProtein;
      let nutritionAvailable = true;
      const todayNutrition = await fetchGainNutritionDay(
        userId,
        getTodayISODate(),
        calorieTargetKcal,
        proteinTargetGrams,
      ).catch(() => {
        nutritionAvailable = false;
        return summarizeNutritionDay(getTodayISODate(), [], calorieTargetKcal, proteinTargetGrams);
      });

      const standaloneSnapshot: GainModeSnapshot = {
        profile: {
          userId,
          status: "paused",
          ageYears: 25,
          activityLevel: "moderate",
          appetiteLevel: "average",
          mealSizeDifficulty: false,
          dietPattern: "mixed",
          nutritionMode: "simple",
          equationSex: "male",
          physiqueFocus: "balanced",
          supportName: null,
          supportNote: null,
          calorieTargetKcal: localTargets.calorieTargetKcal,
          proteinTargetGrams: localTargets.proteinTargetGrams,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        body,
        calorieTargetKcal,
        calorieTargetIsEstimate: localTargets.calorieTargetKcal === null,
        proteinTargetGrams,
        proteinTargetIsEstimate: localTargets.proteinTargetGrams === null,
        todayNutrition,
        nutritionAvailable,
        primaryNutritionAction: t("سجّل أكلك يوم بيوم", "Log your food daily"),
        supportDetail: t(
          "السعرات والبروتين قدامك لكل الأهداف — زيادة وزن، تنشيف أو تثبيت.",
          "Track calories and protein for any goal — gain, cut, or maintain.",
        ),
        dietSupportDetail: null,
        review: {
          tone: "collect",
          title: t("تسجيل يومي", "Daily tracking"),
          detail: t("تابع أكلك مع وزنك عشان تشوف الصورة كاملة.", "Pair food logging with weigh-ins to see the full trend."),
          cta: t("سجّل الوزن", "Log weight"),
          href: "/progress/body#weight",
          weeklyWeightChangeKg: null,
        },
        training: {
          state: "collecting",
          title: "",
          detail: "",
          href: "/workout/today",
          cta: "",
          trainingDays: 0,
          plannedSets: 0,
          exerciseSlots: 0,
          workoutsCompleted: 0,
          workoutsScheduled: 0,
          adherence: null,
          improvingExercises: 0,
          plateauExercises: 0,
          slippingExercises: 0,
          trackedExercises: 0,
          compatibility: {
            state: "setup",
            score: null,
            focus: "balanced",
            focusLabel: "",
            title: "",
            detail: "",
            lowerBodyShare: null,
            priorityLoads: [],
            maintenanceLoads: [],
            insights: [],
          },
        },
      };
      if (active) setState({ snapshot: standaloneSnapshot, hasGainProfile: false });
    }

    void load().catch(() => { if (active) setState(null); });
    return () => { active = false; };
  }, [language, t, userId]);

  if (state === undefined) return <div className="mt-4 h-64 animate-pulse rounded-[20px] bg-[var(--surface-elevated)]" />;
  if (!state) {
    return (
      <div className="mt-4 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm font-semibold text-red-400">
        {t("معرفناش نحمّل صفحة التغذية دلوقتي.", "Could not load nutrition right now.")}
      </div>
    );
  }

  return (
    <div className="pb-24 pt-3">
      <GainNutritionPanel
        userId={userId}
        snapshot={state.snapshot}
        hasGainProfile={state.hasGainProfile}
      />
    </div>
  );
}
