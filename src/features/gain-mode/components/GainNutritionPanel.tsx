"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Hash,
  Pencil,
  Plus,
  Save,
  Scale,
  SlidersHorizontal,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import type { ISODateOnlyString, UUID } from "@/types";
import { addDaysToDate, getTodayISODate, parseISODateOnly, toISODateOnly } from "@/lib/dates";
import { formatLocalizedDate, getLocalizedErrorMessage } from "@/lib/localization";
import { EGYPTIAN_QUICK_FOODS, type QuickFoodCategory, type QuickFoodPreset } from "../constants/egyptian-foods";
import {
  addGainNutritionEntry,
  deleteGainNutritionEntry,
  fetchGainNutritionDay,
  fetchGainNutritionWeek,
  notifyNutritionUpdated,
  repeatNutritionDay,
  saveGainMeal,
  saveGainNutritionTargets,
  saveLocalNutritionTargets,
  updateGainNutritionEntry,
} from "../services/nutrition.service";
import { estimateMacroTargets, fetchGainModeSnapshot } from "../services/gain-mode.service";
import type { GainModeSnapshot, GainNutritionDaySummary, GainNutritionEntry } from "../types";
import { GainAiFoodLogger } from "./GainAiFoodLogger";

function clampProgress(value: number | null) {
  if (value === null || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function numberText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function dayLetter(date: string, locale: string) {
  try {
    return new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(new Date(`${date}T12:00:00`));
  } catch {
    return "•";
  }
}

function dayState(day: GainNutritionDaySummary) {
  if (day.entries.length === 0) return "empty" as const;
  const caloriesOk = day.calorieProgress === null || day.calorieProgress >= 0.9;
  const proteinOk = day.proteinProgress === null || day.proteinProgress >= 0.85;
  if (caloriesOk && proteinOk) return "good" as const;
  return "partial" as const;
}

const PORTION_MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

export function GainNutritionPanel({
  userId,
  snapshot,
  hasGainProfile = true,
}: {
  userId: UUID;
  snapshot: GainModeSnapshot;
  hasGainProfile?: boolean;
}) {
  const { language, t } = useLanguage();
  const locale = language === "ar" ? "ar-EG" : "en-US";
  const actualToday = getTodayISODate();
  const [selectedDate, setSelectedDate] = useState<ISODateOnlyString>(actualToday);
  const [selectedDay, setSelectedDay] = useState(snapshot.todayNutrition);
  const [previousDayCount, setPreviousDayCount] = useState<number>(0);
  const [week, setWeek] = useState<GainNutritionDaySummary[]>([]);

  // Active editable targets (works for both Gain Mode and standalone users)
  const [activeCalTarget, setActiveCalTarget] = useState<number | null>(snapshot.calorieTargetKcal);
  const [activeProTarget, setActiveProTarget] = useState<number | null>(snapshot.proteinTargetGrams);
  const [targetCalories, setTargetCalories] = useState(snapshot.calorieTargetKcal ? String(snapshot.calorieTargetKcal) : "");
  const [targetProtein, setTargetProtein] = useState(snapshot.proteinTargetGrams ? String(snapshot.proteinTargetGrams) : "");
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [targetsCustomized, setTargetsCustomized] = useState(!snapshot.calorieTargetIsEstimate && !snapshot.proteinTargetIsEstimate);

  // Manual entry state
  const [label, setLabel] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [alsoSaveMeal, setAlsoSaveMeal] = useState(false);

  // Quick Egyptian food presets
  const [foodCategory, setFoodCategory] = useState<"all" | QuickFoodCategory>("all");
  const [portion, setPortion] = useState<number>(1);

  // Inline entry editing
  const [editingEntryId, setEditingEntryId] = useState<UUID | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editCalories, setEditCalories] = useState("");
  const [editProtein, setEditProtein] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const previousDate = useMemo(
    () => toISODateOnly(addDaysToDate(parseISODateOnly(selectedDate), -1)),
    [selectedDate],
  );

  const refresh = useCallback(async () => {
    if (!snapshot.nutritionAvailable) return;
    const [nextDay, prevDay, nextWeek] = await Promise.all([
      fetchGainNutritionDay(userId, selectedDate, activeCalTarget, activeProTarget),
      fetchGainNutritionDay(userId, previousDate, activeCalTarget, activeProTarget).catch(() => null),
      fetchGainNutritionWeek(userId, activeCalTarget, activeProTarget, actualToday),
    ]);
    setSelectedDay(nextDay);
    setPreviousDayCount(prevDay?.entries.length ?? 0);
    setWeek(nextWeek);
  }, [activeCalTarget, activeProTarget, actualToday, previousDate, selectedDate, snapshot.nutritionAvailable, userId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const frame = window.requestAnimationFrame(() => {
      if (window.location.hash === "#nutrition-targets") setTargetsOpen(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!snapshot.nutritionAvailable) return;
    let active = true;
    void Promise.all([
      fetchGainNutritionDay(userId, selectedDate, activeCalTarget, activeProTarget),
      fetchGainNutritionDay(userId, previousDate, activeCalTarget, activeProTarget).catch(() => null),
      fetchGainNutritionWeek(userId, activeCalTarget, activeProTarget, actualToday),
    ])
      .then(([nextDay, prevDay, nextWeek]) => {
        if (!active) return;
        setSelectedDay(nextDay);
        setPreviousDayCount(prevDay?.entries.length ?? 0);
        setWeek(nextWeek);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [activeCalTarget, activeProTarget, actualToday, previousDate, selectedDate, snapshot.nutritionAvailable, userId]);

  const calorieLeft = useMemo(() => selectedDay.calorieTargetKcal === null ? null : Math.max(0, selectedDay.calorieTargetKcal - selectedDay.caloriesKcal), [selectedDay]);
  const proteinLeft = useMemo(() => selectedDay.proteinTargetGrams === null ? null : Math.max(0, Math.round(selectedDay.proteinTargetGrams - selectedDay.proteinGrams)), [selectedDay]);
  const macroTargets = useMemo(() => estimateMacroTargets(selectedDay.calorieTargetKcal, selectedDay.proteinTargetGrams), [selectedDay.calorieTargetKcal, selectedDay.proteinTargetGrams]);
  const closeToPlan = (selectedDay.calorieProgress ?? 0) >= 0.95 && (selectedDay.proteinProgress ?? 0) >= 0.9;
  const isTodaySelected = selectedDate === actualToday;

  const filteredQuickFoods = useMemo(
    () => (foodCategory === "all" ? EGYPTIAN_QUICK_FOODS : EGYPTIAN_QUICK_FOODS.filter((item) => item.category === foodCategory)),
    [foodCategory],
  );

  function shiftDate(deltaDays: number) {
    const next = toISODateOnly(addDaysToDate(parseISODateOnly(selectedDate), deltaDays));
    if (next > actualToday) return;
    setError(null);
    setSaved(null);
    setEditingEntryId(null);
    setSelectedDate(next);
  }

  async function addEntry() {
    setError(null); setSaved(null);
    const caloriesKcal = Number(calories || 0);
    const proteinGrams = Number(protein || 0);
    if ((!calories.trim() && !protein.trim()) || !Number.isFinite(caloriesKcal) || !Number.isFinite(proteinGrams)) {
      setError(t("اكتب السعرات أو البروتين على الأقل.", "Enter calories or protein at least."));
      return;
    }
    setBusy(true);
    try {
      await addGainNutritionEntry(userId, { loggedOn: selectedDate, label, caloriesKcal, proteinGrams });
      if (alsoSaveMeal && label.trim()) {
        await saveGainMeal(userId, { label: label.trim(), caloriesKcal, proteinGrams }).catch(() => undefined);
      }
      setLabel(""); setCalories(""); setProtein(""); setAlsoSaveMeal(false);
      setSaved(t("اتسجلت في اليوم المختار.", "Logged for the selected date."));
      notifyNutritionUpdated();
      await refresh();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نسجّل الأكل.", "Could not log food entry."));
    } finally { setBusy(false); }
  }

  async function addQuickFood(preset: QuickFoodPreset) {
    setError(null); setSaved(null); setBusy(true);
    try {
      const scaledCalories = Math.round(preset.caloriesKcal * portion);
      const scaledProtein = Math.round(preset.proteinGrams * portion * 10) / 10;
      const portionTag = portion === 1 ? "" : ` (×${portion})`;
      await addGainNutritionEntry(userId, {
        loggedOn: selectedDate,
        label: `${t(preset.nameAr, preset.nameEn)}${portionTag}`,
        caloriesKcal: scaledCalories,
        proteinGrams: scaledProtein,
        source: "manual",
      });
      setSaved(t(`اتضافت ${preset.nameAr}${portionTag}.`, `Added ${preset.nameEn}${portionTag}.`));
      notifyNutritionUpdated();
      await refresh();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نسجّل الوجبة السريعة.", "Could not log quick food."));
    } finally { setBusy(false); }
  }

  async function handleRepeatPreviousDay() {
    setError(null); setSaved(null); setBusy(true);
    try {
      const count = await repeatNutritionDay(userId, previousDate, selectedDate);
      setSaved(
        t(
          `اتكررت ${count} ${count === 1 ? "وجبة" : "وجبات"} من اليوم اللي قبله.`,
          `Repeated ${count} meal${count === 1 ? "" : "s"} from the previous day.`,
        ),
      );
      notifyNutritionUpdated();
      await refresh();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "مفيش وجبات مسجلة في اليوم اللي قبله.", "No meals logged on the previous day."));
    } finally { setBusy(false); }
  }

  function startEdit(entry: GainNutritionEntry) {
    setEditingEntryId(entry.id);
    setEditLabel(entry.label);
    setEditCalories(String(entry.caloriesKcal));
    setEditProtein(String(entry.proteinGrams));
    setError(null);
    setSaved(null);
  }

  async function saveEdit(entryId: UUID) {
    setError(null); setSaved(null); setBusy(true);
    try {
      await updateGainNutritionEntry(userId, entryId, {
        label: editLabel,
        caloriesKcal: Number(editCalories || 0),
        proteinGrams: Number(editProtein || 0),
      });
      setEditingEntryId(null);
      setSaved(t("اتعدّلت الوجبة.", "Entry updated."));
      notifyNutritionUpdated();
      await refresh();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نعدّل التسجيل.", "Could not update entry."));
    } finally { setBusy(false); }
  }

  async function removeEntry(entryId: UUID) {
    setError(null); setSaved(null); setBusy(true);
    try {
      await deleteGainNutritionEntry(userId, entryId);
      if (editingEntryId === entryId) setEditingEntryId(null);
      notifyNutritionUpdated();
      await refresh();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نمسح التسجيل.", "Could not delete entry."));
    } finally { setBusy(false); }
  }

  async function saveTargets() {
    setError(null); setSaved(null);
    const caloriesValue = targetCalories.trim() ? Number(targetCalories) : null;
    const proteinValue = targetProtein.trim() ? Number(targetProtein) : null;
    if (caloriesValue !== null && (!Number.isFinite(caloriesValue) || caloriesValue < 800 || caloriesValue > 6000)) {
      setError(t("هدف السعرات لازم يكون بين 800 و6000.", "Calorie target must be between 800 and 6000.")); return;
    }
    if (proteinValue !== null && (!Number.isFinite(proteinValue) || proteinValue < 20 || proteinValue > 400)) {
      setError(t("هدف البروتين لازم يكون بين 20 و400 جم.", "Protein target must be between 20 and 400 g.")); return;
    }
    setBusy(true);
    try {
      const nextCalories = caloriesValue === null ? null : Math.round(caloriesValue);
      const nextProtein = proteinValue === null ? null : Math.round(proteinValue * 10) / 10;

      if (hasGainProfile) {
        await saveGainNutritionTargets(userId, nextCalories, nextProtein);
        const refreshed = await fetchGainModeSnapshot(userId, language);
        if (refreshed) {
          setActiveCalTarget(refreshed.calorieTargetKcal);
          setActiveProTarget(refreshed.proteinTargetGrams);
          setTargetCalories(refreshed.calorieTargetKcal ? String(refreshed.calorieTargetKcal) : "");
          setTargetProtein(refreshed.proteinTargetGrams ? String(refreshed.proteinTargetGrams) : "");
          setTargetsCustomized(!refreshed.calorieTargetIsEstimate || !refreshed.proteinTargetIsEstimate);
        }
      } else {
        saveLocalNutritionTargets(userId, nextCalories, nextProtein);
        setActiveCalTarget(nextCalories);
        setActiveProTarget(nextProtein);
        setTargetsCustomized(nextCalories !== null || nextProtein !== null);
      }
      notifyNutritionUpdated();
      setSaved(t("الأهداف اتحفظت.", "Targets saved."));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نحفظ أهداف الأكل.", "Could not save nutrition targets."));
    } finally { setBusy(false); }
  }

  if (!snapshot.nutritionAvailable) {
    return (
      <section id="nutrition" className="gc-nutrition-panel">
        <div className="flex items-center gap-3">
          <span className="gc-nutrition-icon"><Utensils className="h-4 w-4" /></span>
          <div className="min-w-0 flex-1"><p className="gc-eyebrow">{t("النهارده", "Today")}</p><h3 className="mt-0.5 text-lg font-black">{t("الأكل", "Food")}</h3></div>
        </div>
        <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.07] px-3 py-2.5 text-xs font-semibold leading-5 text-amber-700 dark:text-amber-200">
          {t("تسجيل الأكل محتاج تحديث قاعدة البيانات مرة واحدة.", "Food logging requires a one-time database schema update.")}
        </div>
      </section>
    );
  }

  return (
    <section id="nutrition" className="gc-nutrition-panel scroll-mt-24">
      <div className="flex items-center gap-3">
        <span className="gc-nutrition-icon"><Utensils className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="gc-eyebrow">{isTodaySelected ? t("النهارده", "Today") : formatLocalizedDate(selectedDate, language, { weekday: "short", day: "numeric", month: "short" })}</p>
          <h3 className="mt-0.5 text-lg font-black">{t("الأكل", "Food")}</h3>
        </div>
        <Link href="/progress/body#weight" className="gc-secondary-button min-h-9 shrink-0 px-2.5 text-[11px]">
          <Scale className="h-3.5 w-3.5" /> {t("الوزن", "Weight")}
        </Link>
        <span className={`gc-day-status hidden sm:inline-flex ${closeToPlan ? "gc-day-status-good" : ""}`}>
          {closeToPlan ? t("قريب من الخطة", "On target") : selectedDay.entries.length ? t("لسه فاضل", "In progress") : t("ابدأ التسجيل", "Start logging")}
        </span>
      </div>

      {/* Date switcher with prev / next buttons */}
      <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] p-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            className="gc-icon-button shrink-0"
            aria-label={t("اليوم اللي قبله", "Previous day")}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </button>
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">{t("اليوم المختار", "Selected date")}</span>
            <CalendarDays className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
            <input
              type="date"
              value={selectedDate}
              max={actualToday}
              onChange={(event) => {
                const next = event.target.value as ISODateOnlyString;
                if (!next || next > actualToday) { setError(t("مينفعش تختار تاريخ في المستقبل.", "Future dates are not allowed.")); return; }
                setError(null); setSaved(null); setEditingEntryId(null); setSelectedDate(next);
              }}
              className="gc-input min-h-10 ps-9 text-center text-xs font-bold"
            />
          </label>
          <button
            type="button"
            disabled={isTodaySelected}
            onClick={() => shiftDate(1)}
            className="gc-icon-button shrink-0 disabled:opacity-30"
            aria-label={t("اليوم اللي بعده", "Next day")}
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>
          {!isTodaySelected ? (
            <button type="button" onClick={() => setSelectedDate(actualToday)} className="gc-secondary-button min-h-10 shrink-0 px-2.5 text-xs">
              {t("النهارده", "Today")}
            </button>
          ) : null}
        </div>
      </div>

      {/* Daily progress bars */}
      <div className="mt-4 space-y-3">
        <div className="gc-nutrition-metric">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2"><Flame className="h-4 w-4 text-amber-400" /><span className="text-xs font-black">{t("السعرات", "Calories")}</span></div>
            <strong className="text-sm tabular-nums">{selectedDay.caloriesKcal.toLocaleString("en-US")} <span className="text-[10px] text-neutral-500">/ {selectedDay.calorieTargetKcal?.toLocaleString("en-US") ?? "—"} kcal</span></strong>
          </div>
          <div className="gc-progress-track mt-2"><span style={{ width: `${clampProgress(selectedDay.calorieProgress) * 100}%` }} /></div>
        </div>
        <div className="gc-nutrition-metric">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2"><Utensils className="h-4 w-4 text-emerald-400" /><span className="text-xs font-black">{t("البروتين", "Protein")}</span></div>
            <strong className="text-sm tabular-nums">{numberText(selectedDay.proteinGrams)}g <span className="text-[10px] text-neutral-500">/ {selectedDay.proteinTargetGrams ? `${numberText(selectedDay.proteinTargetGrams)}g` : "—"}</span></strong>
          </div>
          <div className="gc-progress-track gc-progress-track-protein mt-2"><span style={{ width: `${clampProgress(selectedDay.proteinProgress) * 100}%` }} /></div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-overlay)] px-3 py-2.5 text-xs">
        <span className="font-bold text-neutral-500">{t("المتبقي", "Remaining")}</span>
        <strong className="tabular-nums">{calorieLeft === null ? "—" : `${calorieLeft} kcal`} · {proteinLeft === null ? "—" : `${proteinLeft}g ${t("بروتين", "protein")}`}</strong>
      </div>

      {macroTargets ? (
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] px-3 py-2">
            <span className="font-bold text-[var(--muted)]">{t("كارب مقترح", "Target carbs")}</span>
            <bdi dir="ltr" className="inline-block font-black tabular-nums text-sky-700 dark:text-sky-300">~{macroTargets.carbsGrams}g</bdi>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] px-3 py-2">
            <span className="font-bold text-[var(--muted)]">{t("دهون صحية", "Healthy fats")}</span>
            <bdi dir="ltr" className="inline-block font-black tabular-nums text-amber-700 dark:text-amber-300">~{macroTargets.fatGrams}g</bdi>
          </div>
        </div>
      ) : null}

      {/* Repeat yesterday 1-tap action */}
      <button
        type="button"
        disabled={busy || previousDayCount === 0}
        onClick={() => void handleRepeatPreviousDay()}
        className="gc-secondary-button mt-3 min-h-10 w-full justify-between px-3 text-xs disabled:opacity-40"
      >
        <span className="inline-flex items-center gap-2">
          <Copy className="h-3.5 w-3.5 text-[var(--accent)]" />
          {t("كرّر وجبات اليوم اللي قبله", "Repeat previous day's meals")}
        </span>
        <span className="rounded-full bg-[var(--surface-soft)] px-2 py-0.5 text-[10px] font-black tabular-nums text-neutral-500">
          {previousDayCount}
        </span>
      </button>

      {/* Manual entry */}
      <div className="gc-food-log-primary mt-3">
        <div className="flex items-start gap-3">
          <span className="gc-food-log-primary-icon"><Hash className="h-4 w-4" /></span>
          <div className="min-w-0 flex-1">
            <p className="gc-eyebrow">{t("إدخال سريع يدوي", "Manual entry")}</p>
            <strong className="mt-0.5 block text-sm font-black">{isTodaySelected ? t("سجّل أكلك دلوقتي", "Log food now") : t("سجّل أكل اليوم المختار", "Log food for selected date")}</strong>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="col-span-2 text-[10px] font-black text-neutral-500">{t("اسم سريع · اختياري", "Quick name · optional")}<input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={80} className="gc-input mt-1" placeholder={t("مثال: فطار", "e.g. Breakfast")} /></label>
          <label className="text-[10px] font-black text-neutral-500">kcal<input value={calories} onChange={(event) => setCalories(event.target.value)} inputMode="numeric" className="gc-input mt-1 text-center font-black" placeholder="650" /></label>
          <label className="text-[10px] font-black text-neutral-500">{t("بروتين g", "Protein g")}<input value={protein} onChange={(event) => setProtein(event.target.value)} inputMode="decimal" className="gc-input mt-1 text-center font-black" placeholder="32" /></label>
        </div>
        {label.trim() ? (
          <label className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-neutral-500">
            <input type="checkbox" checked={alsoSaveMeal} onChange={(event) => setAlsoSaveMeal(event.target.checked)} />
            <span>{t("احفظها في الوجبات المحفوظة بالمرة", "Also save to favourite meals")}</span>
          </label>
        ) : null}
        <button type="button" disabled={busy} onClick={() => void addEntry()} className="gc-primary-button mt-2.5 w-full min-h-11 disabled:opacity-50"><Save className="h-4 w-4" /> {t("سجّل الأكل", "Log food")}</button>
      </div>

      {/* Quick Egyptian gym foods */}
      <div className="gc-quick-foods-box mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black">{t("أكلات سريعة جاهزة", "Quick staple foods")}</p>
            <p className="mt-0.5 text-[10px] font-semibold text-neutral-500">{t("اختار الكمية وضغطة واحدة للتسجيل", "Pick a portion, tap once to log")}</p>
          </div>
          <div className="flex items-center gap-1">
            {PORTION_MULTIPLIERS.map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setPortion(mult)}
                className={`gc-portion-pill ${portion === mult ? "gc-portion-pill-active" : ""}`}
              >
                ×{mult}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
          {([
            ["all", t("الكل", "All")],
            ["protein", t("بروتين", "Protein")],
            ["carbs", t("كارب", "Carbs")],
            ["snack", t("سناك", "Snack")],
          ] as Array<["all" | QuickFoodCategory, string]>).map(([cat, text]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFoodCategory(cat)}
              className={`gc-quick-food-filter ${foodCategory === cat ? "gc-quick-food-filter-active" : ""}`}
            >
              {text}
            </button>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {filteredQuickFoods.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={busy}
              onClick={() => void addQuickFood(item)}
              className="gc-quick-food-card disabled:opacity-50"
            >
              <span className="min-w-0 flex-1 text-start">
                <strong className="line-clamp-2 text-[11px] font-extrabold leading-4">{t(item.nameAr, item.nameEn)}</strong>
                <small className="mt-0.5 block text-[10px] font-semibold text-[var(--muted)]">
                  <bdi dir="ltr" className="inline-block tabular-nums">{Math.round(item.caloriesKcal * portion)} kcal · {numberText(Math.round(item.proteinGrams * portion * 10) / 10)}g</bdi>
                </small>
              </span>
              <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            </button>
          ))}
        </div>
      </div>

      {/* Saved meals */}
      <GainAiFoodLogger userId={userId} loggedOn={selectedDate} onLogged={refresh} />

      {/* Day entries with inline edit & delete */}
      {selectedDay.entries.length ? (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-black">{isTodaySelected ? t("تسجيلات النهارده", "Today's entries") : t("تسجيلات اليوم المختار", "Entries for selected date")}</h4>
            <span className="text-[10px] font-bold text-neutral-500">{selectedDay.entries.length}</span>
          </div>
          <div className="space-y-1.5">
            {selectedDay.entries.map((entry) => {
              const isEditing = editingEntryId === entry.id;
              return (
                <div key={entry.id} className="gc-food-entry flex-col items-stretch gap-2">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input value={editLabel} onChange={(event) => setEditLabel(event.target.value)} maxLength={80} className="gc-input min-h-9 text-xs" placeholder={t("اسم الوجبة", "Meal name")} />
                      <div className="grid grid-cols-2 gap-2">
                        <input value={editCalories} onChange={(event) => setEditCalories(event.target.value)} inputMode="numeric" className="gc-input min-h-9 text-center text-xs font-black" placeholder="kcal" />
                        <input value={editProtein} onChange={(event) => setEditProtein(event.target.value)} inputMode="decimal" className="gc-input min-h-9 text-center text-xs font-black" placeholder="g" />
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" disabled={busy} onClick={() => void saveEdit(entry.id)} className="gc-primary-button min-h-9 flex-1 text-xs disabled:opacity-50"><Check className="h-3.5 w-3.5" /> {t("حفظ", "Save")}</button>
                        <button type="button" disabled={busy} onClick={() => setEditingEntryId(null)} className="gc-secondary-button min-h-9 px-3 text-xs"><X className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <strong className="block min-w-0 truncate text-xs">{entry.label || t("تسجيل", "Entry")}</strong>
                          {entry.source !== "manual" ? <span className="gc-entry-source">{entry.source === "ai" ? "AI" : t("محفوظة", "Saved")}</span> : null}
                        </span>
                        <span className="text-[10px] text-[var(--muted)]"><bdi dir="ltr" className="inline-block tabular-nums">{entry.caloriesKcal} kcal · {numberText(entry.proteinGrams)}g</bdi> {t("بروتين", "protein")}</span>
                      </span>
                      <button type="button" disabled={busy} onClick={() => startEdit(entry)} aria-label={t("عدّل التسجيل", "Edit entry")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-emerald-400/10 hover:text-emerald-400"><Pencil className="h-3.5 w-3.5" /></button>
                      <button type="button" disabled={busy} onClick={() => void removeEntry(entry.id)} aria-label={t("امسح التسجيل", "Delete entry")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-red-400/10 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Interactive 7-day strip */}
      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-black">{t("آخر 7 أيام — اضغط للعرض", "Last 7 days — tap to view")}</h4>
          <span className="text-[10px] font-bold text-neutral-500">{t("سعرات + بروتين", "Calories + protein")}</span>
        </div>
        <div className="gc-nutrition-week">
          {(week.length ? week : Array.from({ length: 7 }, (_, index) => ({ ...selectedDay, date: `${index}`, entries: [] }))).map((day, index) => {
            const state = week.length ? dayState(day) : "empty";
            const isActive = Boolean(week.length && day.date === selectedDate);
            return (
              <button
                key={day.date || index}
                type="button"
                disabled={!week.length}
                onClick={() => { setSelectedDate(day.date); setEditingEntryId(null); setError(null); setSaved(null); }}
                className={`gc-nutrition-week-day rounded-xl p-1 transition ${isActive ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]" : ""}`}
              >
                <span>{week.length ? dayLetter(day.date, locale) : "•"}</span>
                <i className={`gc-nutrition-day-dot gc-nutrition-day-dot-${state}`} />
                <small>{week.length && day.entries.length ? `${Math.round((day.calorieProgress ?? 0) * 100)}%` : "—"}</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* Targets */}
      <details
        id="nutrition-targets"
        open={targetsOpen}
        onToggle={(event) => setTargetsOpen(event.currentTarget.open)}
        className="mt-4 scroll-mt-24 border-t border-[var(--border)] pt-3 group"
      >
        <summary className="flex min-h-9 list-none items-center gap-2 text-xs font-black [&::-webkit-details-marker]:hidden"><SlidersHorizontal className="h-4 w-4 text-neutral-500" /><span className="min-w-0 flex-1">{t("أهداف الأكل", "Nutrition targets")}</span><span className="text-[10px] font-semibold text-neutral-500">{targetsCustomized ? t("مخصص", "Custom") : t("تقدير بداية", "Starting estimate")}</span><ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180" /></summary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-[10px] font-black text-neutral-500">{t("kcal / يوم", "kcal / day")}<input value={targetCalories} onChange={(event) => setTargetCalories(event.target.value)} inputMode="numeric" className="gc-input mt-1" /></label>
          <label className="text-[10px] font-black text-neutral-500">{t("بروتين g / يوم", "Protein g / day")}<input value={targetProtein} onChange={(event) => setTargetProtein(event.target.value)} inputMode="decimal" className="gc-input mt-1" /></label>
          <button type="button" disabled={busy} onClick={() => void saveTargets()} className="gc-secondary-button col-span-2 min-h-10 disabled:opacity-50"><Save className="h-4 w-4" /> {t("احفظ الأهداف", "Save targets")}</button>
          <p className="col-span-2 text-[10px] leading-4 text-neutral-500">
            {hasGainProfile
              ? t("السعرات تقدير بداية قابل للتعديل، والبروتين مرجع يومي.", "Calorie target is editable and protein is a daily reference.")
              : t("الأهداف دي محفوظة على جهازك مباشرة حتى بدون تفعيل Gain Mode.", "These targets are saved on your device without needing Gain Mode.")}
          </p>
        </div>
      </details>

      {error ? <p className="mt-3 rounded-lg bg-red-400/10 px-3 py-2 text-xs font-semibold text-red-400">{error}</p> : null}
      {saved ? <p className="mt-3 rounded-lg bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-500">{saved}</p> : null}
    </section>
  );
}
