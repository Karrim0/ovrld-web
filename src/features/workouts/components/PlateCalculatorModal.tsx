"use client";

import { useMemo, useState } from "react";
import { Disc3, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { calculateBarbellPlates } from "../utils/gym-tools";

const BAR_OPTIONS = [20, 15, 10] as const;

function plateTone(weight: number): string {
  if (weight >= 25) return "gc-plate-red";
  if (weight >= 20) return "gc-plate-blue";
  if (weight >= 15) return "gc-plate-amber";
  if (weight >= 10) return "gc-plate-emerald";
  return "gc-plate-neutral";
}

export function PlateCalculatorModal({
  targetWeightKg,
  onClose,
}: {
  targetWeightKg: number;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [barWeightKg, setBarWeightKg] = useState<number>(20);
  const [weightInput, setWeightInput] = useState<string>(
    targetWeightKg > 0 ? String(targetWeightKg) : "60",
  );

  const parsedTarget = Number(weightInput);
  const breakdown = useMemo(
    () => calculateBarbellPlates(Number.isFinite(parsedTarget) ? parsedTarget : 0, barWeightKg),
    [barWeightKg, parsedTarget],
  );

  return (
    <div
      className="gc-modal-backdrop fixed inset-0 z-[95] flex items-end p-2 sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("حاسبة الطارات", "Plate calculator")}
      onClick={onClose}
    >
      <section
        className="gc-modal-card w-full max-w-sm rounded-[26px] p-4 sm:p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Disc3 className="h-5 w-5" />
            </span>
            <div>
              <p className="gc-eyebrow">{t("حساب سريع للبار", "Barbell helper")}</p>
              <h2 className="text-lg font-black">{t("حاسبة الطارات", "Plate calculator")}</h2>
            </div>
          </div>
          <button type="button" onClick={onClose} className="gc-icon-button rounded-full" aria-label={t("اقفل", "Close")}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          <label className="text-xs font-bold text-neutral-500">
            {t("الوزن الإجمالي (كجم)", "Target total weight (kg)")}
            <input
              type="number"
              inputMode="decimal"
              step="2.5"
              min="0"
              value={weightInput}
              onChange={(event) => setWeightInput(event.target.value)}
              className="gc-input mt-1 text-center text-xl font-black"
            />
          </label>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-neutral-500">{t("وزن البار", "Bar weight")}</span>
            <div className="grid grid-cols-3 gap-2">
              {BAR_OPTIONS.map((bar) => (
                <button
                  key={bar}
                  type="button"
                  onClick={() => setBarWeightKg(bar)}
                  className={`gc-choice-button min-h-10 ${barWeightKg === bar ? "gc-choice-button-active" : ""}`}
                >
                  {bar} {t("كجم", "kg")}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-neutral-500">
              <span>{t("في كل جنب", "Per side")}</span>
              <span className="tabular-nums text-[var(--foreground)]">
                {t("الإجمالي:", "Total:")} {breakdown.totalAchievedKg} {t("كجم", "kg")}
              </span>
            </div>

            {breakdown.perSide.length === 0 ? (
              <p className="mt-3 text-center text-sm font-bold text-neutral-500">
                {t("بار فاضي فقط", "Empty bar only")}
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {breakdown.perSide.map((plate, index) => (
                  <span key={`${plate}-${index}`} className={`gc-plate-chip ${plateTone(plate)}`}>
                    {plate}
                  </span>
                ))}
              </div>
            )}

            {breakdown.remainderKg > 0 ? (
              <p className="mt-3 text-[11px] font-semibold text-amber-400">
                {t(
                  `الباقي ${breakdown.remainderKg} كجم (أصغر طارة متاحة 1.25 كجم لكل جنب).`,
                  `${breakdown.remainderKg} kg remainder (smallest plate is 1.25 kg per side).`,
                )}
              </p>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
