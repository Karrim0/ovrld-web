"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, Dumbbell, Layers3 } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { formatLocalizedDate } from "@/lib/localization";
import { formatWeight } from "@/lib/utils/format";
import type { UUID } from "@/types";
import { fetchTrainingTrend, type TrainingTrendPoint } from "../services/progress.service";
import { TrendLineChart } from "./TrendLineChart";

type Metric = "volume" | "sets" | "sessions";

export function TrainingTrendChart({ userId }: { userId: UUID }) {
  const { language, t } = useLanguage();
  const [metric, setMetric] = useState<Metric>("volume");
  const [points, setPoints] = useState<TrainingTrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const metrics: Array<{ key: Metric; label: string; icon: React.ReactNode }> = [
    { key: "volume", label: t("حجم التمرين", "Volume"), icon: <Dumbbell className="h-4 w-4" /> },
    { key: "sets", label: t("السِتات", "Sets"), icon: <Layers3 className="h-4 w-4" /> },
    { key: "sessions", label: t("التمرينات", "Workouts"), icon: <Activity className="h-4 w-4" /> },
  ];

  useEffect(() => {
    let active = true;
    void fetchTrainingTrend(userId, 8)
      .then((next) => { if (active) setPoints(next); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  const chartPoints = useMemo(() => points.map((point) => ({
    label: formatLocalizedDate(point.weekStart, language, { month: "short", day: "numeric" }),
    value: metric === "volume" ? point.volumeKg : metric === "sets" ? point.workingSets : point.sessions,
  })), [language, metric, points]);

  const format = metric === "volume" ? (value: number) => formatWeight(value, language) : (value: number) => Math.round(value).toString();

  return (
    <section className="gc-card p-4 sm:p-5">
      <div>
        <p className="gc-eyebrow">{t("8 أسابيع", "8 weeks")}</p>
        <h3 className="mt-1 text-lg font-black">{t("الاتجاه", "Trend")}</h3>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {metrics.map((item) => (
          <button key={item.key} type="button" onClick={() => setMetric(item.key)} className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${metric === item.key ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted-strong)]"}`}>
            {item.icon}{item.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {loading ? (
          <div className="h-56 animate-pulse rounded-2xl bg-[var(--surface-soft)]" />
        ) : error ? (
          <div className="grid h-48 place-items-center rounded-2xl border border-dashed border-red-400/20 text-sm text-red-600 dark:text-red-300">
            {t("معرفناش نحمّل بيانات التقدم.", "Could not load trend data.")}
          </div>
        ) : (
          <TrendLineChart points={chartPoints} valueLabel={metric} formatValue={format} />
        )}
      </div>
    </section>
  );
}
