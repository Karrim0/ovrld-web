"use client";

import { useMemo, useState } from "react";
import { Award, Ruler, Scale, Sparkles, TrendingUp } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import type { ProfileSex } from "@/types";
import type { BodyMeasurement, BodyProgressSnapshot } from "../types";

type MetricKey = "chestCm" | "waistCm" | "hipsCm" | "thighCm" | "upperArmCm";

const METRICS: Array<{ key: MetricKey; labelAr: string; labelEn: string; shortAr: string; shortEn: string; y: number }> = [
  { key: "chestCm", labelAr: "الصدر", labelEn: "Chest", shortAr: "صدر", shortEn: "Chest", y: 78 },
  { key: "waistCm", labelAr: "الوسط", labelEn: "Waist", shortAr: "وسط", shortEn: "Waist", y: 112 },
  { key: "hipsCm", labelAr: "الأرداف", labelEn: "Hips", shortAr: "أرداف", shortEn: "Hips", y: 142 },
  { key: "thighCm", labelAr: "الفخذ", labelEn: "Thigh", shortAr: "فخذ", shortEn: "Thigh", y: 177 },
  { key: "upperArmCm", labelAr: "الذراع", labelEn: "Arm", shortAr: "ذراع", shortEn: "Arm", y: 96 },
];

function valueText(value: number | null, ar: boolean) {
  if (value === null) return "—";
  const num = Number.isInteger(value) ? value : value.toFixed(1);
  return ar ? `${num} سم` : `${num} cm`;
}

function deltaText(current: number | null, start: number | null, ar: boolean) {
  if (current === null || start === null) return null;
  const delta = Math.round((current - start) * 10) / 10;
  return {
    signed: `${delta > 0 ? "+" : ""}${delta}`,
    unit: ar ? "سم" : "cm",
  };
}

function metricValue(measurement: BodyMeasurement, key: MetricKey) {
  return measurement[key];
}

function MeasurementTrend({ points }: { points: Array<{ date: string; value: number }> }) {
  const { t } = useLanguage();
  if (points.length < 2) {
    return (
      <div className="grid h-24 place-items-center rounded-xl border border-dashed border-[var(--border)] px-2 text-center text-[10px] leading-4 text-neutral-500">
        {t("قياسين لنفس المنطقة هيظهروا الاتجاه هنا.", "Log this area twice to see the trend here.")}
      </div>
    );
  }
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const coords = points.map((point, index) => {
    const x = points.length === 1 ? 50 : 5 + (index / (points.length - 1)) * 90;
    const y = 72 - ((point.value - min) / span) * 50;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 80" className="h-24 w-full" role="img" aria-label={t("اتجاه القياس", "Measurement trend")}>
      <polyline points={coords} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400" />
      {coords.split(" ").map((point, index) => {
        const [x, y] = point.split(",");
        return <circle key={`${point}-${index}`} cx={x} cy={y} r="2.3" fill="currentColor" className="text-emerald-300" />;
      })}
    </svg>
  );
}

export function BodyShapeOverview({ snapshot, sex = null }: { snapshot: BodyProgressSnapshot; sex?: ProfileSex | null }) {
  const { ar, t } = useLanguage();
  const [selected, setSelected] = useState<MetricKey>("hipsCm");
  const circumference = useMemo(
    () => snapshot.measurements.filter((measurement) => METRICS.some((metric) => measurement[metric.key] != null)),
    [snapshot.measurements],
  );
  const latestByMetric = useMemo(
    () => Object.fromEntries(METRICS.map((metric) => [metric.key, circumference.find((measurement) => metricValue(measurement, metric.key) != null)?.[metric.key] ?? null])) as Record<MetricKey, number | null>,
    [circumference],
  );
  const baselineByMetric = useMemo(
    () => Object.fromEntries(METRICS.map((metric) => [metric.key, [...circumference].reverse().find((measurement) => metricValue(measurement, metric.key) != null)?.[metric.key] ?? null])) as Record<MetricKey, number | null>,
    [circumference],
  );
  const previousWaist = useMemo(() => {
    const withWaist = circumference.filter((m) => m.waistCm != null);
    return withWaist.length >= 2 ? withWaist[1].waistCm : null;
  }, [circumference]);
  const previousHips = useMemo(() => {
    const withHips = circumference.filter((m) => m.hipsCm != null);
    return withHips.length >= 2 ? withHips[1].hipsCm : null;
  }, [circumference]);

  const metric = METRICS.find((item) => item.key === selected)!;
  const trend = useMemo(() => [...circumference].reverse().flatMap((measurement) => {
    const value = metricValue(measurement, selected);
    return value == null ? [] : [{ date: measurement.measuredAt, value }];
  }).slice(-12), [circumference, selected]);

  const current = latestByMetric[selected];
  const baseline = baselineByMetric[selected];
  const whr = latestByMetric.waistCm && latestByMetric.hipsCm ? latestByMetric.waistCm / latestByMetric.hipsCm : null;
  const startWhr = baselineByMetric.waistCm && baselineByMetric.hipsCm ? baselineByMetric.waistCm / baselineByMetric.hipsCm : null;

  const weightStart = snapshot.start?.weightKg ?? null;
  const weightCurrent = snapshot.latest?.weightKg ?? null;
  const weightTarget = snapshot.goal?.targetWeightKg ?? null;
  const weightDelta = weightStart != null && weightCurrent != null ? Math.round((weightCurrent - weightStart) * 10) / 10 : null;
  const targetProgress = useMemo(() => {
    if (weightStart == null || weightCurrent == null || weightTarget == null || weightTarget === weightStart) return null;
    const raw = ((weightCurrent - weightStart) / (weightTarget - weightStart)) * 100;
    return Math.max(0, Math.min(100, Math.round(raw)));
  }, [weightCurrent, weightStart, weightTarget]);

  const encouragement = useMemo(() => {
    const waistLatest = latestByMetric.waistCm;
    const hipsLatest = latestByMetric.hipsCm;
    if (waistLatest != null && previousWaist != null && waistLatest < previousWaist) {
      return t(
        "إعادة تشكيل ممتازة: الوسط شدّ مع تحسّن التناسق عن القراءة اللي فاتت!",
        "Strong recomposition: waist tightened and proportions improved since your last log!",
      );
    }
    if (hipsLatest != null && previousHips != null && hipsLatest > previousHips) {
      return t(
        "تطور واضح في الهيبس والتناسق — كمّل على نفس الالتزام.",
        "Clear progress in hip curve and balance — keep the momentum going.",
      );
    }
    if (weightDelta != null && weightDelta > 0 && (snapshot.goal?.goalType === "gain_weight" || snapshot.goal?.goalType === "muscle_gain")) {
      return t(
        `زِدْت +${weightDelta} كجم من البداية — الاستمرارية في الأكل والتمرين بتبني نتيجة حقيقية.`,
        `Up +${weightDelta} kg from your start — steady food and training are paying off.`,
      );
    }
    return t(
      "سجّل وزنك وقياساتك بانتظام عشان نعرضلك تطور التناسق الحقيقي.",
      "Log weight and measurements steadily to unlock your symmetry trend.",
    );
  }, [latestByMetric.hipsCm, latestByMetric.waistCm, previousHips, previousWaist, snapshot.goal?.goalType, t, weightDelta]);

  const milestones = useMemo(() => {
    const list: Array<{ label: string; delta: string; positive: boolean }> = [];
    if (weightDelta != null && weightDelta !== 0) {
      list.push({
        label: t("الوزن", "Weight"),
        delta: `${weightDelta > 0 ? "+" : ""}${weightDelta} ${t("كجم", "kg")}`,
        positive: snapshot.goal?.goalType === "lose_weight" ? weightDelta < 0 : weightDelta > 0,
      });
    }
    for (const key of ["hipsCm", "thighCm", "waistCm", "chestCm"] as const) {
      const latestVal = latestByMetric[key];
      const baseVal = baselineByMetric[key];
      if (latestVal != null && baseVal != null && latestVal !== baseVal) {
        const diff = Math.round((latestVal - baseVal) * 10) / 10;
        const m = METRICS.find((item) => item.key === key)!;
        const isGood = key === "waistCm" ? diff <= 0 : diff > 0;
        list.push({
          label: ar ? m.labelAr : m.labelEn,
          delta: `${diff > 0 ? "+" : ""}${diff} ${t("سم", "cm")}`,
          positive: isGood,
        });
      }
    }
    return list;
  }, [ar, baselineByMetric, latestByMetric, snapshot.goal?.goalType, t, weightDelta]);

  const whrBarPercent = useMemo(() => {
    if (whr === null) return null;
    if (sex === "male") {
      return Math.max(8, Math.min(100, Math.round(((1.0 - whr) / 0.2) * 100)));
    }
    return Math.max(8, Math.min(100, Math.round(((0.86 - whr) / 0.16) * 100)));
  }, [sex, whr]);

  return (
    <div className="space-y-3">
      {(milestones.length > 0 || whr !== null || targetProgress !== null) ? (
        <section className="gc-card border-[color:color-mix(in_srgb,var(--accent)_22%,var(--border))] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-strong)]">
              <Award className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="gc-eyebrow">{t("تطور التناسق والإنجازات", "Shape & progress highlights")}</p>
              <p className="mt-1 text-xs font-bold leading-5 text-[var(--foreground)]">{encouragement}</p>
            </div>
          </div>

          {milestones.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {milestones.map((item) => {
                const [signed, ...unitParts] = item.delta.split(" ");
                return (
                  <span
                    key={item.label}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-black ${
                      item.positive
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300"
                        : "border-[var(--border)] bg-[var(--surface-soft)] text-[var(--muted-strong)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    <bdi dir="ltr" className="inline-block tabular-nums">{signed}</bdi>
                    <span>{unitParts.join(" ")}</span>
                  </span>
                );
              })}
            </div>
          ) : null}

          {whr !== null ? (
            <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[var(--muted-strong)]">{t("نسبة الوسط / الأرداف (WHR)", "Waist-to-Hip Ratio (WHR)")}</span>
                <bdi dir="ltr" className="inline-block font-black tabular-nums text-[var(--foreground)]">
                  {startWhr !== null && Math.abs(startWhr - whr) >= 0.005 ? `${startWhr.toFixed(2)} → ` : ""}
                  {whr.toFixed(2)}
                </bdi>
              </div>
              {whrBarPercent !== null ? (
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]">
                  <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${whrBarPercent}%` }} />
                </div>
              ) : null}
              <p className="mt-1.5 text-[10px] font-semibold text-[var(--muted)]">
                {sex === "male"
                  ? t("النطاق المتوازن الشائع للرجال حول 0.80–0.90.", "Common balanced range for men is around 0.80–0.90.")
                  : t("كل ما النسبة تقرب من 0.70–0.75، تناسق الساعة الرملية بيبان أكتر.", "Closer to 0.70–0.75 highlights a balanced hourglass curve.")}
              </p>
            </div>
          ) : null}

          {targetProgress !== null && weightTarget != null ? (
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span className="text-[var(--muted)]">{t(`التقدم نحو ${weightTarget} كجم`, `Progress to ${weightTarget} kg`)}</span>
                <bdi dir="ltr" className="inline-block tabular-nums text-[var(--accent-strong)]">{targetProgress}%</bdi>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]">
                <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${targetProgress}%` }} />
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="gc-shape-hero">
        <div className="flex items-center gap-3"><span className="gc-shape-icon"><Sparkles className="h-5 w-5" /></span><div className="min-w-0 flex-1"><p className="gc-eyebrow">{t("تطور الجسم", "Body progress")}</p><h2 className="mt-0.5 text-xl font-black">{t("خريطة القياسات", "Measurement map")}</h2></div></div>
        <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{t("الرسم بيوضح مكان القياس فقط؛ التغير الحقيقي هو الأرقام والشارت، مش الشكل التوضيحي.", "The outline only shows measurement sites; real change lives in the numbers and chart.")}</p>

        <div className="gc-shape-layout mt-4">
          <div className="gc-body-silhouette" aria-hidden="true">
            <svg viewBox="0 0 180 250" className="h-full w-full">
              <defs>
                <linearGradient id="bodyFill" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".18" /><stop offset="100%" stopColor="currentColor" stopOpacity=".05" /></linearGradient>
              </defs>
              <circle cx="90" cy="30" r="20" fill="url(#bodyFill)" stroke="currentColor" strokeOpacity=".35" />
              {sex === "male" ? <path d="M61 54 C54 68 55 89 60 105 C65 122 69 133 66 149 C62 171 55 196 58 231 L79 231 C82 202 85 180 90 158 C95 180 98 202 101 231 L122 231 C125 196 118 171 114 149 C111 133 115 122 120 105 C125 89 126 68 119 54 C108 58 100 61 90 61 C80 61 72 58 61 54Z" fill="url(#bodyFill)" stroke="currentColor" strokeOpacity=".45" /> : <path d="M68 54 C59 66 57 84 60 101 C63 116 68 127 64 145 C60 165 51 190 55 231 L78 231 C80 202 84 178 90 158 C96 178 100 202 102 231 L125 231 C129 190 120 165 116 145 C112 127 117 116 120 101 C123 84 121 66 112 54 C104 59 97 62 90 62 C83 62 76 59 68 54Z" fill="url(#bodyFill)" stroke="currentColor" strokeOpacity=".45" />}
              <path d="M63 66 C46 76 40 100 39 128" fill="none" stroke="currentColor" strokeOpacity=".3" strokeLinecap="round" />
              <path d="M117 66 C134 76 140 100 141 128" fill="none" stroke="currentColor" strokeOpacity=".3" strokeLinecap="round" />
              {METRICS.filter((item) => item.key !== "upperArmCm").map((item) => <line key={item.key} x1={item.key === "waistCm" ? 65 : item.key === "thighCm" ? 61 : 59} x2={item.key === "waistCm" ? 115 : item.key === "thighCm" ? 119 : 121} y1={item.y} y2={item.y} stroke="currentColor" strokeWidth={selected === item.key ? 3 : 1.4} strokeOpacity={selected === item.key ? .9 : .22} strokeLinecap="round" />)}
              <line x1="42" x2="63" y1="96" y2="96" stroke="currentColor" strokeWidth={selected === "upperArmCm" ? 3 : 1.4} strokeOpacity={selected === "upperArmCm" ? .9 : .22} strokeLinecap="round" />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <div className="gc-shape-selected">
              <span>{ar ? metric.labelAr : metric.labelEn}</span>
              <strong>{valueText(current, ar)}</strong>
              <small>
                {(() => {
                  const d = deltaText(current, baseline, ar);
                  return d ? <><bdi dir="ltr" className="inline-block tabular-nums">{d.signed}</bdi> {d.unit} {t("من البداية", "from start")}</> : "—";
                })()}
              </small>
            </div>
            <div className="mt-2"><MeasurementTrend points={trend} /></div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {METRICS.map((item) => <button key={item.key} type="button" onClick={() => setSelected(item.key)} className={`gc-shape-metric-button ${selected === item.key ? "gc-shape-metric-active" : ""}`}><span>{ar ? item.shortAr : item.shortEn}</span><strong>{latestByMetric[item.key] == null ? "—" : Number(latestByMetric[item.key]!).toFixed(Number(latestByMetric[item.key]!) % 1 ? 1 : 0)}</strong></button>)}
        </div>
      </section>

      <section className="gc-list-panel overflow-hidden">
        <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-[var(--border)]">
          <div className="gc-plan-stat"><Scale className="h-4 w-4" /><span>{t("الوزن", "Weight")}</span><strong>{snapshot.latest ? `${snapshot.latest.weightKg.toFixed(snapshot.latest.weightKg % 1 ? 1 : 0)} ${t("كجم", "kg")}` : "—"}</strong></div>
          <div className="gc-plan-stat"><Ruler className="h-4 w-4" /><span>{t("قياسات", "Logs")}</span><strong>{circumference.length}</strong></div>
          <div className="gc-plan-stat"><TrendingUp className="h-4 w-4" /><span>{t("وسط/أرداف", "Waist/Hip")}</span><strong>{whr === null ? "—" : whr.toFixed(2)}</strong></div>
        </div>
      </section>
    </div>
  );
}
