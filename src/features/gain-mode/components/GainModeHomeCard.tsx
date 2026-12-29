"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, Flame, Plus, Utensils, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { STORAGE_KEYS } from "@/config/storage";
import { HomeLogDataAction } from "@/features/dashboard/components/HomeLogDataAction";
import { getLocalizedErrorMessage } from "@/lib/localization";
import type { UUID } from "@/types";
import { EGYPTIAN_QUICK_FOODS } from "../constants/egyptian-foods";
import { estimateMacroTargets, fetchGainModeSnapshot } from "../services/gain-mode.service";
import { addGainNutritionEntry, notifyNutritionUpdated } from "../services/nutrition.service";
import type { GainModeSnapshot } from "../types";

const QUICK_FAVORITE_IDS = new Set(["gain-shake", "eggs-3", "chicken-150"]);

function clampPct(value: number, target: number | null) {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

export function GainModeHomeCard({ userId }: { userId: UUID }) {
  const { language, t } = useLanguage();
  const [snapshot, setSnapshot] = useState<GainModeSnapshot | null | undefined>(undefined);
  const [refreshTick, setRefreshTick] = useState(0);
  const [quickOpen, setQuickOpen] = useState(false);
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const bump = () => setRefreshTick((tick) => tick + 1);
    window.addEventListener(STORAGE_KEYS.nutritionUpdatedEvent, bump);
    window.addEventListener(STORAGE_KEYS.bodyUpdatedEvent, bump);
    return () => {
      window.removeEventListener(STORAGE_KEYS.nutritionUpdatedEvent, bump);
      window.removeEventListener(STORAGE_KEYS.bodyUpdatedEvent, bump);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchGainModeSnapshot(userId, language)
      .then((next) => { if (active) setSnapshot(next); })
      .catch(() => { if (active) setSnapshot(null); });
    return () => { active = false; };
  }, [language, refreshTick, userId]);

  const favoriteFoods = useMemo(
    () => EGYPTIAN_QUICK_FOODS.filter((item) => QUICK_FAVORITE_IDS.has(item.id)),
    [],
  );

  const macroTargets = useMemo(() => {
    if (!snapshot) return null;
    return estimateMacroTargets(
      snapshot.todayNutrition.calorieTargetKcal,
      snapshot.todayNutrition.proteinTargetGrams,
    );
  }, [snapshot]);

  async function saveQuickEntry(payload: { label: string; caloriesKcal: number; proteinGrams: number }) {
    setBusy(true);
    setError(null);
    setSavedMsg(null);
    try {
      await addGainNutritionEntry(userId, payload);
      notifyNutritionUpdated();
      setMealName("");
      setCalories("");
      setProtein("");
      setSavedMsg(t(`اتسجلت: ${Math.round(payload.caloriesKcal)} kcal · ${Math.round(payload.proteinGrams)}g`, `Logged: ${Math.round(payload.caloriesKcal)} kcal · ${Math.round(payload.proteinGrams)}g`));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نسجّل الأكل.", "Could not log food."));
    } finally {
      setBusy(false);
    }
  }

  async function submitCustomMeal() {
    const kcal = Number(calories || 0);
    const pro = Number(protein || 0);
    if ((!calories.trim() && !protein.trim()) || !Number.isFinite(kcal) || !Number.isFinite(pro) || kcal < 0 || pro < 0) {
      setError(t("اكتب السعرات أو البروتين على الأقل.", "Enter calories or protein at least."));
      return;
    }
    await saveQuickEntry({ label: mealName, caloriesKcal: kcal, proteinGrams: pro });
  }

  if (snapshot === undefined) return <div className="h-32 animate-pulse rounded-[18px] border border-[var(--border)] bg-[var(--surface-elevated)]" />;
  if (!snapshot) return <HomeLogDataAction userId={userId} compact />;

  const day = snapshot.todayNutrition;
  const calPct = clampPct(day.caloriesKcal, day.calorieTargetKcal);
  const proPct = clampPct(day.proteinGrams, day.proteinTargetGrams);

  return (
    <>
      <div className="relative">
        <Link
          href="/progress/gain/nutrition"
          className="gc-daily-panel gc-home-gain-card group block overflow-hidden p-4 transition hover:border-[var(--accent)]"
          aria-label={t("افتح تفاصيل الأكل اليومي", "Open daily food log")}
        >
          <div className="flex items-center gap-3">
            <span className="gc-home-gain-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl">
              <Utensils className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <strong className="text-sm font-black">{t("الأكل اليوم", "Today's food")}</strong>
                <ChevronLeft className="h-3.5 w-3.5 text-neutral-500 transition-transform group-hover:-translate-x-0.5 ltr:rotate-180" />
              </div>
            </div>
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setError(null);
                setSavedMsg(null);
                setQuickOpen(true);
              }}
              aria-label={t("إضافة وجبة سريعة", "Quick add meal")}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm transition hover:opacity-90 active:scale-95"
            >
              <Plus className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-[var(--muted-strong)]">
                  <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  {t("السعرات", "Calories")}
                </span>
                <bdi dir="ltr" className="inline-block tabular-nums">
                  <strong className="font-black text-[var(--foreground)]">{day.caloriesKcal.toLocaleString("en-US")}</strong>
                  <span className="text-[11px] font-semibold text-[var(--muted)]"> / {day.calorieTargetKcal?.toLocaleString("en-US") ?? "—"}</span>
                  <span className="ms-1.5 text-[10px] font-black text-amber-700 dark:text-amber-300">{calPct}%</span>
                </bdi>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${calPct >= 90 ? "bg-[var(--accent)]" : "bg-amber-500 dark:bg-amber-400"}`}
                  style={{ width: `${calPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-[var(--muted-strong)]">
                  <Utensils className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  {t("البروتين", "Protein")}
                </span>
                <bdi dir="ltr" className="inline-block tabular-nums">
                  <strong className="font-black text-[var(--foreground)]">{Math.round(day.proteinGrams)}g</strong>
                  <span className="text-[11px] font-semibold text-[var(--muted)]"> / {day.proteinTargetGrams ? `${Math.round(day.proteinTargetGrams)}g` : "—"}</span>
                  <span className="ms-1.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">{proPct}%</span>
                </bdi>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${proPct}%` }}
                />
              </div>
            </div>
          </div>

          {macroTargets ? (
            <p className="mt-3 text-[10px] font-semibold text-[var(--muted)]">
              {t("كارب مقترح ", "Target carbs ")}
              <bdi dir="ltr" className="inline-block font-bold tabular-nums text-[var(--muted-strong)]">~{macroTargets.carbsGrams}g</bdi>
              {" · "}
              {t("دهون ", "fats ")}
              <bdi dir="ltr" className="inline-block font-bold tabular-nums text-[var(--muted-strong)]">~{macroTargets.fatGrams}g</bdi>
            </p>
          ) : null}
        </Link>
      </div>

      {quickOpen ? (
        <div
          className="gc-modal-backdrop fixed inset-0 z-[90] flex items-end p-2 pb-[max(.5rem,env(safe-area-inset-bottom,0px))] sm:items-center sm:justify-center"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickOpen(false); }}
        >
          <section className="gc-home-log-sheet w-full max-w-md p-4 sm:p-5" role="dialog" aria-modal="true" aria-label={t("إضافة وجبة سريعة", "Quick add meal")}>
            <div className="gc-workout-options-handle" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="gc-eyebrow">{t("تسجيل سريع", "Quick log")}</p>
                <h2 className="mt-0.5 text-lg font-black">{t("أضف وجبة النهارده", "Add today's meal")}</h2>
              </div>
              <button type="button" onClick={() => setQuickOpen(false)} className="gc-icon-button" aria-label={t("اقفل", "Close")}>
                <X className="h-4 w-4" />
              </button>
            </div>

            {error ? <p className="mt-3 rounded-xl bg-red-400/10 p-2.5 text-xs font-semibold text-red-400">{error}</p> : null}
            {savedMsg ? <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-400/10 p-2.5 text-xs font-semibold text-emerald-400"><Check className="h-4 w-4" />{savedMsg}</p> : null}

            <div className="mt-3 space-y-2.5">
              <input value={mealName} onChange={(e) => setMealName(e.target.value)} maxLength={80} className="gc-input" placeholder={t("اسم الوجبة (اختياري)", "Meal name (optional)")} />
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] font-black text-neutral-500">kcal
                  <input type="number" inputMode="numeric" value={calories} onChange={(e) => setCalories(e.target.value)} className="gc-input mt-1 text-center font-black" placeholder="500" />
                </label>
                <label className="text-[10px] font-black text-neutral-500">{t("بروتين g", "Protein g")}
                  <input type="number" inputMode="decimal" value={protein} onChange={(e) => setProtein(e.target.value)} className="gc-input mt-1 text-center font-black" placeholder="30" />
                </label>
              </div>
              <button type="button" disabled={busy} onClick={() => void submitCustomMeal()} className="gc-primary-button min-h-11 w-full disabled:opacity-50">
                <Check className="h-4 w-4" /> {t("سجّل الوجبة", "Log meal")}
              </button>
            </div>

            <div className="mt-4 border-t border-[var(--border)] pt-3">
              <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-neutral-500">{t("اختيارات بضغطة واحدة", "One-tap picks")}</p>
              <div className="space-y-1.5">
                {favoriteFoods.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void saveQuickEntry({
                      label: language === "ar" ? item.nameAr : item.nameEn,
                      caloriesKcal: item.caloriesKcal,
                      proteinGrams: item.proteinGrams,
                    })}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] px-3 py-2 text-start transition hover:border-[var(--accent)] disabled:opacity-50"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs font-bold">{language === "ar" ? item.nameAr : item.nameEn}</span>
                    <span className="shrink-0 text-[10px] font-black tabular-nums text-neutral-500">
                      {item.caloriesKcal} kcal · {item.proteinGrams}g
                    </span>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--accent-strong)]" />
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
