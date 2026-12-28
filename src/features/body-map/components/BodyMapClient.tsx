/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/contexts/language-context";
import { getLocalizedErrorMessage } from "@/lib/localization";
import type { UUID } from "@/types";
import {
  fetchMuscleAnalytics,
  type AnalyticsRangeDays,
  type MuscleAnalyticsSummary,
  type MuscleMetric,
} from "@/features/progress/services/progress.service";
import { BodyMap } from "./BodyMap";
import { MuscleActivityLegend } from "./MuscleActivityLegend";
import { MuscleSummary } from "./MuscleSummary";

const RANGES: AnalyticsRangeDays[] = [7, 30, 90];

export function BodyMapClient({ userId }: { userId: UUID }) {
  const { language, t } = useLanguage();
  const [range, setRange] = useState<AnalyticsRangeDays>(30);
  const [metric, setMetric] = useState<MuscleMetric>("sets");
  const [muscles, setMuscles] = useState<MuscleAnalyticsSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    setError(null);
    fetchMuscleAnalytics(userId, range)
      .then(setMuscles)
      .catch((caught) => setError(getLocalizedErrorMessage(caught, language, "معرفناش نحمّل خريطة العضلات.", "Could not load muscle map.")))
      .finally(() => setIsLoading(false));
  }, [language, range, userId]);

  const activity = useMemo(() => muscles.map((item) => ({
    muscle: item.muscle,
    intensity: metric === "sets" ? item.intensityBySets : item.intensityByVolume,
  })), [metric, muscles]);

  return (
    <div className="space-y-4 pb-24">
      <section className="gc-hero-card rounded-[28px] p-5">
        <p className="text-xs font-bold uppercase tracking-[0.15em] opacity-60">{t("سجل تمرينك", "Training log")}</p>
        <h2 className="mt-2 text-2xl font-bold">{t("شوف مجهودك راح لأنهي عضلات", "See which muscles got the work")}</h2>
        <p className="mt-2 text-sm opacity-70">{t("الخريطة بتحسب السِتات اللي خلصتها فعلًا، مش التمارين المكتوبة بس.", "Calculated from completed working sets, not just planned exercises.")}</p>
      </section>

      <div className="flex items-center justify-between gap-3 overflow-x-auto">
        <div className="flex rounded-xl border bg-white p-1 dark:bg-neutral-950">
          {RANGES.map((value) => (
            <button key={value} type="button" onClick={() => setRange(value)} className={`rounded-lg px-3 py-2 text-xs font-bold ${range === value ? "bg-emerald-300 text-neutral-950" : "text-neutral-500"}`}>
              {t(`${value} يوم`, `${value}d`)}
            </button>
          ))}
        </div>
        <div className="flex rounded-xl border bg-white p-1 dark:bg-neutral-950">
          {(["sets", "volume"] as MuscleMetric[]).map((value) => (
            <button key={value} type="button" onClick={() => setMetric(value)} className={`rounded-lg px-3 py-2 text-xs font-bold capitalize ${metric === value ? "bg-emerald-500 text-white" : "text-neutral-500"}`}>
              {value === "sets" ? t("السِتات", "Sets") : t("الحجم", "Volume")}
            </button>
          ))}
        </div>
      </div>

      {error ? <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p> : null}
      {isLoading ? <div className="h-[390px] animate-pulse rounded-[28px] bg-neutral-100 dark:bg-neutral-900" /> : <BodyMap muscleActivity={activity} />}
      <MuscleActivityLegend metricLabel={metric === "sets" ? t("السِتات المكتملة", "completed sets") : t("حجم التمرين", "training volume")} />
      {!isLoading ? <MuscleSummary muscles={muscles} metric={metric} /> : null}
    </div>
  );
}
