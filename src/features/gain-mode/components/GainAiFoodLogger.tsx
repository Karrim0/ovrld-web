"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookmarkPlus, ChevronDown, Plus, Save, Search, Trash2 } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import type { ISODateOnlyString, UUID } from "@/types";
import { getLocalizedErrorMessage } from "@/lib/localization";
import {
  deleteGainSavedMeal,
  fetchGainSavedMeals,
  logGainSavedMeal,
  notifyNutritionUpdated,
  saveGainMeal,
} from "../services/nutrition.service";
import type { GainSavedMeal } from "../types";

function numberText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function GainAiFoodLogger({
  userId,
  loggedOn,
  onLogged,
}: {
  userId: UUID;
  loggedOn: ISODateOnlyString;
  onLogged: () => Promise<void> | void;
}) {
  const { language, t } = useLanguage();
  const [savedMeals, setSavedMeals] = useState<GainSavedMeal[]>([]);
  const [savedMealsAvailable, setSavedMealsAvailable] = useState(true);
  const [savedMealSearch, setSavedMealSearch] = useState("");
  const [manualMealName, setManualMealName] = useState("");
  const [manualMealCalories, setManualMealCalories] = useState("");
  const [manualMealProtein, setManualMealProtein] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refreshSavedMeals = useCallback(async () => {
    try {
      const meals = await fetchGainSavedMeals(userId);
      setSavedMeals(meals);
      setSavedMealsAvailable(true);
    } catch {
      setSavedMealsAvailable(false);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    void fetchGainSavedMeals(userId)
      .then((meals) => {
        if (!active) return;
        setSavedMeals(meals);
        setSavedMealsAvailable(true);
      })
      .catch(() => {
        if (active) setSavedMealsAvailable(false);
      });
    return () => { active = false; };
  }, [userId]);

  const quickMeals = useMemo(() => savedMeals.slice(0, 6), [savedMeals]);
  const filteredMeals = useMemo(() => {
    const query = savedMealSearch.trim().toLocaleLowerCase(language === "ar" ? "ar-EG" : "en-US");
    if (!query) return savedMeals;
    return savedMeals.filter((meal) => meal.label.toLocaleLowerCase(language === "ar" ? "ar-EG" : "en-US").includes(query));
  }, [language, savedMealSearch, savedMeals]);

  async function logSavedMeal(meal: GainSavedMeal) {
    setError(null); setMessage(null); setBusy(true);
    try {
      await logGainSavedMeal(meal.id, loggedOn);
      notifyNutritionUpdated();
      setMessage(t("الوجبة المحفوظة اتسجلت لليوم المختار.", "Saved meal logged for the selected date."));
      await Promise.all([refreshSavedMeals(), Promise.resolve(onLogged())]);
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نسجّل الوجبة المحفوظة.", "Could not log saved meal."));
    } finally { setBusy(false); }
  }

  async function createManualSavedMeal() {
    setError(null); setMessage(null); setBusy(true);
    try {
      await saveGainMeal(userId, {
        label: manualMealName,
        caloriesKcal: Number(manualMealCalories || 0),
        proteinGrams: Number(manualMealProtein || 0),
      });
      setManualMealName(""); setManualMealCalories(""); setManualMealProtein("");
      await refreshSavedMeals();
      setMessage(t("الوجبة اتحفظت.", "Saved meal added."));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نحفظ الوجبة.", "Could not save meal."));
    } finally { setBusy(false); }
  }

  async function removeSavedMeal(mealId: UUID) {
    setError(null); setMessage(null); setBusy(true);
    try {
      await deleteGainSavedMeal(userId, mealId);
      await refreshSavedMeals();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نمسح الوجبة المحفوظة.", "Could not delete saved meal."));
    } finally { setBusy(false); }
  }

  return (
    <div className="mt-3 space-y-3">
      {savedMealsAvailable ? (
        <div className="gc-saved-meals-box">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-xs font-black">{t("وجبات محفوظة", "Saved meals")}</p><p className="mt-0.5 text-[10px] font-semibold text-neutral-500">{t("ضغطة واحدة للتسجيل في اليوم المختار", "One tap to log for the selected date")}</p></div>
            <span className="text-[10px] font-black tabular-nums text-neutral-500">{savedMeals.length}</span>
          </div>

          {quickMeals.length ? (
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {quickMeals.map((meal) => (
                <button key={meal.id} type="button" disabled={busy} onClick={() => void logSavedMeal(meal)} className="gc-saved-meal-chip disabled:opacity-50">
                  <Plus className="h-3.5 w-3.5" />
                  <span><strong>{meal.label}</strong><small>{meal.caloriesKcal} kcal · {numberText(meal.proteinGrams)}g</small></span>
                </button>
              ))}
            </div>
          ) : <p className="mt-2 text-[10px] font-semibold text-neutral-500">{t("احفظ وجبة بتتكرر، وهتلاقيها هنا.", "Save a repeating meal and it will show up here.")}</p>}

          <details className="mt-2 group">
            <summary className="flex min-h-9 list-none items-center gap-2 text-[10px] font-black text-neutral-500 [&::-webkit-details-marker]:hidden"><BookmarkPlus className="h-3.5 w-3.5" /><span className="min-w-0 flex-1">{t("إدارة الوجبات المحفوظة", "Manage saved meals")}</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></summary>
            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-overlay)] p-2.5">
                <label className="col-span-2 text-[9px] font-black text-neutral-500">{t("اسم الوجبة", "Meal name")}<input value={manualMealName} onChange={(event) => setManualMealName(event.target.value.slice(0, 80))} className="gc-input mt-1" placeholder={t("مثال: فطار ثابت", "e.g. Daily breakfast")} /></label>
                <label className="text-[9px] font-black text-neutral-500">kcal<input value={manualMealCalories} onChange={(event) => setManualMealCalories(event.target.value)} inputMode="numeric" className="gc-input mt-1 text-center" /></label>
                <label className="text-[9px] font-black text-neutral-500">{t("بروتين g", "Protein g")}<input value={manualMealProtein} onChange={(event) => setManualMealProtein(event.target.value)} inputMode="decimal" className="gc-input mt-1 text-center" /></label>
                <button type="button" disabled={busy} onClick={() => void createManualSavedMeal()} className="gc-secondary-button col-span-2 min-h-9 disabled:opacity-50"><Save className="h-3.5 w-3.5" /> {t("احفظ الوجبة", "Save meal")}</button>
              </div>

              {savedMeals.length > 6 ? (
                <label className="relative block">
                  <span className="sr-only">{t("ابحث في الوجبات المحفوظة", "Search saved meals")}</span>
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                  <input value={savedMealSearch} onChange={(event) => setSavedMealSearch(event.target.value)} className="gc-input ps-9 text-xs" placeholder={t("ابحث باسم الوجبة…", "Search by meal name…")} />
                </label>
              ) : null}

              {filteredMeals.map((meal) => (
                <div key={meal.id} className="gc-food-entry gap-2">
                  <span className="min-w-0 flex-1"><strong className="block truncate text-xs">{meal.label}</strong><span className="text-[10px] tabular-nums text-neutral-500">{meal.caloriesKcal} kcal · {numberText(meal.proteinGrams)}g · {t(`استُخدمت ${meal.useCount}`, `used ${meal.useCount}x`)}</span></span>
                  <button type="button" disabled={busy} onClick={() => void logSavedMeal(meal)} className="gc-secondary-button min-h-8 shrink-0 px-2.5 text-[10px] disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> {t("سجّل", "Log")}</button>
                  <button type="button" disabled={busy} onClick={() => void removeSavedMeal(meal.id)} aria-label={t("امسح الوجبة المحفوظة", "Delete saved meal")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-red-400/10 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
              {savedMeals.length > 0 && filteredMeals.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-center text-[10px] font-semibold text-neutral-500">{t("مفيش وجبة بالاسم ده.", "No saved meal matches that search.")}</p> : null}
            </div>
          </details>
        </div>
      ) : <p className="gc-inline-error">{t("الوجبات المحفوظة محتاجة تحديث قاعدة البيانات.", "Saved meals require a database schema update.")}</p>}

      {error ? <p className="gc-inline-error">{error}</p> : null}
      {message ? <p className="gc-inline-success">{message}</p> : null}
    </div>
  );
}
