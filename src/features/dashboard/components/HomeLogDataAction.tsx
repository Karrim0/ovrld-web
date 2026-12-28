"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronRight, Minus, Plus, Ruler, Scale, Utensils, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { addBodyMeasurement, fetchBodyProgress, notifyBodyUpdated } from "@/features/body-progress/services/body-progress.service";
import { addGainNutritionEntry, notifyNutritionUpdated } from "@/features/gain-mode/services/nutrition.service";
import { getLocalizedErrorMessage } from "@/lib/localization";
import type { UUID } from "@/types";

type QuickTab = "menu" | "weight" | "food";

export function HomeLogDataAction({
  userId,
  compact = false,
}: {
  userId?: UUID;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<QuickTab>("menu");
  const [weight, setWeight] = useState("");
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const { language, t } = useLanguage();

  useEffect(() => {
    if (!open || !userId || tab !== "weight" || weight) return;
    let active = true;
    void fetchBodyProgress(userId)
      .then((snap) => {
        if (active && snap.latest?.weightKg != null) {
          setWeight(snap.latest.weightKg.toString());
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [open, tab, userId, weight]);

  function openSheet() {
    setTab("menu");
    setError(null);
    setSavedMsg(null);
    setOpen(true);
  }

  function nudgeWeight(delta: number) {
    const base = Number(weight) || 70;
    setWeight((Math.round(Math.max(20, base + delta) * 10) / 10).toString());
  }

  async function saveQuickWeight() {
    if (!userId) return;
    const value = Number(weight);
    if (!Number.isFinite(value) || value < 20 || value > 500) {
      setError(t("اكتب وزن صحيح بالكيلوجرام.", "Enter a valid weight in kg."));
      return;
    }
    setBusy(true); setError(null); setSavedMsg(null);
    try {
      await addBodyMeasurement(userId, { weightKg: value });
      notifyBodyUpdated();
      setSavedMsg(t(`اتسجل وزنك: ${value} كجم`, `Saved weight: ${value} kg`));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نسجّل الوزن.", "Could not save weigh-in."));
    } finally { setBusy(false); }
  }

  async function saveQuickMeal() {
    if (!userId) return;
    const caloriesKcal = Number(calories || 0);
    const proteinGrams = Number(protein || 0);
    if ((!calories.trim() && !protein.trim()) || !Number.isFinite(caloriesKcal) || !Number.isFinite(proteinGrams)) {
      setError(t("اكتب السعرات أو البروتين على الأقل.", "Enter calories or protein at least."));
      return;
    }
    setBusy(true); setError(null); setSavedMsg(null);
    try {
      await addGainNutritionEntry(userId, { label: mealName, caloriesKcal, proteinGrams });
      notifyNutritionUpdated();
      setMealName(""); setCalories(""); setProtein("");
      setSavedMsg(t(`اتسجلت وجبة: ${Math.round(caloriesKcal)} kcal · ${Math.round(proteinGrams)}g`, `Logged: ${Math.round(caloriesKcal)} kcal · ${Math.round(proteinGrams)}g`));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نسجّل الأكل.", "Could not log food entry."));
    } finally { setBusy(false); }
  }

  const items = [
    {
      href: "/progress/gain/nutrition",
      icon: Utensils,
      title: t("الأكل", "Food"),
      detail: t("سجّل وجبة أو يومك الغذائي", "Log a meal or your nutrition"),
      quickTab: userId ? ("food" as const) : null,
    },
    {
      href: "/progress/body#weight",
      icon: Scale,
      title: t("الوزن", "Weight"),
      detail: t("أضف قراءة وزن سريعة", "Add a quick weigh-in"),
      quickTab: userId ? ("weight" as const) : null,
    },
    {
      href: "/progress/body#measurements",
      icon: Ruler,
      title: t("القياسات", "Measurements"),
      detail: t("حدّث قياسات الجسم", "Update body measurements"),
      quickTab: null,
    },
  ];

  return (
    <>
      <button
        type="button"
        onClick={openSheet}
        className={compact ? "gc-home-quick-data group w-full text-start" : "gc-home-log-cta group w-full text-start"}
        aria-haspopup="dialog"
      >
        <span className={compact ? "gc-home-quick-data-icon" : "gc-home-log-icon"}>
          {compact ? <Plus className="h-4 w-4" /> : <Scale className="h-5 w-5" />}
        </span>
        <span className="min-w-0 flex-1">
          {compact ? (
            <>
              <strong className="block text-sm font-black">{t("إضافة سريعة", "Quick add")}</strong>
              <span className="mt-0.5 block text-xs font-semibold text-neutral-500">{t("أكل · وزن · قياسات", "Food · Weight · Measurements")}</span>
            </>
          ) : (
            <>
              <span className="block text-[10px] font-black uppercase tracking-[0.14em] text-neutral-500">
                {t("سجّل بيانات", "Log Data")}
              </span>
              <strong className="mt-0.5 block text-lg font-black tracking-[-0.025em]">
                {t("أكل · وزن · قياسات", "Food · Weight · Measurements")}
              </strong>
              <span className="mt-1 block text-xs font-semibold text-neutral-500">
                {t("كل تسجيلاتك السريعة في مكان واحد", "Your quick logs in one place")}
              </span>
            </>
          )}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
      </button>

      {open ? (
        <div
          className="gc-modal-backdrop fixed inset-0 z-[90] flex items-end p-2 pb-[max(.5rem,env(safe-area-inset-bottom,0px))] sm:items-center sm:justify-center"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section className="gc-home-log-sheet w-full max-w-md" role="dialog" aria-modal="true" aria-label={t("سجّل بيانات", "Log data")}>
            <div className="gc-workout-options-handle" />
            <div className="flex items-start justify-between gap-3 px-4 pt-2 sm:px-5">
              <div>
                <p className="gc-eyebrow">{t("إضافة سريعة", "Quick add")}</p>
                <h2 className="mt-1 text-xl font-black">
                  {tab === "weight" ? t("سجّل وزنك دلوقتي", "Quick weigh-in") : tab === "food" ? t("سجّل وجبة سريعة", "Quick meal") : t("إيه اللي عايز تسجله؟", "What do you want to log?")}
                </h2>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="gc-icon-button" aria-label={t("اقفل", "Close")}><X className="h-4 w-4" /></button>
            </div>

            {userId ? (
              <div className="mx-4 mt-3 grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-soft)] p-1 sm:mx-5">
                {([
                  ["menu", t("القائمة", "All")],
                  ["weight", t("وزن سريع", "Weight")],
                  ["food", t("أكل سريع", "Food")],
                ] as Array<[QuickTab, string]>).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => { setTab(key); setError(null); setSavedMsg(null); }}
                    className={`rounded-lg py-1.5 text-xs font-black transition ${tab === key ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "text-[var(--muted-strong)]"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="space-y-2 p-4 sm:p-5">
              {error ? <p className="rounded-xl bg-red-400/10 p-2.5 text-xs font-semibold text-red-400">{error}</p> : null}
              {savedMsg ? <p className="flex items-center gap-1.5 rounded-xl bg-emerald-400/10 p-2.5 text-xs font-semibold text-emerald-400"><Check className="h-4 w-4" />{savedMsg}</p> : null}

              {tab === "weight" && userId ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5">
                    <button type="button" onClick={() => nudgeWeight(-0.1)} className="gc-weight-nudge" aria-label={t("نقص 0.1 كجم", "Decrease 0.1 kg")}><Minus className="h-4 w-4" /></button>
                    <input type="number" step="0.1" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="gc-weight-input" placeholder="70.0" />
                    <button type="button" onClick={() => nudgeWeight(0.1)} className="gc-weight-nudge" aria-label={t("زود 0.1 كجم", "Increase 0.1 kg")}><Plus className="h-4 w-4" /></button>
                  </div>
                  <button type="button" disabled={busy} onClick={() => void saveQuickWeight()} className="gc-primary-button min-h-12 w-full disabled:opacity-50"><Check className="h-4 w-4" /> {t("احفظ الوزن", "Save weight")}</button>
                  <Link href="/progress/body#weight" onClick={() => setOpen(false)} className="gc-secondary-button min-h-10 w-full text-xs">{t("افتح صفحة الوزن الكاملة", "Open full weight tracker")}</Link>
                </div>
              ) : tab === "food" && userId ? (
                <div className="space-y-2.5">
                  <input value={mealName} onChange={(e) => setMealName(e.target.value)} maxLength={80} className="gc-input" placeholder={t("اسم الوجبة (اختياري)", "Meal name (optional)")} />
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[10px] font-black text-neutral-500">kcal
                      <input type="number" inputMode="numeric" value={calories} onChange={(e) => setCalories(e.target.value)} className="gc-input mt-1 text-center font-black" placeholder="500" />
                    </label>
                    <label className="text-[10px] font-black text-neutral-500">{t("بروتين g", "Protein g")}
                      <input type="number" inputMode="decimal" value={protein} onChange={(e) => setProtein(e.target.value)} className="gc-input mt-1 text-center font-black" placeholder="30" />
                    </label>
                  </div>
                  <button type="button" disabled={busy} onClick={() => void saveQuickMeal()} className="gc-primary-button min-h-12 w-full disabled:opacity-50"><Check className="h-4 w-4" /> {t("سجّل الوجبة", "Log meal")}</button>
                  <Link href="/progress/gain/nutrition" onClick={() => setOpen(false)} className="gc-secondary-button min-h-10 w-full text-xs">{t("افتح صفحة الأكل الكاملة", "Open full food log")}</Link>
                </div>
              ) : (
                items.map(({ href, icon: Icon, title, detail, quickTab }) => (
                  <div key={href} className="flex items-center gap-2">
                    <Link href={href} onClick={() => setOpen(false)} className="gc-home-log-option min-w-0 flex-1">
                      <span className="gc-home-log-option-icon"><Icon className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1"><strong className="block text-sm">{title}</strong><small className="mt-0.5 block text-xs font-semibold text-neutral-500">{detail}</small></span>
                      <ChevronRight className="h-4 w-4 text-neutral-500 rtl:rotate-180" />
                    </Link>
                    {quickTab ? (
                      <button
                        type="button"
                        onClick={() => { setTab(quickTab); setError(null); setSavedMsg(null); }}
                        className="gc-secondary-button min-h-12 shrink-0 px-3 text-xs"
                        aria-label={t(`إضافة ${title} سريعة`, `Quick log ${title}`)}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
