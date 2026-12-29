"use client";

import { useMemo, useState } from "react";
import { CalendarClock, Check, ChevronDown, Info, Ruler, Save } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import type { ISODateOnlyString, UUID } from "@/types";
import { getTodayISODate } from "@/lib/dates";
import { formatLocalizedDate, getLocalizedErrorMessage } from "@/lib/localization";
import { addBodyMeasurement, saveBodyGoal } from "../services/body-progress.service";
import type { BodyMeasurement, BodyProgressSnapshot } from "../types";

type MetricKey = "waistCm" | "hipsCm" | "chestCm" | "thighCm" | "upperArmCm" | "calfCm" | "neckCm";
type FormKey = "waist" | "hips" | "chest" | "thigh" | "arm" | "calf" | "neck";

const METRICS: Array<{ key: MetricKey; form: FormKey; labelAr: string; labelEn: string; shortAr: string; shortEn: string }> = [
  { key: "waistCm", form: "waist", labelAr: "الوسط", labelEn: "Waist", shortAr: "وسط", shortEn: "Waist" },
  { key: "hipsCm", form: "hips", labelAr: "الأرداف", labelEn: "Hips", shortAr: "أرداف", shortEn: "Hips" },
  { key: "chestCm", form: "chest", labelAr: "الصدر", labelEn: "Chest", shortAr: "صدر", shortEn: "Chest" },
  { key: "thighCm", form: "thigh", labelAr: "الفخذ", labelEn: "Thigh", shortAr: "فخذ", shortEn: "Thigh" },
  { key: "upperArmCm", form: "arm", labelAr: "الذراع", labelEn: "Arm", shortAr: "ذراع", shortEn: "Arm" },
  { key: "calfCm", form: "calf", labelAr: "السمانة", labelEn: "Calf", shortAr: "سمانة", shortEn: "Calf" },
  { key: "neckCm", form: "neck", labelAr: "الرقبة", labelEn: "Neck", shortAr: "رقبة", shortEn: "Neck" },
];

function asNumber(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function cm(value: number | null | undefined, ar: boolean) {
  if (value == null) return "—";
  const num = Number.isInteger(value) ? value : value.toFixed(1);
  return ar ? `${num} سم` : `${num} cm`;
}

function delta(current: number | null | undefined, previous: number | null | undefined, ar: boolean) {
  if (current == null || previous == null) return null;
  const value = Math.round((current - previous) * 10) / 10;
  return { signed: `${value > 0 ? "+" : ""}${value}`, unit: ar ? "سم" : "cm" };
}

function daysUntil(value: string | null) {
  if (!value) return null;
  return Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000);
}

function measurementSummary(measurement: BodyMeasurement, ar: boolean) {
  return METRICS
    .map((metric) => ({ label: ar ? metric.shortAr : metric.shortEn, value: measurement[metric.key] }))
    .filter((item) => item.value != null)
    .slice(0, 3)
    .map((item) => `${item.label} ${Number(item.value).toFixed(Number(item.value) % 1 ? 1 : 0)}`)
    .join(" · ");
}

export function BodyMeasurementsPanel({
  userId,
  snapshot,
  onSaved,
}: {
  userId: UUID;
  snapshot: BodyProgressSnapshot;
  onSaved: () => Promise<void>;
}) {
  const { language, ar, t } = useLanguage();
  const latest = snapshot.latestCircumference;
  const dueInDays = daysUntil(snapshot.nextBodyMeasurementAt);
  const [cadence, setCadence] = useState(String(snapshot.goal?.bodyMeasurementIntervalDays ?? 28));
  const [weight, setWeight] = useState(snapshot.latest?.weightKg ? String(snapshot.latest.weightKg) : "");
  const [measurementDate, setMeasurementDate] = useState<ISODateOnlyString>(getTodayISODate());
  const [waist, setWaist] = useState("");
  const [hips, setHips] = useState("");
  const [chest, setChest] = useState("");
  const [thigh, setThigh] = useState("");
  const [arm, setArm] = useState("");
  const [calf, setCalf] = useState("");
  const [neck, setNeck] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [note, setNote] = useState("");
  const selectedDateMeasurement = snapshot.measurements.find((item) => item.measuredAt.slice(0, 10) === measurementDate) ?? null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const circumferenceMeasurements = useMemo(
    () => snapshot.measurements.filter((measurement) => METRICS.some((metric) => measurement[metric.key] != null)),
    [snapshot.measurements],
  );
  const circumferenceHistory = circumferenceMeasurements.slice(0, 5);

  function currentMetric(key: MetricKey) {
    return circumferenceMeasurements.find((measurement) => measurement[key] != null)?.[key] ?? null;
  }

  function baselineMetric(key: MetricKey) {
    return [...circumferenceMeasurements].reverse().find((measurement) => measurement[key] != null)?.[key] ?? null;
  }

  const formValues: Record<FormKey, string> = { waist, hips, chest, thigh, arm, calf, neck };
  const setters: Record<FormKey, (value: string) => void> = {
    waist: setWaist,
    hips: setHips,
    chest: setChest,
    thigh: setThigh,
    arm: setArm,
    calf: setCalf,
    neck: setNeck,
  };

  async function logMeasurements() {
    setError(null); setMessage(null);
    const weightKg = asNumber(weight);
    if (weightKg === null || weightKg < 20 || weightKg > 500) {
      setError(t("اكتب الوزن وقت القياس.", "Enter your weight at the time of measurement."));
      return;
    }

    const values = Object.fromEntries(Object.entries(formValues).map(([key, value]) => [key, asNumber(value)])) as Record<FormKey, number | null>;
    if (!Object.values(values).some((value) => value !== null)) {
      setError(t("سجّل قياس واحد على الأقل.", "Enter at least one measurement."));
      return;
    }
    if (Object.values(values).some((value) => value !== null && (value < 10 || value > 400))) {
      setError(t("راجع القياسات بالسنتيمتر قبل الحفظ.", "Check the measurements in cm before saving."));
      return;
    }

    if (measurementDate > getTodayISODate()) {
      setError(t("مينفعش تسجّل قياسات في تاريخ مستقبلي.", "You cannot log measurements for a future date."));
      return;
    }

    setBusy(true);
    try {
      await addBodyMeasurement(userId, {
        weightKg,
        bodyFatPercentage: asNumber(bodyFat),
        waistCm: values.waist,
        hipsCm: values.hips,
        chestCm: values.chest,
        thighCm: values.thigh,
        upperArmCm: values.arm,
        calfCm: values.calf,
        neckCm: values.neck,
        note,
        measuredAt: new Date(`${measurementDate}T12:00:00`).toISOString(),
      });
      setWaist(""); setHips(""); setChest(""); setThigh(""); setArm(""); setCalf(""); setNeck(""); setBodyFat(""); setNote("");
      setMessage(t("اتسجلت قياسات الجسم.", "Body measurements saved."));
      await onSaved();
    } catch (caught) {
      const raw = caught instanceof Error ? caught.message : "";
      if (/chest_cm|hips_cm|thigh_cm|upper_arm_cm|body_measurement_interval_days|schema cache|could not find/iu.test(raw)) {
        setError(t("قياسات الجسم محتاجة تحديث قاعدة البيانات مرة واحدة.", "Body measurements require a database schema update."));
      } else {
        setError(getLocalizedErrorMessage(caught, language, "معرفناش نحفظ قياسات الجسم.", "Could not save body measurements."));
      }
    } finally { setBusy(false); }
  }

  async function saveCadence() {
    const days = Number(cadence);
    if (!Number.isInteger(days) || days < 7 || days > 90) {
      setError(t("اختار فترة قياسات من أسبوع لـ 90 يوم.", "Choose an interval between 7 and 90 days."));
      return;
    }
    setBusy(true); setError(null); setMessage(null);
    try {
      await saveBodyGoal(userId, {
        goalType: snapshot.goal?.goalType ?? "track_only",
        targetWeightKg: snapshot.goal?.targetWeightKg ?? null,
        heightCm: snapshot.goal?.heightCm ?? null,
        targetDate: snapshot.goal?.targetDate ?? null,
        weighInIntervalDays: snapshot.goal?.weighInIntervalDays ?? 7,
        bodyMeasurementIntervalDays: days,
      });
      setMessage(t("ميعاد قياسات الجسم اتحفظ.", "Measurement schedule saved."));
      await onSaved();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نحفظ ميعاد القياسات.", "Could not save measurement schedule."));
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <section className="gc-measurements-hero">
        <div className="flex items-center gap-3">
          <span className="gc-measurements-icon"><Ruler className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="gc-eyebrow">{t("تطور الجسم", "Body progress")}</p>
            <h2 className="mt-0.5 text-xl font-black">{t("القياسات", "Measurements")}</h2>
          </div>
          <span className={`gc-day-status ${dueInDays !== null && dueInDays <= 0 ? "gc-day-status-due" : ""}`}>
            {!latest ? t("أول قياس", "First log") : dueInDays === null ? t("كل 4 أسابيع", "Every 4 wks") : dueInDays <= 0 ? t("مستحق", "Due") : t(`بعد ${dueInDays} يوم`, `In ${dueInDays}d`)}
          </span>
        </div>

        {latest ? (
          <div className="gc-body-metric-grid mt-4">
            {METRICS.slice(0, 5).map((metric) => {
              const current = currentMetric(metric.key);
              const change = delta(current, baselineMetric(metric.key), ar);
              return (
                <div key={metric.key} className="gc-body-metric">
                  <span>{ar ? metric.labelAr : metric.labelEn}</span>
                  <strong>{cm(current, ar)}</strong>
                  <small>{change === null ? "—" : <><bdi dir="ltr" className="inline-block tabular-nums">{change.signed}</bdi> {change.unit} {t("من البداية", "from start")}</>}</small>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="gc-measurements-empty mt-4">
            <strong>{t("سجّل نقطة البداية", "Log your baseline")}</strong>
            <span>{t("بعد القياس الجاي هنقارن التغيرات بدل الاعتماد على الوزن لوحده.", "After the next check-in we'll compare real changes instead of relying on scale weight alone.")}</span>
          </div>
        )}
      </section>

      <section className="gc-list-panel">
        <details open={!latest} className="group">
          <summary className="gc-list-row list-none [&::-webkit-details-marker]:hidden">
            <Ruler className="h-4 w-4 text-emerald-500" />
            <span className="min-w-0 flex-1 font-bold">{t("سجّل قياسات جديدة", "Log new measurements")}</span>
            <ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="border-t border-[var(--border)] p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-[10px] font-black text-neutral-500">{t("الوزن وقت القياس · كجم", "Weight · kg")}
                <input value={weight} onChange={(event) => setWeight(event.target.value)} inputMode="decimal" className="gc-input mt-1" placeholder="52.0" />
              </label>
              <label className="text-[10px] font-black text-neutral-500">{t("تاريخ القياس", "Date")}
                <input type="date" value={measurementDate} max={getTodayISODate()} onChange={(event) => setMeasurementDate(event.target.value as ISODateOnlyString)} className="gc-input mt-1" />
              </label>
            </div>
            {selectedDateMeasurement ? (
              <p className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-[10px] font-semibold text-neutral-500">
                {t("في قراءة محفوظة لليوم ده:", "Saved entry for this date:")}{" "}
                <strong className="text-neutral-200">{selectedDateMeasurement.weightKg} {t("كجم", "kg")}</strong>
              </p>
            ) : null}

            <div className="mt-3 grid grid-cols-2 gap-2">
              {METRICS.slice(0, 5).map((metric) => (
                <label key={metric.key} className="text-[10px] font-black text-neutral-500">{ar ? metric.labelAr : metric.labelEn} · {t("سم", "cm")}
                  <input value={formValues[metric.form]} onChange={(event) => setters[metric.form](event.target.value)} inputMode="decimal" className="gc-input mt-1" placeholder="—" />
                </label>
              ))}
            </div>

            <details className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] p-3 group/extra">
              <summary className="flex list-none items-center gap-2 text-xs font-black [&::-webkit-details-marker]:hidden"><span className="min-w-0 flex-1">{t("قياسات إضافية", "More measurements")}</span><ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open/extra:rotate-180" /></summary>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {METRICS.slice(5).map((metric) => (
                  <label key={metric.key} className="text-[10px] font-black text-neutral-500">{ar ? metric.labelAr : metric.labelEn} · {t("سم", "cm")}
                    <input value={formValues[metric.form]} onChange={(event) => setters[metric.form](event.target.value)} inputMode="decimal" className="gc-input mt-1" placeholder="—" />
                  </label>
                ))}
                <label className="text-[10px] font-black text-neutral-500">{t("دهون الجسم % · اختياري", "Body fat % · optional")}
                  <input value={bodyFat} onChange={(event) => setBodyFat(event.target.value)} inputMode="decimal" className="gc-input mt-1" placeholder="—" />
                </label>
                <label className="col-span-2 text-[10px] font-black text-neutral-500">{t("ملاحظة · اختياري", "Note · optional")}
                  <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} className="gc-input mt-1" placeholder={t("مثال: صباحًا قبل الفطار", "e.g. Morning before breakfast")} />
                </label>
              </div>
            </details>

            <button type="button" disabled={busy} onClick={() => void logMeasurements()} className="gc-primary-button mt-3 w-full min-h-11 disabled:opacity-50"><Check className="h-4 w-4" /> {busy ? t("بنسجّل…", "Saving…") : t("احفظ القياسات", "Save measurements")}</button>
          </div>
        </details>
      </section>

      {circumferenceHistory.length ? (
        <section className="gc-list-panel">
          <div className="flex items-center justify-between px-4 py-3"><strong className="text-sm">{t("آخر القياسات", "Recent measurements")}</strong><span className="text-[10px] font-bold text-neutral-500">{t("سم", "cm")}</span></div>
          {circumferenceHistory.map((measurement) => (
            <div key={measurement.id} className="gc-list-row">
              <span className="min-w-0 flex-1"><strong className="block text-xs">{formatLocalizedDate(measurement.measuredAt, language, { day: "numeric", month: "short" })}</strong><span className="mt-0.5 block truncate text-[10px] text-neutral-500">{measurementSummary(measurement, ar)}</span></span>
              <strong className="text-xs tabular-nums">{measurement.weightKg.toFixed(measurement.weightKg % 1 ? 1 : 0)} {t("كجم", "kg")}</strong>
            </div>
          ))}
        </section>
      ) : null}

      <section className="gc-list-panel">
        <details className="group">
          <summary className="gc-list-row list-none [&::-webkit-details-marker]:hidden"><CalendarClock className="h-4 w-4 text-emerald-400" /><span className="min-w-0 flex-1 font-bold">{t("ميعاد القياسات", "Measurement cadence")}</span><span className="text-[10px] font-bold text-neutral-500">{cadence === "28" ? t("كل 4 أسابيع", "Every 4 wks") : t(`كل ${cadence} يوم`, `Every ${cadence}d`)}</span><ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180" /></summary>
          <div className="border-t border-[var(--border)] p-3">
            <div className="grid grid-cols-4 gap-2">
              {[14, 28, 42, 56].map((days) => (
                <button key={days} type="button" onClick={() => setCadence(String(days))} className={`gc-choice-button ${cadence === String(days) ? "gc-choice-button-active" : ""}`}>
                  {days === 14 ? t("أسبوعين", "2w") : days === 28 ? t("4 أسابيع", "4w") : days === 42 ? t("6 أسابيع", "6w") : t("8 أسابيع", "8w")}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => void saveCadence()} className="gc-secondary-button mt-2 w-full"><Save className="h-4 w-4" /> {t("حفظ", "Save")}</button>
          </div>
        </details>
        <details className="group border-t border-[var(--border)]">
          <summary className="gc-list-row list-none [&::-webkit-details-marker]:hidden"><Info className="h-4 w-4 text-neutral-500" /><span className="min-w-0 flex-1 font-bold">{t("إزاي آخد قياس ثابت؟", "How to measure consistently?")}</span><ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180" /></summary>
          <div className="px-4 pb-4 text-xs leading-6 text-neutral-500">{t("نفس مكان الشريط ونفس الوقت قدر الإمكان، من غير شدّ زائد. لو قراءتين مختلفين بوضوح، خد القياس مرة تانية.", "Use the same tape spot and time of day without pulling tight. Re-measure if two readings look noticeably off.")}</div>
        </details>
      </section>

      {error ? <p className="rounded-lg bg-red-400/10 px-3 py-2 text-xs font-semibold text-red-400">{error}</p> : null}
      {message ? <p className="rounded-lg bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-500">{message}</p> : null}
    </div>
  );
}
