"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpLeft,
  BellRing,
  CalendarClock,
  Check,
  ChevronDown,
  Gauge,
  Minus,
  Pencil,
  Plus,
  Save,
  Scale,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Utensils,
  X,
} from "lucide-react";
import { STORAGE_KEYS } from "@/config/storage";
import { useLanguage } from "@/contexts/language-context";
import type { ISODateOnlyString, ProfileSex, UUID } from "@/types";
import { addDaysToDate, getTodayISODate, parseISODateOnly, toISODateOnly } from "@/lib/dates";
import { fetchProfile } from "@/features/profile/services/profile.service";
import { formatLocalizedDate, getLocalizedErrorMessage } from "@/lib/localization";
import type { AppLanguage } from "@/lib/localization/runtime";
import { formatWeight } from "@/lib/utils/format";
import {
  addBodyMeasurement,
  deleteBodyMeasurement,
  fetchBodyProgress,
  notifyBodyUpdated,
  saveBodyGoal,
  updateBodyMeasurement,
} from "../services/body-progress.service";
import type { BodyGoalType, BodyMeasurement, BodyProgressSnapshot } from "../types";
import { calculateMovingAverage, calculateWeeklyWeightRate } from "../utils/weight-stats";
import { BodyMeasurementsPanel } from "./BodyMeasurementsPanel";
import { BodyShapeOverview } from "./BodyShapeOverview";

const GOAL_TYPE_OPTIONS: Array<{ value: BodyGoalType; ar: string; en: string }> = [
  { value: "muscle_gain", ar: "زيادة عضل", en: "Muscle gain" },
  { value: "gain_weight", ar: "زيادة وزن (Gain Mode)", en: "Gain weight (Gain Mode)" },
  { value: "lose_weight", ar: "تنشيف / خسارة وزن", en: "Fat loss / cut" },
  { value: "recomposition", ar: "إعادة تشكيل الجسم", en: "Recomposition" },
  { value: "maintain_weight", ar: "تثبيت الوزن", en: "Maintain weight" },
  { value: "track_only", ar: "متابعة فقط", en: "Track only" },
];

function asNumber(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function daysUntil(value: string | null) {
  if (!value) return null;
  return Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000);
}

function getBodyProgressLoadMessage(error: unknown, language: AppLanguage) {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const bodySchemaMissing = /user_body_goals|body_measurements/iu.test(raw)
    && /schema cache|does not exist|could not find/iu.test(raw);
  if (bodySchemaMissing) {
    return language === "ar"
      ? "متابعة الجسم محتاجة تحديث قاعدة البيانات مرة واحدة قبل ما تشتغل."
      : "Body tracking needs a one-time database update before it can load.";
  }
  return getLocalizedErrorMessage(error, language, "معرفناش نحمّل متابعة جسمك.", "Could not load body tracking.");
}

function WeightSparkline({ snapshot }: { snapshot: BodyProgressSnapshot }) {
  const { language, t } = useLanguage();
  const points = [...snapshot.measurements].reverse().slice(-14);
  if (points.length < 2) {
    return (
      <div className="grid h-28 place-items-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 text-center text-xs leading-5 text-neutral-500">
        {t("سجّل وزنك مرتين عشان نبدأ نرسم الاتجاه الحقيقي بدل ما نحكم من قراءة واحدة.", "Log your weight twice to start plotting your true trend instead of judging one reading.")}
      </div>
    );
  }

  const weights = points.map((point) => point.weightKg);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const span = Math.max(0.5, max - min);
  const coords = points.map((point, index) => {
    const x = points.length === 1 ? 50 : (index / (points.length - 1)) * 100;
    const y = 78 - ((point.weightKg - min) / span) * 58;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
      <svg viewBox="0 0 100 88" className="h-32 w-full overflow-visible" role="img" aria-label={t("اتجاه الوزن", "Weight trend")}>
        <defs>
          <linearGradient id="weightArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.2" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polyline points={`0,82 ${coords} 100,82`} fill="url(#weightArea)" stroke="none" className="text-emerald-300" />
        <polyline points={coords} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-300" />
        {points.map((point, index) => {
          const [x, y] = coords.split(" ")[index].split(",");
          return <circle key={point.id} cx={x} cy={y} r="2.2" fill="currentColor" className="text-emerald-200" />;
        })}
      </svg>
      <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-neutral-500">
        <span>{formatLocalizedDate(points[0].measuredAt, language, { day: "numeric", month: "short" })}</span>
        <span className="tabular-nums">{formatWeight(min, language)} – {formatWeight(max, language)}</span>
        <span>{formatLocalizedDate(points.at(-1)!.measuredAt, language, { day: "numeric", month: "short" })}</span>
      </div>
    </div>
  );
}

export function BodyProgressClient({ userId }: { userId: UUID }) {
  const { language, t } = useLanguage();
  const actualToday = getTodayISODate();
  const yesterday = useMemo(() => toISODateOnly(addDaysToDate(parseISODateOnly(actualToday), -1)), [actualToday]);

  const [snapshot, setSnapshot] = useState<BodyProgressSnapshot | null>(null);
  const [profileSex, setProfileSex] = useState<ProfileSex | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [intervalDays, setIntervalDays] = useState("7");
  const [goalType, setGoalType] = useState<BodyGoalType>("track_only");
  const [targetWeightInput, setTargetWeightInput] = useState("");
  const [heightInput, setHeightInput] = useState("");
  const [activeView, setActiveView] = useState<"overview" | "weight" | "measurements">("overview");

  const [weight, setWeight] = useState("");
  const [measurementDate, setMeasurementDate] = useState<ISODateOnlyString>(actualToday);
  const [bodyFat, setBodyFat] = useState("");
  const [note, setNote] = useState("");

  // Inline weigh-in history editing
  const [editingId, setEditingId] = useState<UUID | null>(null);
  const [editWeight, setEditWeight] = useState("");
  const [editBodyFat, setEditBodyFat] = useState("");

  const selectedDateMeasurement = snapshot?.measurements.find((item) => item.measuredAt.slice(0, 10) === measurementDate) ?? null;

  const weightText = (value: number | null) => (value === null ? "—" : formatWeight(value, language));

  const applySnapshot = useCallback((next: BodyProgressSnapshot) => {
    setSnapshot(next);
    setWeight(next.latest?.weightKg.toString() ?? "");
    if (next.goal) {
      setIntervalDays(next.goal.weighInIntervalDays.toString());
      setGoalType(next.goal.goalType);
      setTargetWeightInput(next.goal.targetWeightKg?.toString() ?? "");
      setHeightInput(next.goal.heightCm?.toString() ?? "");
    }
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [next, profile] = await Promise.all([fetchBodyProgress(userId), fetchProfile(userId)]);
      setProfileSex(profile?.sex ?? null);
      applySnapshot(next);
    } catch (caught) {
      setError(getBodyProgressLoadMessage(caught, language));
    } finally {
      setLoading(false);
    }
  }, [applySnapshot, language, userId]);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchBodyProgress(userId), fetchProfile(userId)])
      .then(([next, profile]) => {
        if (!active) return;
        setProfileSex(profile?.sex ?? null);
        applySnapshot(next);
      })
      .catch((caught) => {
        if (active) setError(getBodyProgressLoadMessage(caught, language));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const onBodyUpdated = () => { if (active) void load(); };
    window.addEventListener(STORAGE_KEYS.bodyUpdatedEvent, onBodyUpdated);
    return () => {
      active = false;
      window.removeEventListener(STORAGE_KEYS.bodyUpdatedEvent, onBodyUpdated);
    };
  }, [applySnapshot, language, load, userId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const frame = window.requestAnimationFrame(() => {
      if (window.location.hash === "#measurements") setActiveView("measurements");
      else if (window.location.hash === "#weight") setActiveView("weight");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function selectView(view: "overview" | "weight" | "measurements") {
    setActiveView(view);
    if (typeof window !== "undefined") {
      const next = view === "measurements" ? `${window.location.pathname}#measurements` : view === "weight" ? `${window.location.pathname}#weight` : window.location.pathname;
      window.history.replaceState(null, "", next);
    }
  }

  useEffect(() => {
    if (!snapshot?.nextWeighInAt || typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted" || new Date(snapshot.nextWeighInAt).getTime() > Date.now()) return;
    const dateKey = new Date().toISOString().slice(0, 10);
    const key = `ovrld:weigh-in-notified:${dateKey}`;
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, "1");
    const show = async () => {
      try {
        const title = t("معاد متابعة وزنك", "Weigh-in reminder");
        const body = t("سجّل قراءة سريعة وخلي OVRLD يتابع الاتجاه بدل التخمين.", "Log a quick weigh-in so OVRLD tracks your real trend.");
        const registration = await navigator.serviceWorker?.ready;
        if (registration) {
          await registration.showNotification(title, {
            body,
            icon: "/icons/icon-192x192.png",
            badge: "/icons/icon-192x192.png",
            tag: "ovrld-weigh-in",
            data: { url: "/progress/body" },
          });
          return;
        }
        new Notification(title, { body });
      } catch { /* notification is an enhancement */ }
    };
    void show();
  }, [snapshot?.nextWeighInAt, t]);

  const targetProgress = useMemo(() => {
    if (!snapshot?.start || !snapshot.latest || !snapshot.goal?.targetWeightKg) return null;
    const start = snapshot.start.weightKg;
    const current = snapshot.latest.weightKg;
    const target = snapshot.goal.targetWeightKg;
    if (Math.abs(target - start) < 0.05) return 100;
    const raw = ((current - start) / (target - start)) * 100;
    return Math.max(0, Math.min(100, Math.round(raw)));
  }, [snapshot]);

  const movingAvg7d = useMemo(
    () => (snapshot ? calculateMovingAverage(snapshot.measurements, 7) : null),
    [snapshot],
  );
  const weeklyRate = useMemo(
    () => (snapshot ? calculateWeeklyWeightRate(snapshot.measurements) : null),
    [snapshot],
  );
  const dueInDays = daysUntil(snapshot?.nextWeighInAt ?? null);
  const currentDelta = snapshot?.latest && snapshot.previous
    ? round(snapshot.latest.weightKg - snapshot.previous.weightKg)
    : null;
  const totalDelta = snapshot?.latest && snapshot.start
    ? round(snapshot.latest.weightKg - snapshot.start.weightKg)
    : null;
  const recentWeighIns = useMemo(() => snapshot?.measurements.slice(0, 15) ?? [], [snapshot]);

  async function saveGoalSettings() {
    const interval = Number(intervalDays);
    const parsedTarget = asNumber(targetWeightInput);
    const parsedHeight = asNumber(heightInput);
    if (!Number.isInteger(interval) || interval < 1 || interval > 30) {
      setError(t("اختار فترة متابعة من يوم لـ 30 يوم.", "Choose a cadence between 1 and 30 days."));
      return;
    }
    if (parsedTarget !== null && (parsedTarget < 20 || parsedTarget > 300)) {
      setError(t("راجع الوزن المستهدف.", "Check target weight."));
      return;
    }
    if (parsedHeight !== null && (parsedHeight < 120 || parsedHeight > 230)) {
      setError(t("راجع الطول.", "Check height."));
      return;
    }
    setBusy(true); setError(null); setMessage(null);
    try {
      await saveBodyGoal(userId, {
        goalType,
        targetWeightKg: parsedTarget,
        heightCm: parsedHeight,
        targetDate: snapshot?.goal?.targetDate ?? null,
        weighInIntervalDays: interval,
        bodyMeasurementIntervalDays: snapshot?.goal?.bodyMeasurementIntervalDays ?? 28,
      });
      notifyBodyUpdated();
      setMessage(t("اتحفظ هدف الوزن وميعاد المتابعة.", "Weight goal and reminder saved."));
      await load();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نحفظ هدف الوزن.", "Could not save weight goal."));
    } finally { setBusy(false); }
  }

  async function logWeight() {
    const value = asNumber(weight);
    const fat = asNumber(bodyFat);
    if (value === null || value < 20 || value > 500) {
      setError(t("اكتب وزنك الحالي بالكيلوجرام.", "Enter your current weight in kg."));
      return;
    }
    setBusy(true); setError(null); setMessage(null);
    try {
      if (measurementDate > actualToday) {
        setError(t("مينفعش تسجّل وزن في تاريخ مستقبلي.", "You cannot log weight for a future date."));
        return;
      }
      await addBodyMeasurement(userId, {
        weightKg: value,
        bodyFatPercentage: fat,
        note,
        measuredAt: new Date(`${measurementDate}T12:00:00`).toISOString(),
      });
      setBodyFat(""); setNote("");
      notifyBodyUpdated();
      setMessage(t("اتسجلت القراءة. هنستخدم متوسط 7 أيام والاتجاه، مش رقم يوم واحد.", "Weigh-in saved. We'll track your 7-day average and trend."));
      await load();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نسجّل الوزن.", "Could not save weigh-in."));
    } finally { setBusy(false); }
  }

  function startEditWeighIn(item: BodyMeasurement) {
    setEditingId(item.id);
    setEditWeight(String(item.weightKg));
    setEditBodyFat(item.bodyFatPercentage == null ? "" : String(item.bodyFatPercentage));
    setError(null); setMessage(null);
  }

  async function saveEditWeighIn(item: BodyMeasurement) {
    const nextWeight = asNumber(editWeight);
    const nextFat = asNumber(editBodyFat);
    if (nextWeight === null || nextWeight < 20 || nextWeight > 500) {
      setError(t("راجع الوزن.", "Check the weight value."));
      return;
    }
    setBusy(true); setError(null); setMessage(null);
    try {
      await updateBodyMeasurement(item.id, {
        weightKg: nextWeight,
        bodyFatPercentage: nextFat,
        waistCm: item.waistCm,
        chestCm: item.chestCm,
        hipsCm: item.hipsCm,
        thighCm: item.thighCm,
        upperArmCm: item.upperArmCm,
        calfCm: item.calfCm,
        neckCm: item.neckCm,
      });
      setEditingId(null);
      notifyBodyUpdated();
      setMessage(t("اتعدّلت القراءة.", "Weigh-in updated."));
      await load();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نعدّل القراءة.", "Could not update weigh-in."));
    } finally { setBusy(false); }
  }

  async function removeWeighIn(item: BodyMeasurement) {
    if (!window.confirm(t(`تمسح قراءة ${formatWeight(item.weightKg, "ar")}؟`, `Delete the ${formatWeight(item.weightKg, "en")} weigh-in?`))) {
      return;
    }
    setBusy(true); setError(null); setMessage(null);
    try {
      await deleteBodyMeasurement(userId, item.id);
      if (editingId === item.id) setEditingId(null);
      notifyBodyUpdated();
      setMessage(t("اتمسحت القراءة.", "Weigh-in deleted."));
      await load();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نمسح القراءة.", "Could not delete weigh-in."));
    } finally { setBusy(false); }
  }

  function nudgeWeight(delta: number) {
    const base = asNumber(weight) ?? snapshot?.latest?.weightKg ?? 70;
    setWeight(round(Math.max(20, base + delta)).toString());
  }

  async function enableNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setError(t("المتصفح ده مش بيدعم إشعارات الويب.", "This browser does not support web notifications."));
      return;
    }
    const permission = await Notification.requestPermission();
    setMessage(permission === "granted"
      ? t("الإشعارات اتفعلت. هنفكّرك لما يحين موعد المتابعة.", "Notifications enabled. We'll remind you when a weigh-in is due.")
      : t("تقدر تفعّل الإشعارات بعدين من إعدادات المتصفح.", "You can enable notifications later in browser settings."));
  }

  if (loading) {
    return <div className="space-y-3 py-5"><div className="h-56 animate-pulse rounded-[30px] bg-white/[0.04]" /><div className="h-48 animate-pulse rounded-[24px] bg-white/[0.035]" /></div>;
  }

  if (!snapshot) {
    return (
      <div className="space-y-4 pb-28 pt-4">
        <section className="gc-card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-300/10 text-amber-300">
              <Scale className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="gc-eyebrow">{t("متابعة الجسم", "Body tracking")}</p>
              <h2 className="mt-1 text-xl font-black">{t("الميزة مش جاهزة للتحميل دلوقتي", "Unable to load right now")}</h2>
              <p className="mt-2 text-sm leading-6 text-neutral-500">
                {error ?? t("معرفناش نحمّل بيانات متابعة الجسم. جرّب تاني بعد لحظة.", "Could not load body progress data. Try again shortly.")}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => void load()} className="gc-secondary-button mt-4 w-full">
            {t("جرّب التحميل تاني", "Try again")}
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-28 pt-4">
      {error ? <p className="rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm font-semibold text-red-300">{error}</p> : null}
      {message ? <p className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm font-semibold text-emerald-300">{message}</p> : null}

      <div className="gc-body-view-tabs gc-body-view-tabs-three">
        <button type="button" onClick={() => selectView("overview")} className={activeView === "overview" ? "gc-body-view-tab-active" : ""}>{t("نظرة عامة", "Overview")}</button>
        <button type="button" onClick={() => selectView("weight")} className={activeView === "weight" ? "gc-body-view-tab-active" : ""}>{t("الوزن", "Weight")}</button>
        <button type="button" onClick={() => selectView("measurements")} className={activeView === "measurements" ? "gc-body-view-tab-active" : ""}>{t("القياسات", "Measurements")}</button>
      </div>

      {/* Unified Food + Weight shortcut */}
      <Link href="/progress/gain/nutrition" className="gc-list-panel flex items-center gap-3 p-3.5 transition hover:border-[var(--accent)]">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-400/10 text-amber-400"><Utensils className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <strong className="block text-sm font-black">{t("تسجيل الأكل والسعرات", "Log food & calories")}</strong>
          <small className="block text-[11px] font-semibold text-neutral-500">{t("اربط أكلك اليومي مع متوسط وزنك", "Pair daily intake with your weight trend")}</small>
        </span>
        <ArrowUpLeft className="h-4 w-4 shrink-0 text-neutral-500 ltr:rotate-90" />
      </Link>

      {activeView === "overview" ? (
        <BodyShapeOverview snapshot={snapshot} sex={profileSex} />
      ) : activeView === "measurements" ? (
        <BodyMeasurementsPanel userId={userId} snapshot={snapshot} onSaved={load} />
      ) : (
        <>
          <section className="gc-body-hero relative overflow-hidden rounded-[30px] p-5 sm:p-7">
            <div className="absolute -left-12 -top-16 h-44 w-44 rounded-full bg-emerald-300/10 blur-3xl" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="gc-eyebrow">{t("الوزن الحالي", "Current weight")}</p>
                <h2 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">{weightText(snapshot?.latest?.weightKg ?? null)}</h2>
                <p className="mt-1 text-xs font-semibold text-neutral-500">
                  {t("متوسط 7 أيام", "7-day avg")}: <strong className="text-[var(--foreground)]">{weightText(movingAvg7d)}</strong>
                </p>
              </div>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[20px] bg-emerald-300/10 text-emerald-300"><Scale className="h-7 w-7" /></span>
            </div>

            <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="gc-glass-stat"><span>{t("متوسط 7 أيام", "7-day avg")}</span><strong>{weightText(movingAvg7d)}</strong></div>
              <div className="gc-glass-stat"><span>{t("المعدل/أسبوع", "Rate / week")}</span><strong className={weeklyRate && weeklyRate > 0 ? "text-emerald-300" : weeklyRate && weeklyRate < 0 ? "text-sky-300" : ""}>{weeklyRate === null ? "—" : `${weeklyRate > 0 ? "+" : ""}${weeklyRate.toFixed(2)} ${t("كجم", "kg")}`}</strong></div>
              <div className="gc-glass-stat"><span>{t("آخر تغيير", "Last change")}</span><strong className={currentDelta && currentDelta > 0 ? "text-emerald-300" : currentDelta && currentDelta < 0 ? "text-sky-300" : ""}>{currentDelta === null ? "—" : `${currentDelta > 0 ? "+" : ""}${currentDelta} ${t("كجم", "kg")}`}</strong></div>
              <div className="gc-glass-stat"><span>{t("المستهدف", "Target")}</span><strong>{weightText(snapshot?.goal?.targetWeightKg ?? null)}</strong></div>
            </div>

            {targetProgress !== null ? (
              <div className="relative mt-5">
                <div className="mb-2 flex items-center justify-between text-xs font-bold">
                  <span>{t("المسافة للهدف", "Progress to goal")} ({totalDelta === null ? "—" : `${totalDelta > 0 ? "+" : ""}${totalDelta} ${t("كجم", "kg")}`})</span>
                  <span>{targetProgress}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.08]"><div className="h-full rounded-full bg-emerald-300 transition-all" style={{ width: `${targetProgress}%` }} /></div>
              </div>
            ) : null}
          </section>

          <section className="gc-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div><p className="gc-eyebrow">{t("قياس جديد", "New entry")}</p><h3 className="mt-1 text-lg font-black">{t("سجّل وزنك", "Log weight")}</h3></div>
              <Gauge className="h-5 w-5 text-emerald-300" />
            </div>

            <div className="mt-4 rounded-[22px] border border-white/[0.07] bg-white/[0.025] p-3">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => nudgeWeight(-0.1)} className="gc-weight-nudge" aria-label={t("نقص 0.1 كجم", "Decrease 0.1 kg")}><Minus className="h-5 w-5" /></button>
                <label className="min-w-0 flex-1 text-center">
                  <span className="sr-only">{t("الوزن الحالي", "Current weight")}</span>
                  <div className="flex items-end justify-center gap-1">
                    <input inputMode="decimal" type="number" step="0.1" min="20" max="500" value={weight} onChange={(event) => setWeight(event.target.value)} className="gc-weight-input" placeholder="70.0" />
                    <span className="pb-2 text-sm font-bold text-neutral-500">{t("كجم", "kg")}</span>
                  </div>
                </label>
                <button type="button" onClick={() => nudgeWeight(0.1)} className="gc-weight-nudge" aria-label={t("زود 0.1 كجم", "Increase 0.1 kg")}><Plus className="h-5 w-5" /></button>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {[-0.5, -0.2, 0.2, 0.5].map((delta) => <button key={delta} type="button" onClick={() => nudgeWeight(delta)} className="gc-quick-chip">{delta > 0 ? "+" : ""}{delta}</button>)}
              </div>
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMeasurementDate(actualToday)}
                  className={`gc-quick-food-filter ${measurementDate === actualToday ? "gc-quick-food-filter-active" : ""}`}
                >
                  {t("النهارده", "Today")}
                </button>
                <button
                  type="button"
                  onClick={() => setMeasurementDate(yesterday)}
                  className={`gc-quick-food-filter ${measurementDate === yesterday ? "gc-quick-food-filter-active" : ""}`}
                >
                  {t("إمبارح", "Yesterday")}
                </button>
              </div>
              <label className="block text-xs font-bold text-neutral-500">{t("تاريخ القراءة", "Date")}
                <input type="date" value={measurementDate} max={actualToday} onChange={(event) => setMeasurementDate(event.target.value as ISODateOnlyString)} className="gc-input mt-1" />
              </label>
            </div>
            {selectedDateMeasurement ? (
              <p className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-neutral-500">
                {t("مسجّل في اليوم ده:", "Logged on this date:")}{" "}
                <strong className="text-[var(--foreground)]">{weightText(selectedDateMeasurement.weightKg)}</strong>
                {selectedDateMeasurement.bodyFatPercentage !== null ? ` · ${selectedDateMeasurement.bodyFatPercentage}% ${t("دهون", "BF")}` : ""}
              </p>
            ) : null}

            <details className="mt-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
              <summary className="flex items-center justify-between gap-3 text-sm font-bold"><span>{t("تفاصيل اختيارية", "Optional details")}</span><ChevronDown className="h-4 w-4 text-neutral-500" /></summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label><span className="mb-1 block text-xs font-bold text-neutral-500">{t("دهون الجسم %", "Body fat %")}</span><input type="number" inputMode="decimal" value={bodyFat} onChange={(event) => setBodyFat(event.target.value)} className="gc-input" placeholder={t("اختياري", "Optional")} /></label>
                <label><span className="mb-1 block text-xs font-bold text-neutral-500">{t("ملاحظة", "Note")}</span><input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} className="gc-input" placeholder={t("مثلاً: صباحًا قبل الفطار", "e.g. Morning before breakfast")} /></label>
              </div>
            </details>

            <button type="button" disabled={busy} onClick={() => void logWeight()} className="gc-primary-button mt-4 w-full disabled:opacity-50"><Check className="h-5 w-5" /> {busy ? t("بنسجّل…", "Saving…") : t("سجّل القراءة", "Save weigh-in")}</button>
          </section>

          <section className="gc-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div><p className="gc-eyebrow">{t("الاتجاه", "Trend")}</p><h3 className="mt-1 text-lg font-black">{t("تغير الوزن", "Weight trend")}</h3></div>
              {totalDelta !== null && totalDelta !== 0 ? (totalDelta > 0 ? <TrendingUp className="h-5 w-5 text-emerald-300" /> : <TrendingDown className="h-5 w-5 text-sky-300" />) : <Sparkles className="h-5 w-5 text-emerald-300" />}
            </div>
            <div className="mt-4"><WeightSparkline snapshot={snapshot} /></div>
          </section>

          {/* Recent Weigh-ins History with inline Edit / Delete */}
          {recentWeighIns.length > 0 ? (
            <section className="gc-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="gc-eyebrow">{t("السجل", "History")}</p>
                  <h3 className="mt-0.5 text-base font-black">{t("آخر القراءات", "Recent weigh-ins")}</h3>
                </div>
                <span className="gc-chip">{snapshot.measurements.length}</span>
              </div>
              <div className="space-y-1.5">
                {recentWeighIns.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <div key={item.id} className="gc-food-entry flex-col items-stretch gap-2">
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <label className="text-[10px] font-black text-neutral-500">{t("الوزن كجم", "Weight kg")}
                              <input type="number" step="0.1" inputMode="decimal" value={editWeight} onChange={(e) => setEditWeight(e.target.value)} className="gc-input mt-1 min-h-9 text-center text-xs font-black" />
                            </label>
                            <label className="text-[10px] font-black text-neutral-500">{t("دهون %", "BF %")}
                              <input type="number" step="0.1" inputMode="decimal" value={editBodyFat} onChange={(e) => setEditBodyFat(e.target.value)} className="gc-input mt-1 min-h-9 text-center text-xs font-black" placeholder="—" />
                            </label>
                          </div>
                          <div className="flex gap-1.5">
                            <button type="button" disabled={busy} onClick={() => void saveEditWeighIn(item)} className="gc-primary-button min-h-9 flex-1 text-xs disabled:opacity-50"><Check className="h-3.5 w-3.5" /> {t("حفظ", "Save")}</button>
                            <button type="button" disabled={busy} onClick={() => setEditingId(null)} className="gc-secondary-button min-h-9 px-3 text-xs"><X className="h-3.5 w-3.5" /></button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1">
                            <strong className="block text-sm font-black tabular-nums">
                              {weightText(item.weightKg)}
                              {item.bodyFatPercentage !== null ? <span className="ms-2 text-[10px] font-bold text-neutral-500">{item.bodyFatPercentage}% {t("دهون", "BF")}</span> : null}
                            </strong>
                            <span className="block text-[10px] font-semibold text-neutral-500">
                              {formatLocalizedDate(item.measuredAt, language, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                              {item.note ? ` · ${item.note}` : ""}
                            </span>
                          </span>
                          <button type="button" disabled={busy} onClick={() => startEditWeighIn(item)} aria-label={t("عدّل القراءة", "Edit weigh-in")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-emerald-400/10 hover:text-emerald-400"><Pencil className="h-3.5 w-3.5" /></button>
                          <button type="button" disabled={busy} onClick={() => void removeWeighIn(item)} aria-label={t("امسح القراءة", "Delete weigh-in")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-red-400/10 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Inline Goal & Target Weight Editor */}
          <section className="gc-card p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-300/10 text-emerald-300"><Target className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{t("هدف الوزن والمتابعة", "Weight goal & cadence")}</p>
                <p className="mt-0.5 text-xs text-neutral-500">{t("حدد هدفك والوزن المستهدف لكل الأهداف — زيادة، تنشيف أو تثبيت.", "Set your target weight for any goal — gain, cut, or maintain.")}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold text-neutral-500 sm:col-span-2">{t("الهدف", "Goal")}
                <select value={goalType} onChange={(event) => setGoalType(event.target.value as BodyGoalType)} className="gc-input mt-1">
                  {GOAL_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{t(option.ar, option.en)}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold text-neutral-500">{t("الوزن المستهدف (كجم)", "Target weight (kg)")}
                <input type="number" step="0.1" inputMode="decimal" value={targetWeightInput} onChange={(event) => setTargetWeightInput(event.target.value)} className="gc-input mt-1" placeholder={t("اختياري", "Optional")} />
              </label>
              <label className="text-xs font-bold text-neutral-500">{t("الطول (سم)", "Height (cm)")}
                <input type="number" step="0.5" inputMode="decimal" value={heightInput} onChange={(event) => setHeightInput(event.target.value)} className="gc-input mt-1" placeholder={t("اختياري", "Optional")} />
              </label>
            </div>

            <div className="mt-4">
              <span className="mb-2 block text-xs font-bold text-neutral-500">{t("فكّرني أوزن كل", "Remind me to weigh in every")}</span>
              <div className="grid grid-cols-4 gap-2">
                {[3, 7, 14, 30].map((days) => (
                  <button key={days} type="button" onClick={() => setIntervalDays(String(days))} className={`gc-choice-button ${intervalDays === String(days) ? "gc-choice-button-active" : ""}`}>
                    {days === 7 ? t("أسبوع", "1w") : days === 14 ? t("أسبوعين", "2w") : days === 30 ? t("شهر", "1m") : t("3 أيام", "3d")}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-2 min-[390px]:grid-cols-2">
              <button type="button" disabled={busy} onClick={() => void saveGoalSettings()} className="gc-primary-button w-full disabled:opacity-50"><Save className="h-4 w-4" /> {t("احفظ الهدف", "Save goal")}</button>
              <Link href="/progress/gain" className="gc-secondary-button w-full"><Sparkles className="h-4 w-4 text-emerald-300" /> {snapshot.goal?.goalType === "gain_weight" ? t("إعداد Gain Mode", "Gain Mode") : t("فعّل Gain Mode", "Enable Gain Mode")} <ArrowUpLeft className="h-4 w-4 ltr:rotate-90" /></Link>
            </div>
          </section>

          <section className="gc-card p-4 sm:p-5">
            <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-300/10 text-amber-300"><CalendarClock className="h-5 w-5" /></span><div className="min-w-0 flex-1"><p className="font-bold">{t("القياس الجاي", "Next weigh-in")}</p><p className="mt-1 text-sm text-neutral-500">{dueInDays === null ? t("حدد فترة المتابعة", "Set a weigh-in cadence") : dueInDays <= 0 ? t("النهارده", "Today") : t(`بعد ${dueInDays} يوم`, `In ${dueInDays} days`)}</p></div></div>
            <button type="button" onClick={() => void enableNotifications()} className="gc-secondary-button mt-4 w-full"><BellRing className="h-4 w-4" /> {t("فعّل تذكير المتابعة", "Enable reminder")}</button>
          </section>
        </>
      )}
    </div>
  );
}
